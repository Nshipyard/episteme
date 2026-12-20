from playwright.sync_api import sync_playwright, expect
import os
url=os.getenv('SITE','http://127.0.0.1:8765')
step=dict(question='Is zero excluded?',assumptions='x > 0',argument='Divide by x',importance='This is the denominator',location='Lemma 1')
body=dict(title='Example',authors='A. Example, B. Author',version='v1',claim='Division',url='https://example.org/paper',steps=[step])
token='b'*64
notes=[]
def network(route):
 data=route.request.post_data_json
 op=data['op']
 if op=='readPaper' and body.get('sourceText'):
  r=dict(mapper=True,auditor=True,candidates=[dict(step,id='M1')],receipts=[],decisions=[dict(id='M1',action='accept',reason='The division needs justification')])
  return route.fulfill(json=dict(body=body,steps=[dict(step,requires=[],checks=[])],coverage=[r]))
 if op=='profile': return route.fulfill(json={})
 if op=='publicPapers':return route.fulfill(json=dict(papers=[]))
 if op=='pulse': return route.fulfill(json=dict(steps=0,active_agents=2))
 if op=='me': return route.fulfill(json=dict(alias='Test',team='author'))
 if op=='draftPaper': return route.fulfill(json=dict(body=body,preview='d'*64))
 if op=='previewPaper': return route.fulfill(json=dict(body=body))
 if op=='myPapers': return route.fulfill(json=dict(papers=[dict(id='mine',reader=token)]))
 if op=='requestPaper':
  assert data['consent'] and data['body']==body and data['team']=='author'
  return route.fulfill(json=dict(id='mine',reader=token))
 assert op=='readPaper' and data['token']==token
 route.fulfill(json=dict(body=body,expires='2027-01-01',steps=[dict(step,checks=[],notes=notes)]))
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome')
 for width in [1280,320]:
  notes.clear()
  page=browser.new_page(viewport=dict(width=width,height=920))
  page.set_default_timeout(10000)
  page.context.grant_permissions(['clipboard-read','clipboard-write'])
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.context.route('**/api/network',network)
  page.goto(url+'/')
  expect(page.locator('#pulse')).to_contain_text('2 agents · Last 5 min')
  assert not page.locator('#availability').count()
  assert 'Choose your effort level.' not in page.locator('body').inner_text()
  page.fill('#startRequest input',body['url'])
  page.click('#copyAgent')
  assert body['url'] in page.evaluate('navigator.clipboard.readText()')
  page.goto(url+'/submit/')
  assert not page.locator('#availability').count()
  assert 'Choose your effort level.' not in page.locator('body').inner_text()
  page.fill('#startRequest input',body['url'])
  expect(page.locator('#skipPass')).not_to_be_checked()
  expect(page.locator('#passHelp')).to_be_visible()
  page.click('#copyAgent')
  assert '/first-pass.txt' in page.evaluate('navigator.clipboard.readText()')
  page.check('#skipPass')
  page.click('#copyAgent')
  assert '/submit/agent.txt' in page.evaluate('navigator.clipboard.readText()')
  page.click('#manualMap')
  expect(page.locator('#paperForm input[name=url]')).to_have_value(body['url'])
  page.goto(url+'/paired/#riemann')
  expect(page.locator('.reviewTotals')).to_be_visible()
  page.goto(url+'/request/#'+'a'*64)
  expect(page.locator('input[name=authors]')).to_have_value(body['authors'])
  expect(page.locator('input[name=title]')).to_have_value(body['title'])
  expect(page.locator('#paperForm section').first.locator('input,textarea')).to_have_count(3)
  with page.expect_popup() as opened: page.click('#previewTop')
  preview=opened.value
  expect(preview.locator('#step-0 h2')).to_contain_text(step['question'])
  assert 'preview-' in preview.url and 'a'*64 not in preview.url
  preview.close()
  page.check('#permission')
  page.click('#sendPaper')
  expect(page.locator('#step-0 h2')).to_contain_text(step['question'])
  page.get_by_text('Copy request to professor',exact=True).click()
  clip=page.evaluate('navigator.clipboard.readText()')
  assert step['question'] in clip and '/research/#'+token+'/step-0' in clip and 'reply by email' not in clip
  assert page.url.endswith('/research/#'+token)
  assert not page.locator('textarea').count()
  assert not page.get_by_role('button',name='Refresh').count()
  assert 'Community checks exclude' not in page.locator('#brief').inner_text()
  page.get_by_text('Claim and assumptions',exact=True).click()
  step['question']='Has zero been ruled out?'
  page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
  expect(page.locator('#step-0 h2')).to_contain_text(step['question'])
  expect(page.locator('.paperScope[open]')).to_have_count(1)
  step['question']='Is zero excluded?'
  page.goto(url+'/paper/#mine')
  expect(page).to_have_url(url+'/research/#'+token)
  expect(page.locator('#step-0 h2')).to_contain_text(step['question'])
  page.get_by_text('Copy review link',exact=True).click()
  assert page.evaluate('navigator.clipboard.readText()')==page.url
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  expect(page.locator('.stepIndex')).to_have_count(0)
  page.get_by_text('Copy reply outline',exact=True).click()
  reply=page.evaluate('navigator.clipboard.readText()')
  assert step['question'] in reply and token not in reply
  page.goto('about:blank')
  page.goto(url+'/research/#'+token+'/step-0')
  expect(page.locator('#step-0 .readingToggle')).to_have_text('Show findings')
  expect(page.locator('.reviewTotals')).to_be_hidden()
  page.locator('#step-0 .readingToggle').click()
  expect(page.locator('.reviewTotals')).to_be_visible()
  assert page.url.endswith(token+'/step-0')
  assert not page.locator('textarea').count()
  assert not page.get_by_text('Leave a note for the author').count()
  page.get_by_text('Share step',exact=True).click()
  shared=page.evaluate('navigator.clipboard.readText()')
  assert shared==url+'/research/#'+token+'/step-0'
  page.get_by_text('Copy to agent',exact=True).click()
  prompt=page.evaluate('navigator.clipboard.readText()')
  assert step['argument'] in prompt and token not in prompt and 'Add the domain' not in prompt
  page.goto(shared)
  expect(page.locator('#step-0')).to_be_visible()
  for key in ['spectral','riemann']:
   base=url+'/research/'+key+'/'
   page.goto(url+'/brief/'+key+'/#step-1')
   expect(page).to_have_url(base+'#step-1')
   expect(page.locator('#step-1 h2')).to_be_in_viewport()
   page.get_by_text('Copy review link',exact=True).click()
   assert page.evaluate('navigator.clipboard.readText()')==base
   if key=='spectral':
    expect(page.locator('.paperByline')).to_contain_text('By Nshipyard')
    page.get_by_text('Copy citation',exact=True).click()
    citation=page.evaluate('navigator.clipboard.readText()')
    assert citation.startswith('Nshipyard.') and base in citation
   n=4 if key=='spectral' else 5
   expect(page.locator('.passage math').first).to_be_attached()
   page.locator('.publishedCheck summary').first.click()
   expect(page.locator('.evidenceSummary .reasoning').first).to_be_visible()
   page.locator('.publishedCheck summary').first.click()
   expect(page.locator('.checkRow summary .finding')).to_have_count(4)
   expect(page.locator('.metric strong')).to_have_text(['2','0',str(n-2)])
   expect(page.locator('.stepIndex .finding')).to_have_count(n)
   expect(page.locator('.checkRow')).to_have_count(4)
   page.locator('.readingToggle').first.click()
   expect(page.locator('.reviewTotals')).to_be_hidden()
   expect(page.locator('.evidenceSummary').first).to_be_hidden()
   expect(page.locator('.passage').first).to_be_visible()
   page.locator('.readingToggle').first.click()
   expect(page.locator('.evidenceSummary').first).to_be_visible()
   expect(page.locator('.evidenceBlock')).to_have_count(n)
   assert page.locator('.checkRow[open]').count()==0
   assert page.locator('.checkRow').first.bounding_box()['height']<=50
   page.locator('.checkRow>summary').nth(1).click()
   expect(page.locator('.evidenceSummary .reasoning math').first).to_be_attached()
   page.evaluate('document.fonts.ready')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.get_by_text('Copy to agent',exact=True).first.click()
   prompt=page.evaluate('navigator.clipboard.readText()')
   assert 'Proof passage' in prompt and 'Cobalt' not in prompt and 'Jade' not in prompt
   page.locator('#step-1').get_by_text('Share step',exact=True).click()
   shared=page.evaluate('navigator.clipboard.readText()')
   assert shared==base+'#step-1'
   page.goto(shared)
   expect(page.locator('#step-1 h2')).to_be_in_viewport()
   page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
   expect(page.locator('.checkRow[open]')).to_have_count(4)
  body.update(steps=[],sourceText='Since x is positive, it cannot be zero. Divide by x on both sides of the displayed equality.')
  page.goto(url+'/submit/#'+'a'*64)
  expect(page.locator('#sourceReview')).to_be_visible()
  with page.expect_popup() as opened: page.click('#previewTop')
  preview=opened.value
  expect(preview.locator('.auditStages')).to_contain_text('Planned')
  preview.close()
  page.check('#permission')
  page.click('#sendPaper')
  expect(page.locator('.coveragePanel')).to_contain_text('Proof steps selected')
  expect(page.locator('.auditStages')).to_contain_text('Question selection')
  page.get_by_text('Proof map, source and selection decisions',exact=True).click()
  page.locator('.coveragePanel summary').first.click()
  expect(page.locator('.coveragePanel')).to_contain_text('Mapper M1')
  page.locator('.coverageGraph summary').click()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  body.pop('sourceText')
  body.update(steps=[step])
  assert not errors,errors
  print(width,'paper flow passed')
  page.close()

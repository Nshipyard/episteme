from playwright.sync_api import sync_playwright, expect
import os
url=os.getenv('SITE','http://127.0.0.1:8765')
step=dict(question='Is zero excluded?',assumptions='x > 0',argument='Divide by x',importance='This is the denominator',location='Lemma 1')
body=dict(title='Example',version='v1',claim='Division',url='https://example.org/paper',steps=[step])
token='b'*64
notes=[]
def network(route):
 data=route.request.post_data_json
 op=data['op']
 if op=='pulse': return route.fulfill(json=dict(steps=0))
 if op=='me': return route.fulfill(json=dict(alias='Test',team='author'))
 if op=='draftPaper': return route.fulfill(json=dict(body=body))
 if op=='requestPaper':
  assert data['consent'] and data['body']==body and data['team']=='author'
  return route.fulfill(json=dict(reader=token))
 if op=='notePaper': notes.append(dict(created='2026-12-18',note=data['note']))
 assert op in ['readPaper','notePaper'] and data['token']==token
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
  page.route('**/api/network',network)
  page.goto(url+'/')
  page.click('[data-switch=riemann]')
  expect(page.locator('[data-preview=riemann]')).to_be_visible()
  for key in ['riemann','spectral']:
   page.goto(url+'/brief/'+key+'/')
   expect(page.locator('.checkRow')).to_have_count(4)
   page.evaluate('document.fonts.ready')
   page.screenshot(path=f'/tmp/brief-{key}{width}.png')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
   expect(page.locator('.checkRow[open]')).to_have_count(4)
  page.goto(url+'/request/#'+'a'*64)
  page.check('#permission')
  page.click('#sendPaper')
  expect(page.locator('.focusCard')).to_contain_text(step['question'])
  page.get_by_text('Copy request to professor',exact=True).click()
  clip=page.evaluate('navigator.clipboard.readText()')
  assert step['question'] in clip and '/brief/#'+token in clip
  page.locator('.focusCard a').click()
  assert page.url.endswith(token)
  page.get_by_text('Leave a note for the author').click()
  page.get_by_label('Reader note').fill('Add the domain')
  page.get_by_text('Share note',exact=True).click()
  expect(page.get_by_text('Add the domain',exact=True)).to_be_visible()
  page.reload()
  expect(page.get_by_text('Add the domain',exact=True)).to_be_visible()
  assert not errors,errors
  print(width,'paper flow passed')
  page.close()

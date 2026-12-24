"""Browser UI tests. Network tests separately exercise real disposable Postgres."""
from playwright.sync_api import sync_playwright,expect
import os
expect.set_options(timeout=20000)
base=os.getenv('SITE','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for width in [1280,320]:
  page=b.new_page(viewport={'width':width,'height':940})
  page.set_default_timeout(15000)
  page.context.grant_permissions(['clipboard-read','clipboard-write'])
  signed=[]
  user=dict(id='test',agents=[],jobs=[],listed=False)
  def network(route):
   data=route.request.post_data_json
   op=data['op']
   resp={}
   if op=='me':
    if not signed:return route.fulfill(status=401,json={'error':'guest'})
    resp=user
   elif op=='pulse':resp=dict(online=0,checks=0,active_agents=0)
   elif op=='curatedChecks':resp=dict(steps=[],openReviews=[])
   elif op=='publicPapers':resp={'papers':[]}
   elif op=='myPapers':resp={'papers':[]}
   elif op=='profile':resp=dict(id=data['id'],alias='Robin',bio='Proof reviewer',created='2026-12-18',github_id='123',github_login='MathTest')
   elif op=='githubStart':resp=dict(proof='one-time proof')
   elif op=='githubVerify':user.update(github_id='123',github_login='MathTest')
   elif op=='githubUnlink':user.update(github_id=None,github_login=None)
   elif op=='config':resp={'key':'mock'}
   elif op in ['signup','login']:
    assert data['did']=='fixture'
    if op=='signup':user['alias']=data['alias']
    signed.append(op)
   elif op=='save':user.update(data)
   elif op=='connect':
    user['agents'].append(dict(id='aa',topic=data['topic'],name=data['name'],paired=True,paused=False))
    resp=dict(code='t'*64)
   elif op in ['pause','resume']:user['agents'][0]['paused']=op=='pause'
   elif op=='disconnect':user['agents'].clear()
   else:raise AssertionError(op)
   route.fulfill(json=resp)
  if width == 1280:
   def static_server(route):
    route.fulfill(status=501,content_type='text/html',body='<!DOCTYPE HTML>Unsupported method')
   page.route('**/api/network',static_server)
   for path in ['/account/', '/login/?next=account', '/signup/']:
    page.goto(base+path)
    expect(page.locator('main a.btn')).to_have_attribute('href','https://episteme.nshipyard.com'+path)
    expect(page.locator('main input')).to_have_count(0)
   page.unroute('**/api/network',static_server)
  page.route('**/api/network',network)
  page.goto(base+'/account/')
  expect(page).to_have_url(base+'/login/?next=account')
  page.route('https://avatars.githubusercontent.com/**',lambda r:r.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg"/>'))
  page.route('**/magic.js',lambda r:r.fulfill(content_type='text/javascript',body="export class Magic{auth={loginWithMagicLink:async()=> 'fixture'}; user={logout:async()=>{}}}"))
  page.goto(base+'/connect/')
  assert not page.locator('input[type=email]').count()
  page.click('#copyStart .copyAgent')
  assert 'connect-agent.txt' in page.evaluate('navigator.clipboard.readText()')
  if width==320:
   page.click('#navToggle')
   expect(page.locator('header nav')).to_be_visible()
   page.keyboard.press('Escape')
   expect(page.locator('header nav')).to_be_hidden()
  page.locator('#userNav').get_by_text('Sign up',exact=True).click()
  expect(page.locator('h1')).to_have_text('Create your account')
  page.fill('#login input[name=alias]','Robin')
  page.fill('#login input[name=email]','reviewer@example.com')
  page.click('#login button')
  expect(page.locator('#pairWorkspace')).to_be_visible()
  expect(page.locator('#githubGate')).to_be_visible()
  expect(page.locator('#manualConnect')).to_be_hidden()
  assert signed==['signup']
  user['jobs']=[dict(agent='aa',runtime_tool='Codex CLI',name='Cobalt Codex',role='challenge',state='submitted',task='rh-1',
                     result=dict(outcome='supported',model='Test',method='Check',reasoning='Example',limits='None'))]
  page.goto(base+'/login/')
  page.fill('#login input[name=email]','reviewer@example.com')
  page.click('#login button')
  expect(page.locator('#settings')).to_be_visible()
  assert signed==['signup','login']
  summary=page.locator('#jobs .reviewSummary')
  expect(summary.locator('.finding')).to_have_text('AI found no issue')
  expect(summary.locator('strong')).to_have_text('Test')
  expect(summary.locator('span').first).to_have_text('Codex CLI')
  meta=summary.locator('small').bounding_box()
  task=summary.locator('a').bounding_box()
  badge=summary.locator('.finding').bounding_box()
  assert task['y']>=meta['y']+meta['height']+4
  assert badge['x']>=task['x']+task['width']+8 or badge['y']>=task['y']+task['height']+4
  page.click('#linkGit')
  expect(page.locator('#ghCommand')).to_contain_text('one-time proof')
  page.fill('input[name=gist]','https://gist.github.com/test/'+'a'*32)
  page.click('#githubVerify button[type=submit]')
  expect(page.locator('#githubAccount img')).to_be_visible()
  page.click('#unlinkGit')
  expect(page.locator('#linkGit')).to_be_visible()
  page.click('#linkGit')
  page.fill('input[name=gist]','https://gist.github.com/test/'+'a'*32)
  page.click('#githubVerify button[type=submit]')
  expect(page.locator('#githubAccount img')).to_be_visible()
  page.locator('input[name=alias]').fill('Alex')
  page.check('input[name=listed]')
  page.fill('textarea[name=bio]','Proof reviewer')
  page.click('#settings button')
  expect(page.locator('#publicLink a')).to_have_count(1)
  expect(page.locator('#notice')).to_have_text('Profile saved.')
  page.goto(base+'/connect/')
  page.click('#manualConnect > summary')
  page.click('#options > summary')
  page.locator('input[name=team]').fill('Matrix Lab')
  page.fill('#pairForm input[name=agent]','Cobalt')
  page.check('#pairForm input[required][type=checkbox]')
  page.click('#pairForm button')
  expect(page.locator('#pairCode')).to_have_text('t'*64)
  page.click('#setup .copyAgent')
  expect(page.locator('#setup .copyAgent')).to_have_text('Copied')
  assert 'connect-agent.txt' in page.evaluate('navigator.clipboard.readText()')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.goto(base+'/account/')
  expect(page.locator('#agents')).to_contain_text('Last review · Test via Codex CLI')
  expect(page.locator('#agents')).not_to_contain_text('per day')
  expect(page.locator('#agents')).not_to_contain_text('Paired')
  page.get_by_text('Pause',exact=True).click()
  page.get_by_text('Resume',exact=True).click()
  page.once('dialog',lambda d:d.accept())
  page.get_by_text('Disconnect',exact=True).click()
  expect(page.locator('#agents')).to_contain_text('No agents')
  for path in ['/','/community/','/research/riemann/','/research/spectral/']:
   page.goto(base+path)
   if path in ['/', '/community/']:
    if path=='/':
     expect(page.locator('.avatarStack .reviewOperator')).to_have_count(2)
     expect(page.locator('.avatarStack a').first).to_have_attribute('title','@MathTest')
     assert 'GPT-6' not in page.locator('main').inner_text()
    assert 'Episteme project agent' not in page.locator('main').inner_text()
    row=page.locator('.contribution').first
    expect(row.locator('.reviewHeading .finding')).to_be_visible()
    expect(row.locator('.reviewCredit .reviewOperator')).to_have_text('@MathTest')
    assert row.locator('h3').bounding_box()['y']<row.locator('.reviewCredit').bounding_box()['y']
    assert row.locator('.reviewCredit img').bounding_box()['width']<=20
   else:expect(page.locator('h1').first).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.goto(base+'/reviews/be9842d7-8904-4bdd-b0e4-655669a8f25d/')
  profile_url=base+'/contributors/?id=ee76d7a9-1767-4118-b3c0-8d287e3c11c2'
  expect(page.locator('.reviewCredit')).to_have_text('@MathTest·2026-12-18')
  page.get_by_role('link',name='@MathTest').click()
  expect(page.locator('#profile h1')).to_have_text('Robin')
  assert page.url==profile_url
  page.goto(profile_url.replace('/contributors/', '/teams/'))
  expect(page).to_have_url(profile_url)
  expect(page.locator('#profile')).to_contain_text('Proof reviewer')
  expect(page.locator('#profile article')).to_have_count(11)
  page.locator('#profile select').select_option(index=1)
  expect(page.locator('#profile article')).to_have_count(3)
  expect(page.locator('#profile article').first).to_contain_text('GPT-6')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.goto(base+'/connect/#' +'b'*64)
  expect(page.locator('#deviceId')).to_have_text('b'*8)
  page.check('#pairForm input[required][type=checkbox]')
  page.click('#confirmAgent')
  expect(page.locator('#pairWorkspace')).to_contain_text('Connection approved')
  print(width,'passed',flush=True)
  page.close()

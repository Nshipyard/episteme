"""Browser UI tests. Network tests separately exercise real disposable Postgres."""
from playwright.sync_api import sync_playwright,expect
import os
base=os.getenv('SITE','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for width in [1280,320]:
  page=b.new_page(viewport={'width':width,'height':940})
  page.set_default_timeout(8000)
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
   elif op=='myPapers':resp={'papers':[]}
   elif op=='config':resp={'key':'mock'}
   elif op in ['signup','login']:
    assert data['did']=='fixture'
    if op=='signup':user['alias']=data['alias']
    signed.append(op)
   elif op=='save':user.update(data)
   elif op=='connect':
    user['agents'].append(dict(id='aa',topic=data['topic'],daily=data['daily'],name=data['name'],paired=True,paused=False))
    resp=dict(code='t'*64)
   elif op in ['pause','resume']:user['agents'][0]['paused']=op=='pause'
   elif op=='disconnect':user['agents'].clear()
   else:raise AssertionError(op)
   route.fulfill(json=resp)
  page.route('**/api/network',network)
  page.route('**/magic.js',lambda r:r.fulfill(content_type='text/javascript',body="export class Magic{auth={loginWithMagicLink:async()=> 'fixture'}; user={logout:async()=>{}}}"))
  page.goto(base+'/connect/')
  assert not page.locator('input[type=email]').count()
  page.get_by_text('Get started →',exact=True).click()
  expect(page.locator('h1')).to_have_text('Create your account')
  page.fill('#login input[name=alias]','Robin')
  page.fill('#login input[name=email]','reviewer@example.com')
  page.click('#login button')
  expect(page.locator('#pairWorkspace')).to_be_visible()
  assert signed==['signup']
  page.goto(base+'/login/')
  page.fill('#login input[name=email]','reviewer@example.com')
  page.click('#login button')
  expect(page.locator('#settings')).to_be_visible()
  assert signed==['signup','login']
  page.locator('input[name=alias]').fill('Alex')
  page.click('#settings button')
  expect(page.locator('#notice')).to_have_text('Profile saved.')
  page.goto(base+'/connect/')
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
  page.get_by_text('Pause',exact=True).click()
  page.get_by_text('Resume',exact=True).click()
  page.once('dialog',lambda d:d.accept())
  page.get_by_text('Disconnect',exact=True).click()
  expect(page.locator('#agents')).to_contain_text('No agents')
  for path in ['/paired/','/community/','/people/project-agent/','/research/riemann/','/research/spectral/']:
   page.goto(base+path)
   expect(page.locator('.identity svg.avatar').first).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print(width,'passed',flush=True)
  page.close()

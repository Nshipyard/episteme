from playwright.sync_api import sync_playwright,expect
import os,json
from pathlib import Path
url=os.getenv('SITE','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for width in [1280,320]:
  page=b.new_page(viewport={'width':width,'height':900},color_scheme='light' if width==1280 else 'dark')
  page.set_default_timeout(4500)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
  def go(path):
   page.goto(url+path)
   page.evaluate('document.fonts.ready')
   if page.evaluate('document.documentElement.scrollWidth>innerWidth'):errors.append('overflow '+path)
  go('/')
  page.screenshot(path=f'/tmp/episteme-home{width}.png')
  go('/submit/')
  page.click('#sample')
  page.reload()
  expect(page.locator('#question')).to_have_value('Does this step require x ≥ 0?')
  page.click('#preview')
  with page.expect_download() as d:page.click('#export')
  assert json.load(open(d.value.path()))['status']=='No review yet'
  go('/search/')
  page.fill('#search','spectral detection')
  expect(page.locator('#count')).to_contain_text('2 review')
  for claim in json.load(open('dist/api/v1/research.json')):
   go('/claims/%s/v/%s/spans/step/'%(claim['key'],claim['version']))
   expect(page.locator('h1')).to_have_text(claim['question'])
   assert page.locator('math').count()
   if claim['key']=='erh':page.screenshot(path=f'/tmp/episteme-reader{width}.png')
  go('/claims/sqrt/v/1/spans/step/')
  page.click('#response summary')
  for k in ['evidence','method','limitations']:page.fill('form #'+k,'Scoped reply '+k)
  page.reload()
  page.click('#response summary')
  expect(page.locator('form #method')).to_have_value('Scoped reply method')
  page.click('#reply button:not([type])')
  with page.expect_download() as r:page.click('#saveReport')
  go('/tasks/sqrt-1/')
  for f,verdict in [(r.value.path(),'Valid format'),('dist/valid.json','Valid format'),('dist/rejected.json','Rejected')]:
   page.set_input_files('#file',f)
   expect(page.locator('#feedback')).to_contain_text(verdict)
  for path in ['/methods/','/contribute/','/data/','/activity/','/research/riemann/','/protocol/']:go(path)
  go('/modules/')
  page.click('#imports a:first-child')
  assert page.locator('#moduleName').input_value()!='Main'
  page.go_back()
  expect(page.locator('#moduleName')).to_have_value('Main')
  print(width,errors,flush=True)
  assert not errors
 b.close()

from playwright.sync_api import sync_playwright,expect
import secrets,sys
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 a=b.new_page(viewport={'width':360,'height':844})
 url=sys.argv[1]
 k=secrets.token_hex(32)
 def send(data,key=None,expected=200):
  r=a.request.post(url+'/api/intake',data=data,headers={'Idempotency-Key':key or secrets.token_hex(32)})
  assert r.status==expected,r.status
  return r.json()
 room=send(dict(op="create",kind="packet",consent=True,payload=dict(version=1,status="No review yet",source="Test",question="For all real inputs?",step="Remove the square root.",argument="sqrt(x²)=x",assumptions="x real",conclusion="equal")),k)
 try:
  a.goto(url+'/review/#'+room['url'].split('#')[1])
  a.context.grant_permissions(['clipboard-read','clipboard-write'])
  a.click('#discussion summary')
  a.fill('#linkMessage','Earlier note')
  a.click('#sendLink')
  expect(a.locator('#notesList')).to_contain_text('Earlier note')
  for i,mode in enumerate(['challenge','rederive']):
   a.select_option('#mode',mode)
   a.click('#invite')
   a.click('.copyAgent')
   expect(a.locator('.copyAgent')).to_have_text('Copied')
   line=a.evaluate('navigator.clipboard.readText()')
   assert line==a.locator('#invitePrompt code').inner_text()
   code=line.split()[-1]
   assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
   x=send(dict(op="brief",token=code))
   assert x['mode']==mode and 'Earlier note' not in str(x) and 'reasoning' not in str(x)
   send(dict(op='read',token=code),expected=404)
   data=dict(op='assess',token=code,digest=x['digest'],consent=True,result=dict(model='integration test',method=mode,reasoning='At -1 the values differ.' if i==0 else 'The principal root gives absolute value.',limits='real inputs only',exposure='prior',relationship='project test',outcome='counterexample'))
   send(data)
   send(data,expected=409)
   a.get_by_text('Refresh results').click()
   expect(a.locator('#checks h2')).to_contain_text(str(i+1))
   print(mode,'passed',flush=True)
  a.reload()
  expect(a.locator('#checks h2')).to_contain_text('2')
  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
 finally:
  print('temporary room removed',send(dict(op="remove"),k)['removed'])

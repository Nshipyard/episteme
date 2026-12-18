"""Exercise the separate invitation UI on a fresh disposable database."""
from playwright.sync_api import sync_playwright,expect
import subprocess as sp,os,uuid,tempfile,json,time,urllib.request
from pathlib import Path
from contextlib import contextmanager
db='epi_trial_'+uuid.uuid4().hex
@contextmanager
def trial():
 with tempfile.TemporaryDirectory() as tmp:
  env=dict(os.environ,PORT='8873',DATABASE_URL='postgresql:///'+db+'?host=/tmp',
    ARCHIVE_DIR=tmp+'/public',SIGNING_KEY=tmp+'/key',ROOT_KEY=tmp+'/pub')
  def node(*args):
   return sp.check_output(['node','server/index.js',*args],env=env,text=True).strip()
  sp.run(['createdb',db],check=True)
  try:
   sp.run(['openssl','genpkey','-algorithm','ed25519','-out',env['SIGNING_KEY']],check=True)
   sp.run(['openssl','pkey','-in',env['SIGNING_KEY'],'-pubout','-out',env['ROOT_KEY']],check=True)
   node('migrate')
   a=node('invite','trial')
   m=node('invite','trialadmin','moderator')
   server=sp.Popen(['node','server/index.js'],env=env)
   try:
    for _ in range(50):
     if server.poll() is not None:raise RuntimeError('server stopped')
     try:
      urllib.request.urlopen('http://127.0.0.1:8873/operator/').close()
      break
     except OSError:time.sleep(.1)
    yield a,m,lambda:node('worker')
   finally:
    server.terminate()
    server.wait()
  finally:sp.run(['dropdb',db],check=True)
with trial() as (a,m,release),sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 def login(token):
  page=b.new_page()
  page.set_default_timeout(5000)
  page.goto('http://127.0.0.1:8873/operator/')
  page.fill('#token',token)
  page.click('#identity')
  expect(page.locator('#tools')).to_be_visible()
  return page
 u=login(a)
 u.set_input_files('#file','dist/valid.json')
 expect(u.locator('#preview')).to_contain_text('counterexample')
 u.check('#consent')
 u.click('#submit')
 expect(u.locator('#result')).to_contain_text('pending')
 ident=u.input_value('#id')
 admin=login(m)
 admin.click('#moderation summary')
 admin.click('#queue')
 expect(admin.locator('#pending')).to_contain_text(ident)
 admin.fill('#decisionId',ident)
 admin.fill('#reason','Synthetic fixture')
 admin.check('#rights')
 admin.click('#accept')
 expect(admin.locator('#result')).to_contain_text('accepted')
 head=release()
 u.click('#receipt')
 expect(u.locator('#result')).to_contain_text(head)
 print('Passed browser report, moderator, worker and receipt lookup')
 b.close()

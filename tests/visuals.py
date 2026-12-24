"""Run against a local build with SITE=http://127.0.0.1:8765 python3 tests/visuals.py."""
import os, json
from playwright.sync_api import sync_playwright
base=os.environ.get("SITE","http://127.0.0.1:8765")
with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    t=browser.new_page()
    errors=[]
    t.on("pageerror",lambda e: errors.append(str(e)))
    for paper in json.load(open("dist/curated-papers.json")):
        key=paper["group"]
        t.goto(f"{base}/research/{key}/#proof-step-1",wait_until="domcontentloaded")
        panel=t.locator("#proof-step-1 .stepVisual")
        panel.wait_for(timeout=5000)
        for w in (1240,320):
            t.set_viewport_size({"width":w,"height":900})
            panel.evaluate("""root=>{
              const input=root.querySelector('input,select');
              const values=input.options?[...input.options].map(o=>o.value):Array.from({length:1+Number(input.max)-Number(input.min)},(_,i)=>Number(input.min)+i);
              const buttons=[...root.querySelectorAll('button')];
              for(const button of buttons.length?buttons:[null]){
                button?.click();
                for(const v of values){
                  input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));
                  if(/NaN|undefined|Infinity/.test(root.innerHTML)||root.scrollWidth>root.clientWidth+1||!root.querySelector('.vxNote').textContent)throw Error(location.pathname+' '+v)
                }
              }
            }""")
        print(key,flush=True)
    assert not errors,errors
    browser.close()

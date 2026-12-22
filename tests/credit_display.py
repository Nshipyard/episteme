"""Account balance, history labels and the signed-in paper link."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv('SITE', 'http://127.0.0.1:8765')
paper = dict(id="p", reader="a"*64, title="A paper with a long title on a narrow screen",
             version="v1", expires="2027-01-01", steps=2, checks=0)
events = [dict(event=event, amount=n, paper="p" if event=="submission" else None, created="2026-12-20T00:00:00Z")
          for event,n in [('submission',-1),('failed',0),('earned',1),('starter',3)]]
def serve(route):
    op = route.request.post_data_json['op']
    if op == "me":
        return route.fulfill(json=dict(id="test", alias="Reviewer", jobs=[], agents=[],
              credits=dict(balance=balance,earned=1,spent=4-balance,history=events) if balance < 100 else
              dict(balance=balance,granted=100,earned=0,spent=2,history=[
                dict(event="grant",amount=100,created="2026-12-20T04:00:00Z"),
                events[0],events[0],events[-1]])))
    route.fulfill(json=dict(activeLimit=5,papers=[paper] if op=="myPapers" else []))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width,balance in [(1280,101),(768,1),(320,0),(320,101)]:
        page=browser.new_page(viewport=dict(width=width,height=950))
        page.set_default_timeout(5000)
        page.route("**/api/network",serve)
        page.goto(base+"/account/")
        panel=page.locator("#creditHistory")
        expect(panel.locator(".creditOverview strong")).to_have_text(str(balance))
        expect(panel).to_contain_text("1 of 5 unlisted reviews active")
        expect(panel.locator("ol")).to_be_hidden()
        panel.locator("summary").click()
        expect(panel.locator("li>strong")).to_have_text(["+100","−1","−1","+3"] if balance==101 else ["−1","0","+1","+3"])
        expect(panel.locator("li a").first).to_have_attribute("href","/research/#"+paper["reader"])
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("CAPTURE"):
            panel.screenshot(path=f"/tmp/epithree/account{width}.png")
        page.close()

from playwright.sync_api import sync_playwright, expect
import os
url = os.getenv("SITE", "http://127.0.0.1:8765")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    for width in [1200, 340]:
        page = browser.new_page(viewport={"width":width,"height":900})
        page.set_default_timeout(4000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url+"/research/spectral/")
        expect(page.locator('a[href="/demo/"]')).to_have_count(0)
        page.goto(url+"/research/spectral/repair/")
        expect(page).to_have_url(url+"/demo/")
        assert "spectral" not in page.locator("main").inner_text().lower()
        for x, expected in [(4,"16 = 16"), (2,"4 ≠ 8"), (0,"missing solution")]:
            page.locator("#trySolution input").fill(str(x))
            page.get_by_text("Check value",exact=True).click()
            expect(page.locator("#trySolution output")).to_contain_text(expected)
        tabs = page.locator(".obWalk .row button")
        expect(page.locator(".obList button")).to_have_count(3)
        expect(page.locator(".obList button").first).to_contain_text("Step 1 · Initial example")
        tabs.nth(1).click()
        expect(page.locator(".obDetail")).to_contain_text("Step 1 → Step 2 → Step 3")
        page.locator(".obList button").last.click()
        expect(page.locator(".obDetail")).to_contain_text("omitted")
        tabs.nth(2).click()
        expect(page.get_by_text("Awaiting recheck",exact=True)).to_have_count(3)
        tabs.nth(3).click()
        expect(page.locator(".obHistory")).to_contain_text("(0 + 4) / 2 = 2")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.goto("about:blank")
        page.goto(url+"/demo/#step-5")
        expect(page).to_have_url(url+"/demo/#proof-step-6")
        expect(page.locator("#proof-step-6")).to_be_in_viewport()
        expect(tabs.nth(2)).to_have_attribute("aria-pressed","true")
        page.reload()
        expect(page.locator("#proof-step-6")).to_be_in_viewport()
        assert not errors, errors
        page.close()

    # Drive owner controls against the same staged responses as the walkthrough.
    import json, subprocess
    fixture = json.loads(subprocess.check_output(["node","--input-type=module","-e",
        "import {body,repair,walkthrough} from './scripts/review-demo.js';console.log(JSON.stringify({body,repair,stages:walkthrough()}))"]))
    page = browser.new_page(viewport={"width":390,"height":900})
    page.set_default_timeout(5000)
    page.on("dialog", lambda dialog: dialog.accept())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    stage = 0
    def owner(route):
        global stage
        data=route.request.post_data_json
        if data["op"]=="readPaper":
            record=fixture["stages"][stage]
            for step in record["steps"]:
                step["notes"]=[]
            return route.fulfill(json=dict(**record,body=fixture["body"],mapPin="pin",manageId="owner"))
        if data["op"]=="reconsider":
            assert data["blind"] and data["id"]=="owner"
            stage=1
        if data["op"]=="repairStep":
            assert data["uses"]==[3] and data["pin"]=="pin" and data["receipt"]=="example"
            assert data["argument"]==fixture["repair"]["argument"] and not data["public"]
            stage=2
        return route.fulfill(json={})
    page.route("**/api/network",owner)
    page.goto(url+"/research/#"+"b"*64)
    page.get_by_text("Look for missing questions").click()
    page.get_by_text("Propose a correction").click()
    form=page.locator(".obligations form")
    for i,key in enumerate(["assumptions","argument","reason"]):
        form.locator("textarea").nth(i).fill(fixture["repair"][key])
    form.locator("[name=uses]").check()
    form.locator("button").click()
    expect(page.locator(".obHistory")).to_contain_text("Awaiting recheck")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors,errors

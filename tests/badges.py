"""Run against dist on localhost:8733 and node scripts/badge-preview/server.js."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect

site = "http://127.0.0.1:8733"
demo = "http://127.0.0.1:8732/"
entry = json.loads(Path("dist/badges/v1.json").read_text())["entries"][0]
target = site + "/s/" + entry["id"] + "/"
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    context = browser.new_context(permissions=["clipboard-read", "clipboard-write"])
    page = context.new_page()
    page.set_default_timeout(4500)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    for width in (1280, 320):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(demo)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.locator("#embed img").evaluate("img=>img.naturalWidth>0")
        assert page.locator(".lean").evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(25, 119, 59)"
        page.click("#quick")
        expect(page.locator("#quick")).to_have_text("Copied")
        snippet = page.evaluate("navigator.clipboard.readText()")
        for state in ("support", "dispute","revision"):
            page.select_option("select", state)
            expect(page.locator("#quick")).to_be_hidden()
            page.click("#sample")
            expect(page.locator("dialog")).to_contain_text("Simulated finding")
            page.click("#close")
        page.select_option("select","actual")
        page.click("#embed a")
        expect(page).to_have_url(target)
        expect(page.locator("main")).to_contain_text("Independent review open")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.click("text=Get this badge")
        expect(page.locator("#badgeCode")).to_have_value(snippet)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.uncheck("#badgeLive input")
        assert "<script" not in page.input_value("#badgeCode")
        assert "/api/badge?key=" in page.input_value("#badgeCode")
        page.check("#badgeLive input")
        for bad in [entry["source"].replace(entry["revision"], "0"*40),
                    site+"/research/#private", "https://example.org/?status=verified"]:
            page.fill("#badgeURL",bad)
            expect(page.locator("#badgeOutput")).to_be_hidden()
            expect(page.locator("#badgeCode")).to_have_value("")
        for link in [entry["partner"],entry["source"],entry["source"]+"#L1320",target]:
            page.fill("#badgeURL",link)
            expect(page.locator("#badgeCode")).to_have_value(snippet)
        for fmt in ("Markdown","Link","HTML"):
            page.select_option("#badgeFormat",label=fmt)
            page.click("#badgeCopy")
            expect(page.locator("#badgeCopy")).to_have_text("Copied")
            assert page.evaluate("navigator.clipboard.readText()")==page.input_value("#badgeCode")
            assert target in page.input_value("#badgeCode")
        print("Proof, embed and builder passed",width)
    assert not errors, errors
    other = browser.new_page(java_script_enabled=False)
    other.goto(demo)
    assert other.locator("#embed").inner_html()==snippet
    assert other.locator("#embed img").evaluate("img=>img.naturalWidth>0")
    other.click("#embed a")
    expect(other).to_have_url(target)
    assert other.locator("main img").evaluate("img=>img.naturalWidth>0")
    print("External embed passed with JavaScript disabled")

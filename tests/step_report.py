"""Publish only synthetic test evidence on a disposable local database."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

site = os.environ["SITE"]
assert urlparse(site).hostname in ("127.0.0.1", "localhost")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for width in (1280, 320):
        page = browser.new_page(viewport={"width":width, "height":900})
        page.set_default_timeout(5000)
        page.context.grant_permissions(["clipboard-read","clipboard-write"])
        page.goto(site + "/research/example/#proof-step-1")
        step = page.locator("#proof-step-1")
        step.get_by_text("Copy public review prompt", exact=True).click()
        prompt = page.evaluate("navigator.clipboard.readText()")
        assert "publish" in prompt and "/tasks/sqrt-1/agent.txt" in prompt
        page.goto(site + "/tasks/sqrt-1/")
        page.set_input_files("#file", "dist/valid.json")
        expect(page.locator("#feedback")).to_contain_text("Valid format")
        page.click("#sharePacket")
        expect(page.locator("#linkResult")).to_contain_text("Confirm public")
        page.check("#linkConsent")
        page.click("#sharePacket")
        link = page.locator("#linkResult a")
        expect(link).to_be_visible()
        assert link.get_attribute("href").startswith("/research/example/#review-")
        link.click()
        review = page.locator(page.url.split("/")[-1])
        expect(review).to_contain_text("two sides")
        expect(review).to_be_in_viewport()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.close()

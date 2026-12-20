"""Run against a disposable local PostgreSQL server. Creates and removes synthetic unlisted links."""
import json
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
        sent = []
        page.on("request", lambda req: sent.append(req.post_data_json) if req.url.endswith("/api/intake") else None)
        page.goto(site+"/research/riemann/#step-2")
        step = page.locator("#proof-step-3")
        status = page.locator('[aria-controls="proof-step-3"] .stepStatus')
        step.get_by_text("Copy review prompt", exact=True).click()
        prompt = page.evaluate("navigator.clipboard.readText()")
        report = json.loads(prompt.split("\n\n")[-1])
        assert report["task"] == "gain-1"
        report.update(outcome="objection",method="Synthetic test",evidence="Test only $n=1$ <b>literal</b>",limitations="No mathematical review")
        field = step.get_by_label("AI report",exact=True)
        field.fill(json.dumps(dict(report,manifest="wrong")))
        expect(step.locator(".reportPanel output")).to_contain_text("version")
        approve = step.get_by_text("Approve and save review")
        expect(approve).to_have_count(0)
        field.fill("Result\n```json\n"+json.dumps(report)+"\n```")
        expect(step.locator(".reportEvidence math")).to_be_attached()
        expect(step.locator(".reportEvidence b")).to_have_count(0)
        expect(status).to_contain_text("Awaiting review")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        approve.click()
        expect(status.locator(".personalFinding")).to_contain_text("Gap flagged")
        page.reload()
        expect(step.locator(".reportEvidence")).to_contain_text("Test only")
        expect(page.locator(".stepStatus .personalFinding:not([hidden])")).to_have_count(1)
        step.get_by_text("Share an unlisted review link").click()
        submit = step.get_by_text("Submit unlisted report")
        submit.click()
        assert not sent
        step.locator(".reportCard input[type=checkbox]").check()
        submit.click()
        review = step.get_by_text("Open review link ↗")
        expect(review).to_be_visible()
        assert len(sent)==1 and sent[0]["payload"]==report and not sent[0]["offer"]
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.on("dialog", lambda dialog: dialog.accept())
        step.get_by_text("Remove link",exact=True).click()
        expect(step.get_by_text("Link removed.")).to_be_visible()
        step.get_by_text("Remove local review").click()
        expect(step.locator(".findingRow .finding:visible")).to_have_text("Awaiting review")
        page.close()

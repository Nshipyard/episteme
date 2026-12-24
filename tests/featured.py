"""Homepage, dynamic math and contributor credit on an unlisted first pass."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("SITE", "http://127.0.0.1:8765")
quote = r"By substitution we have \[x^2=4x"
body = dict(title="Example", url="https://example.org/paper.pdf", version="v1",
            claim="Algebra", sourceText=quote + r"\]", steps=[])
result = dict(model="Test model", outcome="uncertain", reasoning="Scope limited.",
              method="Substitution", limits="One equation")
check = dict(role="challenge", result=result, profile_id="test", github_id="12", github_login="MathTest")
steps = [dict(question=rf"Does \(x={i}\) work?", candidate=f"M{i+1}", round=1,
              location="Example", importance="Check both roots.", assumptions="Real variables",
              argument=quote, requires=[], checks=[], project=[check if i == 0 else dict(role="challenge", result=result)])
         for i in (0, 4)]
coverage = [dict(author=True, mapper=True, auditor=True, candidates=[], receipts=[],
                 decisions=[dict(id=s["candidate"], action="accept", reason=r"Test \(x\).") for s in steps])]

curated = []

def respond(route):
    if route.request.post_data_json["op"]=="reviewCode": return route.fulfill(json=dict(code="f"*64,login="fixture"))
    if route.request.post_data_json["op"] == "curatedChecks":
        return route.fulfill(json=dict(steps=curated))
    if route.request.post_data_json["op"] == "readPaper":
        return route.fulfill(json=dict(body=body, steps=steps, coverage=coverage))
    route.fulfill(json=dict(papers=[], steps=0))

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (1280, 320):
        page = browser.new_page(viewport=dict(width=width, height=900))
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        page.set_default_timeout(4500)
        page.route("**/api/network", respond)
        page.goto(base + "/")
        expect(page.locator(".featuredPapers > .featureColumns .paperCard")).to_have_count(6)
        expect(page.locator('.featuredPapers a[href="/research/bsd/"]').first).to_be_visible()
        expect(page.locator('.featuredPapers a[href^="https://news.ycombinator.com/"]')).to_have_count(0)
        page.locator(".morePapers summary").click()
        expect(page.locator('.morePapers a[href="/research/tate/"]').first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.goto(base + "/search/?q=Beal")
        expect(page.locator('.result[data-group="recent"] a[href="/research/beal/"]')).to_be_visible()
        page.goto(base + "/research/bsd/")
        suite = page.locator(".formalChecks")
        expect(suite.locator("summary")).to_contain_text("All 5 of 5 required Lean challenges accepted")
        suite.locator("summary").click()
        expect(suite.locator("li a")).to_have_count(5)
        expect(suite.locator("li").first).to_contain_text("Weak BSD")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        suite.locator("summary").click()
        start = page.locator(".reviewStart")
        paper = page.locator("#briefData").evaluate("node => JSON.parse(node.textContent)")
        step = paper["steps"][0]
        expect(start.locator("h2")).to_have_text(step["question"])
        page.evaluate("document.fonts.ready")
        copy = start.get_by_role("button", name="Copy prompt for your agent")
        assert copy.bounding_box()["y"] + copy.bounding_box()["height"] <= (568 if width == 320 else 720)
        start.locator("summary").click()
        expect(start.locator("pre")).to_be_visible()
        copy.click()
        expect(page.get_by_text("Copied",exact=True).first).to_be_visible()
        prompt = page.evaluate("navigator.clipboard.readText()")
        assert prompt.split("\nVerified by Episteme")[0] == start.locator("pre").text_content() == page.locator(".stepPrompt pre").first.text_content()
        assert "current model" in prompt and "connector.mjs" not in prompt and "wait for my answer" in prompt
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        start.locator("summary").click()
        start.get_by_role("link", name="Read the proof step").click()
        expect(page.locator("#proof-step-1 h2")).to_be_in_viewport()
        curated.append(dict(pin=step["agentPin"], checks=[check, dict(check, role="rederive")]))
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(start).to_have_count(0)
        expect(page.get_by_text("Copy public review prompt", exact=True)).to_be_visible()
        curated.clear()
        expect(page.locator(".graphLink")).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.goto(base + "/research/#" + "b"*64)
        expect(page.locator(".checkProgress")).to_contain_text("0 of 4 community checks complete")
        expect(page.locator(".formalChecks")).to_have_count(0)
        expect(page.locator(".authorNotice")).to_contain_text("@MathTest")
        expect(page.locator(".obList math")).to_have_count(2)
        for button in page.locator(".obList button").all():
            button.click()
            expect(page.locator(".obDetail math")).to_have_count(2)
        expect(page.locator(".passage .mathBlock")).to_have_count(2)
        summary = page.locator(".checkRow > summary")
        expect(summary.first.locator("img")).to_have_count(1)
        expect(summary.first).to_contain_text("@MathTest")
        expect(summary.first).to_contain_text("Test model")
        expect(summary.first).not_to_contain_text("Challenge")
        expect(summary.last).not_to_contain_text("@MathTest")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.close()

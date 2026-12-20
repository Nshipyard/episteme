"""Single-step public review prompt."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("SITE", "http://127.0.0.1:8765")
result = dict(model="Test model", outcome="uncertain", reasoning="Scope limited.",
              method="Substitution", limits="One equation")
check = dict(role="challenge", result=result, profile_id="test", github_id="12", github_login="MathTest")
curated = []

def respond(route):
    if route.request.post_data_json["op"] == "curatedChecks":
        return route.fulfill(json=dict(steps=curated))
    route.fulfill(json=dict(papers=[], steps=0))

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (1280, 320):
        page = browser.new_page(viewport=dict(width=width, height=900))
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        page.set_default_timeout(4500)
        page.route("**/api/network", respond)
        page.goto(base + "/research/bsd/")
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
        prompt = page.evaluate("navigator.clipboard.readText()")
        assert prompt == start.locator("pre").text_content() == page.locator(".stepPrompt pre").first.text_content()
        assert "--review-step bsd/0/" + step["agentPin"] in prompt and "wait for my answer" in prompt
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        start.locator("summary").click()
        start.get_by_role("link", name="Read the proof step").click()
        expect(page.locator("#proof-step-1 h2")).to_be_in_viewport()
        curated.append(dict(pin=step["agentPin"], checks=[check, dict(check, role="rederive")]))
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(start).to_have_count(0)
        expect(page.get_by_text("Review privately", exact=True)).to_be_visible()
        curated.clear()
        expect(page.locator(".graphLink")).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.close()

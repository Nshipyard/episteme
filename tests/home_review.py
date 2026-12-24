"""Exercise the homepage recommendation against the same pinned steps as the reader."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("SITE", "http://127.0.0.1:8765")
updates = {}

def network(route):
    req = route.request.post_data_json
    if route.request.post_data_json["op"]=="reviewCode": return route.fulfill(json=dict(code="f"*64,login="fixture"))
    if req["op"] == "curatedChecks":
        return route.fulfill(json=dict(steps=updates.get(req["group"], [])))
    route.fulfill(json=dict(papers=[], active_agents=2))

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width, height in [(1280, 720), (390, 844), (320, 568)]:
        updates.clear()
        page = browser.new_page(viewport=dict(width=width, height=height))
        page.set_default_timeout(4500)
        page.context.grant_permissions(["clipboard-read", "clipboard-write"])
        page.route("**/api/network", network)
        page.goto(base + "/")
        pick = page.locator("#homePick")
        expect(pick.locator("h3")).to_have_text("The Riemann hypothesis")
        page.evaluate("document.fonts.ready")
        copy = pick.get_by_role("button", name="Copy prompt for your agent")
        expect(page.locator(".mission h1")).to_have_text("Review a mathematical proof.")
        expect(page.locator(".movement #startRequest")).to_be_visible()
        expect(page.locator("#featured #homePick")).to_be_visible()
        page.locator("#featured").evaluate("e=>e.scrollIntoView()")
        expect(copy).to_be_in_viewport(ratio=1)
        copy.click()
        expect(page.get_by_text("Copied",exact=True).first).to_be_visible()
        prompt = page.evaluate("navigator.clipboard.readText()")
        pick.locator("summary").click()
        expect(pick.locator("pre")).to_be_visible()
        assert prompt.split("\nVerified by Episteme")[0] == pick.locator("pre").text_content()
        assert "current model" in prompt and "connector.mjs" not in prompt and "wait for my answer" in prompt
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        papers = page.locator("#homePicks").evaluate("e=>JSON.parse(e.textContent)")
        pick.get_by_text("Read step 3 →").click()
        expect(page.locator("#proof-step-3 h2")).to_be_in_viewport()
        assert prompt.split("\nVerified by Episteme")[0] == page.locator("#proof-step-3 .stepPrompt pre").first.text_content()
        page.goto(base + "/")
        for paper in papers:
            updates[paper["group"]] = [dict(pin=s["agentPin"], checks=[], inProgress=2) for s in paper["steps"]]
        updates["spectral"][2]["inProgress"] = 0
        page.reload()
        expect(pick.locator("pre")).to_contain_text(papers[1]["steps"][2]["agentPin"])
        updates["spectral"][2]["inProgress"] = 2
        page.reload()
        expect(pick.locator("a")).to_have_attribute("href", "/search/")
        expect(copy).to_have_count(0)
        page.close()
        print(width, "homepage passed")

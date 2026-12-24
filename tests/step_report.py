"""Publish only synthetic test evidence on a disposable local database."""
import os
import json
import subprocess
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

site = os.environ["SITE"]
assert os.environ["TEST_DATABASE_URL"].startswith(("postgresql:///", "postgresql://localhost", "postgresql://127.0.0.1"))
assert urlparse(site).hostname in ("127.0.0.1", "localhost")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for width in (1280, 320):
        page = browser.new_page(viewport={"width":width, "height":900})
        page.set_default_timeout(5000)
        page.context.grant_permissions(["clipboard-read","clipboard-write"])
        page.route("https://avatars.githubusercontent.com/**",lambda route: route.fulfill(content_type="image/svg+xml",body='<svg xmlns="http://www.w3.org/2000/svg"/>'))
        page.goto(site + "/research/example/#proof-step-1")
        step = page.locator("#proof-step-1")
        step.get_by_text("Copy public review prompt", exact=True).click()
        expect(step.locator(".reviewAccess a")).to_be_visible()
        # Simulate the signed-in browser route against the same disposable
        # database. The local preview deliberately has no account endpoints.
        grants = json.loads(subprocess.check_output(["node","--input-type=module","-e","""
            import pg from "pg";
            import {network} from "./server/network.js";
            import {randomUUID} from "node:crypto";
            import {hash} from "./server/archive.js";
            const db = new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
            const issuer = randomUUID();
            const auth = await network(db,{op:"signup",alias:"Test Reader"},{issuer,proof:issuer});
            await db.query("UPDATE contributors SET github_login='fixture', github_id=9000000000+floor(random()*1000000000)::bigint WHERE identity_hash=$1",[hash(issuer)]);
            const {curatedTasks} = await import("./server/public-steps.js");
            const issue = scope => network(db,{op:"reviewCode",scope},auth);
            const step = "step:" + curatedTasks("riemann")[4].pin;
            console.log(JSON.stringify({[step]:await issue(step),"task:sqrt-1":await issue("task:sqrt-1") }));
            await db.end();
        """]))
        def issue(route):
            request = route.request.post_data_json
            if request["op"] != "reviewCode":
                return route.continue_()
            if request.get("checkOnly"): return route.fulfill(json=dict(login="fixture"))
            route.fulfill(json=grants.pop(request["scope"]))
        page.route("**/api/network",issue)
        step.get_by_text("Copy public review prompt",exact=True).click()
        expect(step.locator(".stepActions .reviewAccess")).to_contain_text("Posting as @fixture")
        expect(step.locator(".stepActions").get_by_text("Copied",exact=True)).to_be_visible()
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
        expect(review.locator(".gitIdentity")).to_contain_text("@fixture")
        expect(review).to_be_in_viewport()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.goto(site + "/research/riemann/#proof-step-5")
        action = page.locator("#proof-step-5 .copyStep")
        action.click()
        expect(action).to_have_text("Copied")
        text = page.evaluate("navigator.clipboard.readText()")
        assert "reviewCode" not in text and "/publish/" in text
        draft = json.loads(next(line for line in text.splitlines() if line.startswith('{"op":')))
        draft["results"][0].update(method="Fixture",reasoning="Synthetic step five review",limits="UI test",model="Fixture")
        page.goto(site + "/publish/")
        page.fill("#reviewJSON", json.dumps(draft))
        expect(page.locator("#reviewPreview")).to_contain_text("Step 5")
        expect(page.locator(".reviewAccess")).to_contain_text("@fixture")
        assert len(grants) == 1
        page.get_by_role("button",name="Publish review").click()
        page.get_by_text("View published review").click()
        expect(page.locator(page.url.split("/")[-1])).to_contain_text("Synthetic step five review")
        assert not grants
        page.close()

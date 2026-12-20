"""Disposable browser journey. Supply the pinned #74 or --davis .lean file and an output folder."""

from playwright.sync_api import sync_playwright, expect
import json, sys, subprocess as sp, uuid, time
from pathlib import Path
from hashlib import sha256
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial

viewport = 320 if "--mobile" in sys.argv[3:] else 1200
src = Path(sys.argv[1]).read_text()
out = Path(sys.argv[2])
out.mkdir(exist_ok=True, parents=True)
rev = "98ddcc8f68f5b2a56effb18453d0c13ea76a7b5e"
path = "proofs/Erdos74.erdos_74.variants.sqrt.lean"
repo = "lefttosolve2/open-math-agents"
davis = "--davis" in sys.argv[3:]
if davis:
    repo = "1337isnot1337/solved-conjectures"
    rev = "d1f6b6026bf600cc730547dfcf244f7b195c28ce"
    path = "lean/Conjectures/HornakGroupGraph.lean"
assert sha256(src.encode()).hexdigest() == (
    "f12812fff5a5d405d3312934173f10a82decaba929838af993df26e6e870efad" if davis else
    "c337504102192f9a205953e8b7f20387434039ffc8a8e064f61a5bc3983f00fa"
), "Use the exact commit-pinned public source"
url = f"https://github.com/{repo}/blob/{rev}/{path}"
db = "epi_flow_" + uuid.uuid4().hex
start = time.monotonic()


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128


http = Server(("127.0.0.1", 0), partial(Static, directory="dist"))
Thread(target=http.serve_forever, daemon=True).start()
site = "http://127.0.0.1:" + str(http.server_port)
sp.run(["createdb", db], check=True)


def call(name, op, **params):
    proc.stdin.write(json.dumps(dict(name=name, data=dict(op=op, **params))) + "\n")
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())


def ok(name, op, **params):
    status, data = call(name, op, **params)
    assert status == 200, (op, status, data)
    return data


def shot(page, key, selector=None):
    page.evaluate("document.fonts.ready")
    if selector:
        page.locator(selector).first.evaluate("n=>n.scrollIntoView({block:'center'})")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), key
    page.screenshot(path=str(out / (key + ".png")))
    print(key, round(time.monotonic() - start, 1), flush=True)


def session(name, width=viewport):
    ctx = browser.new_context(
        viewport=dict(width=width, height=860),
        permissions=["clipboard-read", "clipboard-write"],
    )
    if name != "Guest":
        ctx.add_init_script(
            "if(location.hostname==='127.0.0.1')document.cookie='__Host-epimember=1; Secure; Path=/'"
        )

    def route(r):
        u = r.request.url
        if u == site + "/api/network":
            data = r.request.post_data_json
            status, res = call(name, **data)
            return r.fulfill(status=status, json=res)
        if u.startswith(site + "/research/p/"):
            return r.fulfill(path="dist/public-reader.html", content_type="text/html")
        if (
            u
            == f"https://raw.githubusercontent.com/{repo}/{rev}/{path}"
        ):
            return r.fulfill(body=src, headers={"Access-Control-Allow-Origin": "*"})
        if u.startswith(site + "/"):
            return r.continue_()
        return r.abort()

    ctx.route("**/*", route)
    ctx.set_default_timeout(9000)
    ctx.on("weberror", lambda e: (errors.append(str(e.error)), print(e.error)))
    return ctx.new_page()


def vote(name, report, expected, width=viewport):
    p = session(name, width)
    p.goto(public)
    p.fill(".issuePanel textarea", json.dumps(report))
    p.check(".issuePanel input[type=checkbox]")
    p.get_by_text("Submit independent review", exact=True).click()
    expect(p.locator(".issuePanel")).to_contain_text(expected)
    return p


errors = []
try:
    proc = sp.Popen(
        ["node", "tests/erdos-session.mjs", db],
        text=True,
        stdin=sp.PIPE,
        stdout=sp.PIPE,
    )
    with sync_playwright() as w:
        browser = w.chromium.launch(channel="chrome")
        page = session("Author")
        page.goto(site + "/submit/")
        page.fill("#startRequest input", url)
        expect(page.locator("#skipPass")).to_have_count(0)
        expect(page.locator("#agentLine")).to_contain_text("/first-pass.txt")
        shot(page, "01-import", "#importLean")
        page.click("#importLean")
        authors = page.locator("#paperForm input[name=authors]")
        if davis:
            expect(page.locator("#paperForm input[name=version]")).to_have_value(rev)
            expect(authors).to_have_value("")
            authors.fill("Cinna Davis")
            page.fill("#paperForm input[name=title]", "Hornak graph refinement")
        else:
            expect(authors).to_have_value("@preternatural-tocsin")
        shot(page, "02-metadata", "#paperForm input[name=authors]")
        page.wait_for_selector("#permission", state="attached")
        page.evaluate("window.normalOpen=window.open;window.open=()=>null")
        page.click("#previewTop")
        expect(page.locator("#paperMessage")).to_contain_text("Preview blocked")
        page.evaluate("()=>{window.open=window.normalOpen}")
        with page.expect_popup(timeout=15000) as opened:
            page.locator("#previewTop").click()
        preview = opened.value
        preview.wait_for_load_state()
        if davis:
            expect(preview.locator(".briefHeader h1")).to_have_text("Hornak graph refinement")
            expect(preview.locator(".paperByline")).to_contain_text("Cinna Davis")
            expect(preview.locator(".verifyProof")).to_have_count(0)
            shot(preview, "03-davis")
        else:
            preview.locator(".verifyProof").wait_for()
            shot(preview, "03-question")
            preview.set_viewport_size(dict(width=320, height=840))
            shot(preview, "03b-mobile", ".verifyProof")
            preview.set_viewport_size(dict(width=viewport, height=860))
            preview.click(".verifyProof")
            assert url in preview.evaluate("navigator.clipboard.readText()")
            shot(preview, "04-source", ".leanSource")
        preview.get_by_text("Return to submission form", exact=True).click()
        page.check("#permission")
        original_title = page.input_value("#paperForm input[name=title]")
        assert ("Hornak graph refinement" if davis else "Erdős #74") in original_title
        page.fill("#paperForm input[name=title]", "Test edit")
        assert not page.is_checked("#permission")
        page.fill("#paperForm input[name=title]", original_title)
        page.check("#permission")
        shot(page, "05-consent", "#sendPaper")
        page.click("#sendPaper")
        page.wait_for_url("**/research/#*")
        page.get_by_text("Copy review link", exact=True).click()
        assert page.evaluate("navigator.clipboard.readText()") == page.url
        shot(page, "06-unlisted", ".paperTools")
        reader = page.url.split("#")[1]
        old = ok("Guest", "readPaper", token=reader)
        body = old["body"]
        assert body["sourceText"] == src and old["steps"] == []
        common = dict(
            model="Synthetic fixture", effort="low", limits="Browser simulation only."
        )
        q = dict(
            location="Lines 126–134",
            question="Does the indicator sum agree with the list count?",
            assumptions="The inputs are a list of natural numbers and a natural number.",
            importance="This tests the treatment of repeated elements.",
            argument="\n".join(src.splitlines()[125:134]),
        ) if davis else dict(
            location="Lines 1320–1324",
            question="Does the square-root obstruction refute the original universal claim?",
            assumptions="The deletion count is a natural number.",
            importance="This connects the two statements.",
            argument=next(
                s for s in src.splitlines() if s.startswith("theorem OMA.disproof")
            ),
        )
        proposal = dict(**common, questions=[q])
        decision = dict(
            id="M1",
            action="accept",
            reason="The original question quantifies over all divergent bounds.",
            requires=[],
            mergeInto="",
        )
        selection = dict(
            **common,
            decisions=[
                decision,
                dict(decision, id="A1", action="merge", mergeInto="M1"),
            ],
        )
        for name, role, result in [
            ("Mapper", "mapper", proposal),
            ("Auditor", "auditor", proposal),
            ("Steward", "steward", selection),
        ]:
            ok(name, "simulateJob", role=role, result=result)
        page.reload()
        expect(page.locator("#proof-step-1 h2")).to_have_text(q["question"])
        shot(page, "07-mapped", "#proof-step-1 h2")
        private = ok("Author", "myPapers")["papers"][0]
        page.goto(site + "/account/")
        expect(page.locator("#myPapers")).to_contain_text("stays unlisted")
        assert (
            not page.locator("#myPapers")
            .get_by_text("Publish review", exact=True)
            .count()
        )
        expect(page.locator("#publicLink a")).to_have_count(1)
        shot(page, "07b-private", "#myPapers")
        assert call("Author", "publishPaper", id=private["id"], consent=True)[0] == 409
        assert ok("Guest", "publicPapers")["papers"] == []
        result = dict(
            model="Synthetic fixture",
            exposure="fresh",
            outcome="uncertain",
            reasoning="This demonstration exercises the review workflow only.",
            method="Test fixture",
            limits="No scientific verdict.",
        )
        firstPass = dict(
            mapper=proposal,
            auditor=proposal,
            steward=selection,
            challenge0=result,
            rederive0=result,
        )
        token = ok("Guest", "stagePaper", body=body, consent=True, firstPass=firstPass)[
            "url"
        ].split("#")[1]
        publisher = session("Publisher")
        publisher.goto(site + "/submit/#" + token)
        publisher.check("#permission")
        publisher.click("#sendPaper")
        publisher.wait_for_url("**/research/#*")
        publisher.goto(site + "/account/")
        publish = publisher.get_by_text("Publish review", exact=True)
        publish.wait_for()
        shot(publisher, "08-publish", "#myPapers")
        publisher.once("dialog", lambda dialog: dialog.dismiss())
        publish.click()
        assert not ok("Guest", "publicPapers")["papers"]
        publisher.once("dialog", lambda dialog: dialog.accept())
        publish.click()
        publisher.wait_for_url("**/research/p/*/")
        public = publisher.url
        pid = public.split("/")[-2]
        assert ok("Guest", "publicPapers")["papers"][0]["publicId"] == pid
        ok("Challenger", "simulateJob", publicId=pid, role="challenge", result=result)
        ok("Deriver", "simulateJob", publicId=pid, role="rederive", result=result)
        reporter = session("Reporter")
        reporter.goto(public)
        reporter.click(".issuePanel summary")
        reporter.fill(".issuePanel input[type=url]", url)
        reporter.fill(
            ".issuePanel textarea",
            "Simulation only. Check whether a test record has been included in public discovery.",
        )
        reporter.select_option(".issuePanel select", label="Other submission issue")
        reporter.check(".issuePanel input[type=checkbox]")
        shot(reporter, "09-flag", ".issuePanel form")
        reporter.get_by_text("Flag submission", exact=True).click()
        reporter.get_by_text("Copy issue review prompt", exact=True).wait_for()
        first = session("First", 320)
        first.goto(public)
        first.get_by_text("Copy issue review prompt", exact=True).click()
        prompt = first.evaluate("navigator.clipboard.readText()")
        assert "Simulation only" in prompt and reader not in prompt
        report = json.loads(prompt.split("\n\n")[-1])
        report.update(
            agent="Synthetic reviewer",
            verdict="confirm",
            reason="Simulation A. The example contains a synthetic account and should be delisted.",
            evidence=url,
        )
        shot(first, "09b-mobile", ".issuePanel textarea")
        first.fill(".issuePanel textarea", "invalid")
        first.check(".issuePanel input[type=checkbox]")
        first.get_by_text("Submit independent review", exact=True).click()
        expect(first.locator(".issuePanel")).to_contain_text("JSON")
        for who in ["Publisher", "Reporter", "Challenger"]:
            vote(who, report, "Independent reviews require")
        vote("First", report, "1 of 3", 320)
        vote(
            "Peer",
            dict(report, reason=report["reason"] + " Second operator"),
            "Independent reviews require",
        )
        vote("Second", dict(report, fingerprint="bad"), "does not match")
        second = vote(
            "Second",
            dict(
                report,
                reason="Simulation B. Both results are examples and are outside the public catalog.",
            ),
            "2 of 3",
        )
        shot(second, "10-reviews", ".issuePanel")
        assert ok("Guest", "publicPapers")["papers"]
        third = vote(
            "Third",
            dict(
                report,
                reason="Simulation C. The submission explicitly states that it is a demonstration.",
            ),
            "Removed from listings",
        )
        shot(third, "11-delisted", ".issuePanel")
        assert not ok("Guest", "publicPapers")["papers"]
        assert ok("Guest", "readPaper", publicId=pid)["body"] == body
        publisher.goto(site + "/account/")
        expect(publisher.locator("#myPapers")).to_contain_text("Removed from listings")
        assert not errors, errors
        browser.close()
        print("PASS", round(time.monotonic() - start, 2))
finally:
    http.shutdown()
    proc.stdin.close()
    proc.wait(timeout=10)
    sp.run(["dropdb", db], check=True)

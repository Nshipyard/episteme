"""Exercise one live embed against a disposable database and two loopback servers."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, socket, subprocess, tempfile, uuid


def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return str(sock.getsockname()[1])


database = "badge_" + uuid.uuid4().hex
api, publisher = port(), port()
env = {**os.environ, "PORT": api, "EPI_PORT": api, "DEMO_PORT": publisher,
       "DATABASE_URL": f"postgresql:///{database}?host=/tmp"}
pair = json.loads(Path("data/records-v2.json").read_text())[0]
entry = json.loads(Path("dist/badges/v1.json").read_text())["entries"][0]
processes = []
subprocess.run(["createdb", "-h", "/tmp", database], check=True)
try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        source = Path(tmp) / "fixture.json"

        def save(operation):
            source.write_text(json.dumps([pair]))
            subprocess.run(["node", "scripts/records.js", operation, str(source)],
                           env=env, check=True, stdout=subprocess.DEVNULL)

        save("import")
        for script in ["server/index.js", "scripts/badge-preview/server.js"]:
            processes.append(subprocess.Popen(["node", script], env=env))
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.clock.install()
        url = f"http://127.0.0.1:{api}/api/badge?key=" + entry["id"]
        with page.expect_response(url) as initial:
            page.goto(f"http://127.0.0.1:{publisher}/")
        assert "Review open" in initial.value.text()
        anchor = page.locator("#embed a").get_attribute("href")
        proof = pair["proof"]

        def transition(label):
            proof["revision"] = proof.get("revision", 1) + 1
            save("revise")
            with page.expect_response(lambda r: r.url.startswith(url + "&t="), timeout=5000) as updated:
                page.clock.fast_forward(61000)
            assert label in updated.value.text()
            assert "no-store" in updated.value.headers["cache-control"]
            assert page.locator("#embed a").get_attribute("href") == anchor
            assert page.locator("#embed img").evaluate("img => img.naturalWidth > 0")
            print("Same mounted image received", label)

        for record in [proof, pair["problem"]]:
            for f in record["fields"].values():
                f.update(status="verified", checker="Fixture", group="External",
                         date="2025-01-01", value=f["value"] or "fixture")
        pair["problem"]["revision"] = 2
        fields = proof["fields"]
        for key, value in (("C6", "passed"), ("C7", "audited"), ("C8", "matched")):
            fields[key].update(value=value, digest=entry["proofHash"],
                               source="https://example.org/evidence")
        fields["D4"]["disputed"] = False
        fields["E1"]["value"] = "none found"
        fields["E3"] = {**fields["E1"], "value": [{"source": "index", "query": "fixture"}]}
        proof["publicBadge"] = dict(scope=entry["id"], approved=True, evidence="https://example.org/report")
        transition("Statement reviewed")
        fields["D4"]["disputed"] = True
        transition("Disputed")
        proof["publicBadge"]["revision"] = "https://example.org/revision"
        transition("Disputed · revised")
        fields["D4"]["disputed"] = False
        transition("New revision available")
        browser.close()
finally:
    for process in processes:
        process.terminate()
        process.wait()
    subprocess.run(["dropdb", "-h", "/tmp", database], check=True)

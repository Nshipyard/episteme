"""Smoke-test every built page and its internal paths on the local preview."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin
import os
from playwright.sync_api import sync_playwright

base = os.getenv("SITE", "http://127.0.0.1:8765")
assert urlsplit(base).hostname in ("localhost", "127.0.0.1")


class Links(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get("href")
        if tag == "a" and href:
            self.links.append(href)


pages = {"/" + str(path.relative_to("dist"))[:-10]: Links(path)
         for path in sorted(Path("dist").rglob("index.html"))}
errors = []
for route, page in pages.items():
    for href in page.links:
        url = urlsplit(urljoin(base + route, href))
        if url.netloc == urlsplit(base).netloc and not Path("dist" + url.path).exists():
            errors.append((route, "Missing destination", href))

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    for width in (1280, 320):
        tab = browser.new_page(viewport={"width":width, "height":900},
                               color_scheme="dark" if width == 320 else "light")
        tab.set_default_timeout(8000)
        tab.on("pageerror", lambda e: errors.append((tab.url, width, str(e))))
        # Exercise the offline image fallback and prevent external navigation.
        tab.route("https://**", lambda route: route.abort())
        for route in pages:
            if route == "/contributors/":
                route += "?id=ee76d7a9-1767-4118-b3c0-8d287e3c11c2"
            response = tab.goto(base + route)
            if not response.ok:
                errors.append((route, response.status))
            # Let legacy redirects and the session guard finish.
            tab.wait_for_timeout(160)
            tab.wait_for_load_state("load")
            tab.evaluate("document.fonts.ready")
            tab.evaluate("new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            if tab.evaluate("document.documentElement.scrollWidth > innerWidth"):
                errors.append((route, width, "overflow"))
            if "Episteme project agent" in tab.locator("body").inner_text():
                errors.append((route, width, "executor used for attribution"))
        tab.close()
        print(width, len(pages), "pages checked", flush=True)
    browser.close()
assert not errors, errors

"""Run against the opt-in local simulator. Optionally save a browser recording."""
from playwright.sync_api import sync_playwright, expect
import os

origin = "http://127.0.0.1:8733"
publisher = "http://127.0.0.1:8732"
record = os.getenv("BADGE_VIDEO_DIR")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for width in (320, 1280):
        size = {"width":width, "height":800}
        capture = record and width == 1280
        context = browser.new_context(viewport=size, **(
            dict(record_video_dir=record,record_video_size=size) if capture else {}))
        page = context.new_page()
        page.set_default_timeout(4000)
        navigation = []
        errors = []
        page.on("framenavigated", lambda f: navigation.append(f.url))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin+"/live/")
        status = page.locator(".receipt")
        expect(status).not_to_have_attribute("data-state", "offline")
        frame = page.frame(url=publisher+"/live/")
        assert page.request.post(origin+"/live/review").status == 403
        image = frame.locator("#embed img")
        original = image.element_handle()
        before = navigation.copy()
        for tab in [page,frame]:
            assert tab.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if capture:
            page.wait_for_timeout(1100)
        for action, state in [
            ("review","reviewed"),("dispute","disputed"),("revise","disputedNewer"),
            ("resolve","newer"),("reset","open")
        ]:
            trigger = page.locator(f'[data-action="{action}"]')
            trigger.focus()
            if capture:
                page.wait_for_timeout(500)
            with page.expect_response(lambda r: "/live/badge.svg?" in r.url) as response:
                trigger.click()
            expect(status).to_have_attribute("data-state",state)
            assert status.locator("b").inner_text() in response.value.text()
            assert "DEMO" in response.value.text()
            assert image.evaluate("(img,old) => img === old && img.naturalWidth > 0", original)
            assert navigation == before
            if capture:
                page.wait_for_timeout(1500)
        assert errors==[],errors
        print("Same page, same image, all five transitions passed",width)
        video = page.video
        context.close()
        if capture:
            print(video.path())

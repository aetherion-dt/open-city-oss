"""Check mobile screening tours, evidence and camera restoration."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v160")
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if os.uname().sysname == "Darwin" else [],
    )
    page = browser.new_page(
        viewport=dict(width=390, height=844), reduced_motion="reduce"
    )
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:140]))

    def snap(name):
        page.screenshot(path=out / (name + ".jpg"), quality=90)
        assert not errors, errors

    def frame():
        return page.locator("#cvMap").evaluate("el=>el.toDataURL()")

    for city in ("sel", "tyo", "nyc", "sin"):
        lang = "en" if city == "nyc" else "ko"
        page.emulate_media(reduced_motion="reduce")
        page.goto(base + "?lang=" + lang + "#lab/7/12/" + city + "/citizen")
        page.wait_for_selector("#screenPlay")
        page.evaluate("document.fonts.ready")
        rows = page.locator(".brDiagnosis [data-cell]")
        evidence = page.locator(".screenEvidence")
        status = page.locator(".screeningTour [role=status]")
        expect(page.locator("#screenReduce")).to_be_checked()
        baseline = frame()
        page.click("#screenPlay")
        expect(page.locator("#cvPlus")).to_be_disabled()
        page.click("#screenPlay")
        stopped = frame()
        assert stopped != baseline
        page.wait_for_timeout(300)
        assert stopped == frame()
        page.click("#screenBack")
        assert baseline == frame()
        page.emulate_media(reduced_motion="no-preference")
        expect(page.locator("#screenReduce")).not_to_be_checked()
        page.click("#screenPlay")
        page.wait_for_timeout(340)
        page.keyboard.press("Escape")
        frozen = frame()
        assert frozen != baseline
        page.wait_for_timeout(350)
        assert frozen == frame()
        page.click("#screenBack")
        assert baseline == frame()
        page.click("#screenPlay")
        for i in range(3):
            row = rows.nth(i)
            expect(row).to_have_attribute("aria-pressed", "true", timeout=8000)
            expect(evidence).to_contain_text("#" + row.get_attribute("data-cell"))
            page.wait_for_timeout(1350)
            snap(city + str(i))
        expect(status).to_contain_text("Done" if lang == "en" else "완료")
        page.click("#screenBack")
        assert baseline == frame()
        print(city, "passed", flush=True)
    browser.close()

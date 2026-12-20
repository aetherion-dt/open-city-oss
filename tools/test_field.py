"""Check district guides and matched street views in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v133")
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
        viewport=dict(width=1440, height=900), reduced_motion="reduce"
    )
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:140]))

    def snap(name):
        page.screenshot(path=out / (name + ".jpg"), quality=90)
        assert not errors, errors

    page.on(
        "console", lambda m: errors.append(m.text[:1200]) if m.type == "error" else None
    )
    page.goto(base + "?lang=ko")
    page.wait_for_selector("#fieldLinks")
    snap("home")
    page.set_viewport_size(dict(width=390, height=844))
    snap("home-mobile")
    page.click("#fieldLinks a:first-child")
    page.wait_for_timeout(1600)
    snap("start")
    for city in ["sel", "tyo", "sin", "nyc"]:
        if city != "sel":
            page.goto(
                base
                + "?lang=en&district="
                + city
                + "#lab/7/12/"
                + city
                + "/cinema/studio/guide/bus"
            )
        expect(page.locator("#fgTopic")).to_be_visible(timeout=40000)
        for topic in ["heat", "flood", "bus", "crowd"]:
            page.select_option("#fgTopic", topic)
            print(
                city,
                topic,
                page.inner_text("#fgValue"),
                page.inner_text("#fgExtra"),
                flush=True,
            )
            if city == "sel":
                page.set_viewport_size(dict(width=1440, height=900))
                page.wait_for_timeout(300)
                snap(topic + "-map")
                page.click("#fgNext")
                snap(topic + "-before")
                page.click("#fgAfter")
                snap(topic + "-after")
                page.set_viewport_size(dict(width=390, height=844))
                page.wait_for_timeout(300)
                snap(topic + "-mobile")
                page.click("#fgNext")
                snap(topic + "-result")
                page.click("#fgBefore")
                expect(page.locator("#fgBefore")).to_have_attribute(
                    "aria-pressed", "true"
                )
                page.click("#fgAfter")
                expect(page.locator("#fgAfter")).to_have_attribute(
                    "aria-pressed", "true"
                )
                page.set_viewport_size(dict(width=1440, height=900))
            page.select_option("#fgOption", index=1)
            assert not errors, errors
        page.click("#fgExit")
        expect(page.locator("#wbGuide")).to_be_visible()
    browser.close()

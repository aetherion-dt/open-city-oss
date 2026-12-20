"""Check guided steps, automatic playback and exports in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v158")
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
    page.wait_for_selector("#tourStart")
    snap("home")
    page.click("#fieldLinks a:first-child")
    expect(page.locator("#fgNext")).to_have_attribute("data-guide", "")
    for name in ("street", "canopy", "result"):
        page.click("#fgNext")
        page.wait_for_timeout(250)
        snap(name)
    if os.getenv("MOVIE"):
        with page.expect_download(timeout=180000) as dl:
            page.click("#fgFilm")
        dl.value.save_as(out / dl.value.suggested_filename)
    page.click("#fgPath button:first-child")
    page.click("#fgPath button:last-child")
    page.click("#fgMore")
    expect(page.locator("#fgTopic")).to_have_value("flood")
    page.goto(base + "?lang=en")
    page.set_viewport_size(dict(width=390, height=844))
    page.select_option("#homeDistrict", "nyc")
    page.click("#tourModes button:last-of-type")
    page.wait_for_timeout(450)
    snap("auto")
    page.click("#fieldLinks a:last-child")
    expect(page.locator("#fgPlay")).to_contain_text("Pause")
    assert "/nyc/" in page.url and page.url.endswith("/auto")
    page.click("#fgPlay")
    expect(page.locator("#fgNext")).to_have_attribute("data-guide", "")
    page.click("#fgPlay")
    expect(page.locator("#fgMore")).to_be_visible(timeout=60000)
    snap("finished")
    page.goto(base + "?lang=ko")
    page.click("#expertMode")
    page.wait_for_selector("#wb")
    snap("expert")
    browser.close()

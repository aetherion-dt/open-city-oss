"""Check resident walks, street comparisons and the transition to recommendations in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v128")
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
    press(page, "#guideEntry")
    expect(page.locator("#resStep")).to_contain_text("1 / 5", timeout=40000)
    snap("map-mobile")
    page.set_viewport_size(dict(width=1440, height=900))
    page.click("#resNext")
    snap("route")
    page.click("#resNext")
    expect(page.locator("#wbPins")).to_be_hidden()
    snap("before")
    page.click("#resNext")
    expect(page.locator("#resStats")).to_contain_text("→")
    print(page.inner_text("#resStats"), flush=True)
    snap("after")
    page.click("#resBefore")
    expect(page.locator("#resBefore")).to_have_attribute("aria-pressed", "true")
    page.click("#resAfter")
    page.set_viewport_size(dict(width=390, height=844))
    page.wait_for_timeout(450)
    snap("mobile")
    page.click("#resNext")
    snap("result-mobile")
    page.click("#resBack")
    expect(page.locator("#resStep")).to_contain_text("4 / 5")
    for who in ["0", "1", "2", "3"]:
        page.select_option("#resWho", who)
        print(page.inner_text("#resStats"), flush=True)
    # Another trip keeps the step, so the results can be compared.
    page.select_option("#resTrip", "2")
    expect(page.locator("#resStep")).to_contain_text("4 / 5")
    for _ in range(2):
        page.click("#resNext")
    expect(page.locator("#pfGoals")).to_be_visible()
    snap("plans-mobile")
    page.set_viewport_size(dict(width=1440, height=900))
    for city in ["tyo", "nyc", "sin"]:
        page.goto(
            base
            + "?lang=en&district="
            + city
            + "#lab/7/12/"
            + city
            + "/cinema/studio/guide"
        )
        expect(page.locator("#resStep")).to_contain_text("1 / 5", timeout=40000)
        print(
            city,
            page.locator("#resTrip option:enabled").all_text_contents(),
            flush=True,
        )
        if city == "tyo":
            page.select_option("#resTrip", "3")
            page.click("#resNext")
            page.click("#resNext")
            page.click("#resAfter")
            snap("street-en")
        # The way home loads the first screen again.
        with page.expect_event("load"):
            page.click("#wbHome")
        expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
        expect(page.locator("#boot")).to_be_hidden(timeout=40000)
        assert not errors, errors
    browser.close()

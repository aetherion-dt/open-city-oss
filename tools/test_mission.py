"""Test city missions and lighting in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v138")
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
    page.set_viewport_size(dict(width=1440, height=900))
    press(page, "#missionEntry")
    for city in ["sel", "tyo", "nyc", "sin"]:
        if city != "sel":
            page.select_option("#msCity", city)
            page.wait_for_url("**/" + city + "/cinema/studio/guide/mission")
        expect(page.locator("#msScore")).to_contain_text("0 / 2", timeout=35000)
        page.wait_for_timeout(500)
        snap(city)
        page.select_option("#msLight", "night")
        snap(city + "-night")
        page.click("#msRoad")
        snap(city + "-cross")
        page.click("#msRoad")
        page.select_option("#msLight", "wet")
        snap(city + "-wet")
        page.click("#msShade")
        page.click("#msSpread")
        expect(page.locator("#msScore")).to_contain_text("2 / 2")
        print(city, page.inner_text("#msSun"), page.inner_text("#msRate"), flush=True)
        page.click("#msBase")
        page.click("#msPlan")
        page.set_viewport_size(dict(width=390, height=844))
        page.wait_for_timeout(350)
        snap(city + "-mobile")
        page.set_viewport_size(dict(width=1440, height=900))
        if city == "sin":
            page.click("#msFinish")
            expect(page.locator("#pfGoals")).to_be_visible()
    browser.close()

"""Exercise flood scenarios, access, interventions and mobile layouts."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v58")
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
    import json

    def snap(name):
        page.screenshot(path=out / (name + ".jpg"), quality=90)
        assert not errors, errors

    def report():
        with page.expect_download() as d:
            page.click("#flSave")
        return json.loads(d.value.path().read_text())["floodStudy"]

    page.goto(base + "?lang=ko")
    page.wait_for_selector("#fieldLinks")
    snap("home")
    press(page, ".civicLinks a:last-child")
    page.click("[data-task=rain]")
    page.wait_for_selector("#flResult")
    snap("rain")
    page.select_option("#flRate", "0")
    assert report()["beforeM"] == 0
    page.select_option("#flRate", "60")
    page.click("#flNext")
    page.click("[data-tool=zoom]")
    snap("access")
    print(page.inner_text("#flResult"), flush=True)
    page.click("#flNext")
    page.click("#cvMap", position={"x": 510, "y": 380})
    page.click("[data-tool=tank]")
    page.click("#cvMap", position={"x": 570, "y": 420})
    r = report()
    print(r["sites"], r["beforeM"], r["afterM"], flush=True)
    assert len(r["sites"]) == 2 and r["afterM"] <= r["beforeM"]
    page.click("[data-tool=suggest]")
    assert len(report()["sites"]) == 3
    snap("proposal")
    page.click("[data-tool=undo]")
    assert len(report()["sites"]) == 2
    page.click("[data-tool=compare]")
    assert report()["view"] == "before"
    page.click("#flNext")
    page.click("#civic .themeSwitch")
    snap("relief")
    page.click("#civic .themeSwitch")
    page.click("#cvSun")
    expect(page.locator("#htResult")).to_contain_text("최단")
    page.click("#cvRain")
    page.click("#cvExplore")
    expect(page.locator("#cvFocus")).to_be_visible()
    page.set_viewport_size(dict(width=390, height=844))
    page.goto(base + "?lang=ko")
    page.wait_for_selector("#fieldLinks")
    snap("home-mobile")
    for city in ["sel", "tyo", "nyc", "sin"]:
        page.goto(
            base
            + ("?lang=ko" if city == "sel" else "?lang=en")
            + "#lab/7/12/"
            + city
            + "/flood"
        )
        expect(page.locator("#cvCity")).to_have_value(city)
        page.wait_for_selector("#flResult")
        snap(city + "-mobile")
        page.click("[data-step='2']")
        print(city, page.inner_text("#flResult"), flush=True)
        snap(city + "-route")
    browser.close()

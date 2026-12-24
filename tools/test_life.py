"""Test a resident itinerary in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v143")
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
    press(page, "#lifeEntry")
    page.wait_for_timeout(2100)
    snap("first")
    # The first scene plays once and then waits, with its task still on screen.
    task = page.inner_text("#lfTitle")
    expect(page.locator("#lfPlay")).to_contain_text("재생", timeout=20000)
    expect(page.locator("#lfStep")).to_have_text("1 / 4")
    assert page.inner_text("#lfTitle") == task
    # Another resident keeps the scene, so the two can be compared.
    page.click("#lfNext")
    page.select_option("#lfPerson", "1")
    expect(page.locator("#lfAfter")).to_have_attribute("aria-pressed", "true")
    page.select_option("#lfPerson", "0")
    for city in ["sel", "tyo", "nyc", "sin"]:
        if city != "sel":
            page.goto(
                base
                + "?lang=en&city="
                + city
                + "#lab/7/12/"
                + city
                + "/cinema/studio/guide/day"
            )
        expect(page.locator("#lfPerson")).to_be_visible(timeout=32000)
        for i in range(3):
            page.select_option("#lfPerson", str(i))
            page.click("#lfSteps button:nth-child(4)")
            print(city, i, page.inner_text("#lfMetric"), flush=True)
            assert not errors, errors
        page.select_option("#lfPerson", "0")
        for j in range(3):
            page.click("#lfSteps button:nth-child(" + str(j + 1) + ")")
            page.locator("#lfSeek").fill("2.5")
            page.click("#lfBefore")
            if city == "sel":
                page.set_viewport_size(dict(width=1440, height=900))
                page.wait_for_timeout(240)
                snap("before" + str(j))
            page.click("#lfAfter")
            expect(page.locator("#lfSeek")).to_have_value("2.5")
            snap(city + str(j))
            page.click("#lfView")
            page.click("#lfView")
            assert not errors, errors
        page.click("#lfNext")
        snap(city + "-summary")
        page.click("#lfNext")
        expect(page.locator("#msScore")).to_contain_text("0 / 2")
    browser.close()

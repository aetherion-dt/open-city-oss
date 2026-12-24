"""Test street editing and exports in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v148")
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
    press(page, "#designEntry")
    page.wait_for_timeout(1800)
    snap("start")

    def tool(n):
        page.click("#dsTools button:nth-child(" + str(n) + ")")

    def bay(n):
        page.click("#streetPins button:nth-child(" + str(n) + ")")

    tool(5)
    bay(2)
    tool(1)
    bay(2)
    tool(3)
    bay(3)
    tool(4)
    bay(1)
    expect(page.locator("#dsCost")).to_contain_text("38 / 40")
    tool(2)
    bay(4)
    expect(page.locator("#dsHint")).to_contain_text("예산")
    page.click("#dsMove")
    bay(1)
    bay(4)
    expect(page.locator("#dsResults")).to_contain_text("27.5")
    page.click("#dsUndo")
    page.select_option("#dsPerson", "2")
    expect(page.locator("#dsWarning")).to_contain_text("통행 폭")
    snap("warning")
    page.select_option("#dsPerson", "0")
    snap("plan")
    page.set_viewport_size(dict(width=390, height=844))
    page.wait_for_timeout(300)
    snap("mobile")
    tool(2)
    bay(2)
    expect(page.locator("#dsHint")).to_contain_text("예산")
    page.set_viewport_size(dict(width=1440, height=900))
    page.click("#dsNext")
    for i in range(3):
        page.click("#dsStages button:nth-child(" + str(i + 1) + ")")
        page.click("#dsBefore")
        snap("before" + str(i))
        page.click("#dsAfter")
        snap("after" + str(i))
    page.click("#dsCompare")
    snap("compare")
    with page.expect_download() as dl:
        page.click("#dsReport")
    dl.value.save_as(out / "report.html")
    if os.getenv("MOVIE"):
        with page.expect_download(timeout=180000) as dl:
            page.click("#dsFilm")
        dl.value.save_as(out / dl.value.suggested_filename)
    assert not errors, errors
    for city in ["tyo", "nyc", "sin"]:
        page.goto(
            base
            + "?lang=en&city="
            + city
            + "#lab/7/12/"
            + city
            + "/cinema/studio/guide/build"
        )
        page.wait_for_selector("#dsTools")
        tool(2)
        bay(1)
        tool(1)
        bay(3)
        expect(page.locator("#dsCost")).to_contain_text("25 / 40")
        snap(city)
        page.select_option("#dsPerson", "2")
        page.click("#dsNext")
        page.click("#dsStages button:nth-child(2)")
        snap(city + "-walk")
        assert not errors, errors
    browser.close()

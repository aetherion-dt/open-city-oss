"""Exercise the offline hill preset and an optional live elevation request."""

from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if sys.platform == "darwin" else [],
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 844}, reduced_motion="reduce", locale="ko-KR"
    )
    page.set_default_timeout(48000)
    errors = []
    tiles = []
    page.on("pageerror", lambda err: errors.append(str(err)[:200]))
    page.on(
        "request",
        lambda r: tiles.append(r.url) if "elevation-tiles-prod/" in r.url else None,
    )
    page.on(
        "console",
        lambda msg: (
            errors.append(msg.text[:200])
            if "shader" in msg.text.lower() and msg.type == "error"
            else None
        ),
    )
    page.goto(base + "#atlas")
    page.click('[data-city="sf"]')
    page.wait_for_selector("#takeTime")
    assert "지형 비행" in page.inner_text("#takeTitle")
    assert "USGS" in page.inner_text(".takeCredit")
    page.locator("#takeTime").fill("7")
    page.wait_for_timeout(550)
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    page.click("#takeExit")
    page.wait_for_selector("#hillFlight")
    assert not tiles and "/sf/relief" not in page.url
    page.click("#hillFlight")
    page.wait_for_selector("#takeTime")
    page.keyboard.press("Escape")
    page.wait_for_selector("#hillFlight")
    page.click("#floorStudy")
    page.wait_for_selector("#floorChart .selected")
    assert not tiles and not errors, errors
    print("PASS offline terrain, flat study and mobile return", flush=True)
    if "--online" in sys.argv:
        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(base + "#atlas")
        page.click("#mapLoad")
        for key, val in [("latitude", "37.7928"), ("longitude", "-122.413")]:
            page.fill("#" + key, val)
            page.locator("#" + key).blur()
        page.select_option("#widthM", "1200")
        page.click("#generate")
        page.wait_for_url("**/*#lab/7/*/custom")
        page.wait_for_selector("#floor")
        grid = page.evaluate(
            "JSON.parse(sessionStorage.getItem('open-city.area')).terrain"
        )
        print(
            "Terrain",
            grid.get("range"),
            grid.get("sources"),
            grid.get("reason"),
            len(tiles),
            flush=True,
        )
        assert 1 <= len(tiles) <= 9 and 65 < grid["range"] < 120
        page.click("#hillFlight")
        page.wait_for_selector("#takeTime")
        assert "지형 비행" in page.inner_text("#takeTitle")
        assert not errors, errors
        print("PASS live terrain take")
    browser.close()

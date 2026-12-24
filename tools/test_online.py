"""Opt-in integration check using live map data and an isolated browser."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import os

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
out = Path(".cache/ui14-live")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM_SHELL")
        or str(
            next(
                (Path.home() / "Library/Caches/ms-playwright").glob(
                    "chromium_headless_shell-*/*/chrome-headless-shell"
                )
            )
        ),
        args=["--use-angle=metal"],
    )
    page = b.new_page(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
        locale="ko-KR",
    )
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None
    )

    def snap(name):
        page.wait_for_timeout(650)
        page.screenshot(path=out / (name + ".jpg"), quality=92)
        print(name, page.url, errors[:2], flush=True)

    page.set_default_timeout(47000)
    for key, idx, width in [
        ("london", 2, 800),
        ("busan", 1, 800),
        ("paris", 3, 1200),
        ("gangnam", 0, 400),
    ]:
        page.goto(base + "#atlas")
        page.click("#mapLoad")
        page.select_option("#jump", str(idx))
        page.select_option("#widthM", str(width))
        if key == "london":
            snap("map")
        page.click("#generate")
        page.wait_for_url("**/*#lab/7/*/custom")
        page.wait_for_selector("#floor")
        snap(key)
        scene = page.evaluate(
            """() => {const s=JSON.parse(sessionStorage.getItem('open-city.area'));return [s.name,s.lat,s.lon,s.source,s.zone,s.map.b.length,s.map.w.length]}"""
        )
        print(scene, flush=True)
        assert scene[3] == "OpenFreeMap" and scene[5] > 1
        assert page.locator("#labCredit").inner_text().find("OpenMapTiles") >= 0
        assert not errors, errors
        if key == "london":
            page.click('[data-sky="2"]')
            snap("night")
            page.click("#orbit")
            page.wait_for_timeout(1000)
            assert page.inner_text("#orbit").endswith("정지")
            snap("flight")
            page.click("#orbit")
            page.click('[data-sky="0"]')
            snap("day")
            for i in (8, 9, 10, 11, 12, 18):
                page.click(f'[data-page="{i}"]')
                page.wait_for_selector(f'#labTabs button.active[data-page="{i}"]')
                assert "NaN" not in page.inner_text("#lab")
            assert not errors, errors
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "#atlas")
    page.click("#mapLoad")
    page.select_option("#jump", "4")
    page.select_option("#widthM", "400")
    page.locator("#world").click(position={"x": 209, "y": 119})
    page.wait_for_timeout(650)
    snap("mobile-picker")
    page.click("#generate")
    page.wait_for_url("**/*#lab/7/*/custom")
    page.wait_for_selector("#floor")
    snap("mobile-sydney")
    page.click("#districtFlight")
    page.wait_for_selector("#takeTime")
    page.locator("#takeTime").fill("9")
    snap("mobile-flight")
    page.click("#takeExport")
    page.select_option("#movieRatio", "tall")
    page.uncheck("#movieAudio")
    page.click("#makeMovie")
    page.wait_for_selector("#saveMovie", timeout=155000)
    with page.expect_download() as download:
        page.click("#saveMovie")
    result = out / download.value.suggested_filename
    download.value.save_as(result)
    assert result.stat().st_size > 100000
    print("PASS custom Sydney flight", result.name, flush=True)
    page.click("#closeMovie")
    page.click("#takeExit")
    page.click("#floorStudy")
    page.wait_for_selector("#floorChart .selected")
    snap("mobile-study")
    assert (
        page.evaluate("JSON.parse(sessionStorage.getItem('open-city.area')).zone")
        == "Australia/Sydney"
    )
    assert not errors, errors
    b.close()

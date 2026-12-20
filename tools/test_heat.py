"""Check civic route, coverage, time, access and report exports in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v53")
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
    page.goto(base + "?lang=ko#lab/7/12/sel/heat")
    page.wait_for_selector("#htResult", timeout=30000)
    for layer in ["walk", "daily", "gap", "ndvi", "lst"]:
        if layer != "walk":
            page.locator('[data-heat="' + layer + '"]').click()
        print(layer, page.inner_text("#htResult"), errors, flush=True)
        assert page.inner_text("#htResult")
        page.screenshot(path=out / ("heat-" + layer + ".jpg"), quality=89)
    page.click("#fcLoad")
    expect(page.locator("#fcLoad")).to_be_enabled(timeout=16000)
    print(page.inner_text("#fcData")[:110], flush=True)
    if page.locator(".fcStrip button").count():
        page.locator(".fcStrip button").first.click()
    page.fill("#cvDate", "2026-07-15")
    page.locator("#cvHour").evaluate(
        "(e)=>{e.value=14;e.dispatchEvent(new Event('input'))}"
    )
    page.click("#htBack")
    page.click("#cvPolicy")
    page.click("#cvSuggest")
    page.click("#cvSun")
    expect(page.locator("#htResult")).to_contain_text("최단")
    expect(page.locator("#htResult")).to_contain_text("설치 전")
    with page.expect_download() as d:
        page.click("#htSave")
    import json

    study = json.loads(d.value.path().read_text())["heatStudy"]
    assert study["routes"]["shade"]["sun"] <= study["routes"]["short"]["sun"] + 1e-6
    page.set_viewport_size(dict(width=390, height=844))
    for city in ["tyo", "nyc", "sin"]:
        page.goto(base + "?lang=en#lab/7/12/" + city + "/heat")
        expect(page.locator("#cvCity")).to_have_value(city)
        expect(page.locator("#htResult")).to_contain_text("Shortest")
        print(city, page.inner_text("#htResult"), flush=True)
        page.screenshot(path=out / (city + "-mobile.jpg"), quality=85)
        page.click("[data-heat=gap]")
        expect(page.locator("#htResult")).to_contain_text(
            "150 m" if city == "tyo" else "unrated"
        )
    assert not errors, errors
    browser.close()

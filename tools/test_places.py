"""Check local building search and restore a viewpoint from browser storage."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

out = Path(".cache/places")
out.mkdir(parents=True, exist_ok=True)
base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = p.chromium.launch(executable_path=exe, args=["--use-angle=metal"])
    context = browser.new_context(
        viewport=dict(width=1440, height=900), reduced_motion="reduce", locale="ko-KR"
    )
    errors = []

    def start():
        page = context.new_page()
        page.set_default_timeout(14000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base)
        return page

    def snap(name):
        page.wait_for_timeout(420)
        page.screenshot(path=out / (name + ".jpg"), quality=94)
        print(name, errors, flush=True)

    page = start()
    page.goto(base + "#places")
    query = page.locator("#placeQuery")
    results = page.locator("#placeResults button")
    for term in [
        "올림픽로 289",
        "262 5th Avenue",
        "Jamsil Lotte Castle Gold",
        "37.514, 127.101",
        "1417968061",
    ]:
        query.fill(term)
        expect(results.first).to_be_visible()
        print(term, results.first.inner_text(), flush=True)
    query.fill("롯데")
    snap("search")
    page.click('#placeResults [data-index="12"]')
    page.wait_for_selector("#floor")
    page.click("#findPlace")
    page.fill("#placeQuery", "잠실롯데캐슬골드")
    page.click("#placeResults button")
    page.locator("#floor").fill("22")
    page.click('[data-dir="3"]')
    page.click('[data-sky="2"]')
    page.click("#pinPlace")
    page.fill("#placeName", "잠실 22층")
    page.click("#savePlace button")
    expect(page.locator("#savedResults strong")).to_have_text("잠실 22층")
    snap("saved")
    page.close()
    page = start()
    page.set_viewport_size(dict(width=390, height=844))
    press(page, "#openPlaces")
    page.click("#savedTab")
    page.click("#savedResults strong")
    page.wait_for_selector("#viewLink")
    expect(page.locator("#floor")).to_have_value("22")
    expect(page.locator('[data-dir="3"]')).to_have_class("active")
    expect(page.locator('[data-sky="2"]')).to_have_class("active")
    snap("restored")
    page.click("#pinPlace")
    page.on("dialog", lambda d: d.accept())
    page.click("#savedResults div button:last-child")
    expect(page.locator("#savedResults strong")).to_have_count(0)
    assert not errors, errors
    browser.close()

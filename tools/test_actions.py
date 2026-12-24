"""Exercise the home tasks, film exit, model import and wall extraction in Chromium."""

import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/")
out = Path(".cache/v43")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as driver:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = driver.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if sys.platform == "darwin" else [],
    )
    from PIL import Image

    page = browser.new_page(
        viewport=dict(width=1440, height=900), reduced_motion="reduce"
    )
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:130]))

    def snap(name):
        page.wait_for_timeout(600)
        page.screenshot(path=out / (name + ".jpg"), quality=93)
        assert not errors, errors

    def home():
        page.goto(base + "/?lang=ko")
        page.wait_for_selector("#fieldLinks")

    home()
    snap("home")
    press(page, "#startTour")
    page.locator("#scrub").fill("20")
    page.wait_for_selector("#nextSteps a")
    snap("end")
    page.click("#nextSteps a[href*='18/12']")
    page.wait_for_selector("#floorReport")
    snap("study")
    page.click("#floorReport")
    page.wait_for_selector("#reportPreview")
    snap("report")
    home()
    press(page, "#openViews")
    page.click("#mvExtract:enabled")
    snap("extract")
    with page.expect_download() as job:
        page.click("#wallSheet a")
    page.click("#wallSheet button")
    job.value.save_as(out / "wall.png")
    im = Image.open(out / "wall.png")
    assert im.getchannel("A").getextrema() == (0, 255)
    print("crop", im.size, flush=True)
    page.click("#mvClose")
    page.goto(base + "/?lang=ko#atlas")
    page.click("#extract summary")
    page.locator("#osmFile").set_input_files("data/jamsil.city.json")
    page.wait_for_selector("#compareNew")
    expect(page.locator("#panel")).to_contain_text("CityJSON")
    snap("cityjson")
    page.click("#compareNew")
    page.wait_for_selector("#floorReport")
    page.set_viewport_size(dict(width=390, height=844))
    home()
    snap("mobile")
    press(page, "#previews a:first-child")
    page.wait_for_selector("#floorReport")
    snap("mobile-study")
    home()
    press(page, "#previews a:last-child")
    page.click("#takeExport")
    page.wait_for_selector("#movieRatio")
    snap("mobile-save")
    print("PASS home actions, report, import, wall, mobile export")

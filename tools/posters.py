"""Refresh the home gallery from the built, offline WebGL scenes."""

import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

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
        viewport={"width": 480, "height": 288}, reduced_motion="reduce"
    )
    page.add_init_script("localStorage.setItem('open-city.quality','2')")
    for key, route, second in [
        ("sin", "12/sin/photo", 8.7),
        ("sf", "22/sf/relief", 11),
        ("sel", "12/sel/flight", 15.8),
    ]:
        page.goto(Path("index.html").resolve().as_uri() + "#lab/7/" + route)
        page.wait_for_selector("#takeTime")
        page.locator("#takeTime").fill(str(second))
        page.add_style_tag(content="#photoDesk{visibility:hidden}")
        page.wait_for_timeout(850)
        page.screenshot(path="data/preview-" + key + ".jpg", quality=86)
    browser.close()

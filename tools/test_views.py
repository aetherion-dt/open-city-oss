"""Open the bundled viewpoints and test share links without touching the system clipboard."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
out = Path(".cache/viewpoints")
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
    errors = []
    for city, building, level, side, sky in [
        ("tyo", 12, 9, 3, "day"),
        ("sel", 12, 22, 3, "night"),
        ("sin", 10, 23, 6, "night"),
        ("dxb", 508, 22, 7, "night"),
        ("nyc", 9, 13, 6, "sunset"),
    ]:
        page = browser.new_page(
            viewport=dict(width=1440, height=900), reduced_motion="reduce"
        )
        page.set_default_timeout(18000)
        page.on("pageerror", lambda e: errors.append(str(e)[:350]))
        page.on(
            "console",
            lambda m: errors.append(m.text[:350]) if m.type == "error" else None,
        )
        page.add_init_script(
            """Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})"""
        )
        url = f"{base}#lab/7/{building}/{city}/{sky}/{level}/{side}"
        page.goto(url)
        page.wait_for_selector("#viewLink")
        assert int(page.input_value("#floor")) == level
        assert int(page.locator("[data-dir].active").get_attribute("data-dir")) == side
        assert int(page.locator("[data-sky].active").get_attribute("data-sky")) == [
            "day",
            "sunset",
            "night",
        ].index(sky)
        page.wait_for_timeout(620)
        page.screenshot(path=out / (city + ".jpg"), quality=96)
        page.click("#viewLink")
        page.wait_for_function("window.copied")
        assert page.evaluate("window.copied") == url
        if city == "tyo":
            page.click('[data-sky="2"]')
            page.click("#viewLink")
            page.wait_for_function('window.copied.includes("/night/")')
            assert page.evaluate("window.copied") == url.replace("/day/", "/night/")
            page.set_viewport_size(dict(width=390, height=844))
            page.select_option("#quality", "0")
            page.wait_for_timeout(550)
            page.screenshot(path=out / "mobile.jpg", quality=93)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors, errors
        print("PASS", city, level, sky, flush=True)
        page.close()
    browser.close()

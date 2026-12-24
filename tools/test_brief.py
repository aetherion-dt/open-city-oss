"""Check district dashboards, perspective changes and next actions."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v63")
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

    for width, lang in [(1440, "ko"), (390, "en")]:
        page.set_viewport_size(dict(width=width, height=900 if width == 1440 else 844))
        page.goto(base + "?lang=" + lang)
        page.wait_for_selector("#fieldLinks")
        snap("home" + lang)
        page.select_option("#homeDistrict", "sin")
        assert page.locator(".civicLinks a").evaluate_all(
            "links=>links.every(a=>a.hash.includes('/sin/'))"
        )
        page.select_option("#homeDistrict", "sel")
        press(page, ".civicLinks a:first-child")
        page.wait_for_selector("#cvBrief")
        for key in ["citizen", "planner", "response"]:
            page.click('[data-role="' + key + '"]')
            expect(page.locator('[data-view="' + key + '"]')).to_have_attribute(
                "aria-pressed", "true"
            )
            snap(key + lang)
            assert page.inner_text(".brFinding")
            print(key, lang, page.inner_text(".brHero"), flush=True)
            assert page.locator("#cvPanel").evaluate(
                "el=>el.scrollWidth<=el.clientWidth+1"
            )
        page.click('[data-task="access"]')
        expect(page.locator("[data-step='2']")).to_have_attribute(
            "aria-pressed", "true"
        )
        page.click("#cvOverview")
        page.click('[data-view="planner"]')
        page.click('[data-task="shade"]')
        expect(page.locator("#cvUndo")).to_be_enabled()
        # The placed site is in the address and comes back after a reload.
        placed = page.inner_text("#cvImpact")
        page.reload()
        expect(page.locator("#cvUndo")).to_be_enabled(timeout=40000)
        assert page.inner_text("#cvImpact") == placed
        page.click("#cvNext")
        expect(page.locator("#htResult")).to_be_visible()
        page.click("#cvOverview")
        expect(page.locator(".brChange")).to_be_visible()
        page.click("#civic .themeSwitch")
        snap("dashboard-light-" + lang)
        page.click("#civic .themeSwitch")
        page.click('[data-role="citizen"]')
        page.click('[data-task="transit"]')
        expect(page.locator("#cvMetric")).to_have_value("transit")
        page.click("#cvNext")
        expect(page.locator("#cvMetric")).to_have_value("public")
        page.click("#cvOverview")
        for district in ["tyo", "nyc", "sin"]:
            page.select_option("#cvCity", district)
            page.wait_for_url("**/" + district + "/citizen")
            expect(page.locator("#cvCity")).to_have_value(district)
            expect(page.locator("#cvBrief")).to_be_visible()
            print(district, page.inner_text(".brHero"), flush=True)
    assert not errors, errors
    browser.close()

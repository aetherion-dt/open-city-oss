"""Exercise the home in three languages, deep links and in-place controls."""

import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press, unfold

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/")
out = Path(".cache/language")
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
    for width, height in [(1440, 900), (390, 844)]:
        page = browser.new_page(
            viewport=dict(width=width, height=height),
            is_mobile=width < 500,
            has_touch=width < 500,
            reduced_motion="reduce",
        )
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.set_default_timeout(18000)

        def check(name):
            page.wait_for_timeout(420)
            page.screenshot(path=out / f"{name}-{width}.jpg", quality=93)
            assert not errors, errors
            assert page.locator("html").get_attribute("lang") == "en"
            leftovers = [
                line
                for line in page.inner_text("body").splitlines()
                if re.search("[가-힣]", line) and line.strip() != "한국어"
            ]
            assert not leftovers, (name, leftovers[:4])
            print(width, name, flush=True)

        page.goto(base + "/?lang=en")
        expect(page.locator("#hmAsk")).to_contain_text("What would you like to change")
        page.wait_for_function(
            "Array.from(document.querySelectorAll('#fieldLinks img')).every(i=>i.naturalWidth>0)"
        )
        page.evaluate("document.fonts.ready")
        check("home")
        unfold(page, "#startTour")
        expect(page.locator("#startTour")).to_contain_text("Fly Dubai")
        for selector in [
            "#fieldLinks a:last-child",
            "#startTour",
            "#buildArea",
            "#previews a:last-child",
            "#homeLanguage",
        ]:
            rect = page.locator(selector).bounding_box()
            assert rect and rect["x"] >= 0 and rect["x"] + rect["width"] <= width, (
                selector,
                rect,
            )
        page.select_option("#homeLanguage", "ja")
        expect(page.locator("#hmAsk")).to_contain_text("何を変えて")
        assert page.locator("html").get_attribute("lang") == "ja"
        assert not re.search(
            "[가-힣]", page.inner_text("#welcome")
        ), "Korean left on the Japanese home"
        page.select_option("#homeLanguage", "ko")
        expect(page.locator("#startTour")).to_contain_text("두바이 비행")
        page.select_option("#homeLanguage", "en")
        press(page, "#buildArea")
        expect(page.locator("#generate")).to_be_visible()
        check("map")
        page.click("#dismiss")
        press(page, "#startTour")
        expect(page.locator("#welcome")).to_be_hidden()
        expect(page.locator("#transport")).to_be_visible()
        page.goto(base + "/?lang=en#lab/7")
        page.wait_for_selector("#floor")
        for tab in [7, 8, 9, 10, 11, 12, 18]:
            page.click(f'[data-page="{tab}"]')
            check("lab" + str(tab))
        # Every text of the study follows the menu, and the view stays.
        where = page.evaluate("location.hash")
        menu = page.locator("#labTools .language select")
        # Safari would keep a low menu of its own inside the round code.
        drawn = "(e) => getComputedStyle(e).appearance"
        assert menu.evaluate(drawn) == "none"
        for name, home in [("ja", "← 最初へ"), ("ko", "← 처음으로"), ("en", "← Home")]:
            menu.select_option(name)
            expect(page.locator("#labHome")).to_have_text(home)
            expect(menu).to_have_value(name)
            assert page.evaluate("location.hash") == where
            korean = page.locator("#labTop, #work").evaluate_all(
                "nodes => nodes.some((e) => /[가-힣]/.test(e.innerText.replace('한국어', '')))"
            )
            assert korean == (name == "ko"), name
        page.goto(base + "/?lang=en#lab/7/12/sin/photo")
        page.wait_for_selector("#takeTime")
        page.locator("#takeTime").fill("8.72")
        check("flight")
        # The moment on the route stays when the language changes.
        menu = page.locator("#photoDesk .language select")
        assert menu.evaluate(drawn) == "none"
        for name, save in [("ja", "動画を保存"), ("ko", "영상 저장"), ("en", "Save video")]:
            menu.select_option(name)
            expect(page.locator("#takeExport")).to_contain_text(save)
            expect(page.locator("#takeTime")).to_have_value("8.72")
            assert f"lang={name}" in page.url, page.url
        page.click("#takeExport")
        check("save")
        page.close()
    browser.close()

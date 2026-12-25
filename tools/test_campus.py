"""Check the way back, the language, the first hint and the main action of every
campus page. BROWSER=webkit runs the same check in the engine of Safari."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/campus")
out.mkdir(exist_ok=True, parents=True)
pages = {
    "visit": "visit.html?to=hall",
    "unknown": "visit.html?to=nowhere",
    "guest": "?role=guest",
    "staff": "?role=staff",
    "owner": "?role=owner",
    "desk": "?role=desk",
    "field": "?role=field",
    "desk-large": "?role=desk&scale=100",
    "field-large": "?role=field&scale=100",
}
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = (
        p.webkit.launch()
        if os.getenv("BROWSER") == "webkit"
        else p.chromium.launch(
            executable_path=exe,
            args=["--use-angle=metal"] if os.uname().sysname == "Darwin" else [],
        )
    )
    for width, height in [(390, 844), (1440, 900)]:
        page = browser.new_page(
            viewport=dict(width=width, height=height),
            reduced_motion="reduce",
            locale="ko-KR",
        )
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        for name, path in pages.items():
            page.goto(base + path)
            bar = page.locator("#entryGuide")
            expect(bar).to_be_visible()
            box = bar.bounding_box()
            content = page.locator(".cpRoot").bounding_box()
            assert box["y"] >= 0 and box["y"] + box["height"] <= 180, (name, box)
            # The bar and the page below it share their margins.
            assert abs(box["x"] - content["x"]) < 1, (name, box, content)
            assert abs(box["width"] - content["width"]) < 1, (name, box, content)
            assert page.evaluate("document.documentElement.scrollWidth") <= width
            for link in bar.locator("a").all():
                assert link.bounding_box()["height"] >= 40
            assert bar.locator("a").evaluate_all("links => links.map((a) => a.host)")[
                ::2
            ] == ["labs.atrn.ai", "atrn.ai"]
            assert bar.locator("p").inner_text().strip()
            catalog = bar.get_by_role("link", name="에테리온 오픈소스")
            expect(catalog).to_have_text("← 오픈소스")
            expect(catalog).to_have_attribute("href", "https://labs.atrn.ai/?lang=ko")
            # Safari draws a menu in a low height of its own unless told otherwise.
            for menu in page.locator("select").all():
                if menu.is_visible():
                    height_drawn = menu.bounding_box()["height"]
                    assert height_drawn >= 38, (name, height_drawn)
            page.screenshot(path=out / f"{name}-{width}.jpg", quality=90)
            # The menu opens the same page again in the chosen language.
            role = "new URLSearchParams(location.search).get('role')"
            asked = page.evaluate(role)
            for lang, label in [
                ("ja", "← オープンソース"),
                ("en", "← Open Source"),
                ("ko", "← 오픈소스"),
            ]:
                bar.locator("select").select_option(lang)
                expect(bar.locator("a").first).to_have_text(label)
                expect(page.locator("html")).to_have_attribute("lang", lang)
                assert page.evaluate("document.documentElement.scrollWidth") <= width
                assert page.evaluate(role) == asked
                korean = page.evaluate(
                    "/[가-힣]/.test(document.title + document.body.innerText.replace('한국어', ''))"
                )
                assert korean == (lang == "ko"), (name, lang)
            if name in ("visit", "guest"):
                page.click("#cpGo")
                expect(page.locator("#cpGuide")).to_contain_text("2 / 3")
            if name.endswith("large"):
                page.fill("#esQuery", "C-48-L200")
                page.press("#esQuery", "Enter")
                expect(page.locator("#esDetail")).to_contain_text("C-48-L200")
            assert not errors, (name, errors)
        page.click("#entryGuide a:nth-child(2)")
        expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
        assert "role=" not in page.url, page.url
        page.close()
    # The sentence of each step is in view with its buttons, which never move.
    for width, height in [
        (1280, 720),
        (1440, 900),
        (820, 1180),
        (390, 844),
        (320, 640),
        (844, 390),
    ]:
        page = browser.new_page(viewport=dict(width=width, height=height))
        for lang in ["ko", "en", "ja"]:
            for place in ["hall", "studio", "lounge", "office"]:
                page.goto(base + f"visit.html?lang={lang}&to={place}")
                tops = []
                for step in range(3):
                    line, dock = page.evaluate(
                        """() => ['#cpGuide h2:not(.cpLater)', '.cpDock'].map((s) => {
                          const r = document.querySelector(s).getBoundingClientRect()
                          return [r.top, r.bottom]
                        })"""
                    )
                    case = (width, lang, place, step, line, dock)
                    assert line[0] > 0 and line[1] <= dock[0], case
                    assert dock[1] <= height + 1, case
                    tops.append(dock[0])
                    page.click("#cpGo")
                assert max(tops) - min(tops) < 1, (width, lang, place, tops)
        page.close()
    browser.close()
print("PASS campus pages, way back and first action")

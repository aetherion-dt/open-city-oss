"""Check district guides and matched street views in Chromium."""

import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v133")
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

    page.on(
        "console", lambda m: errors.append(m.text[:1200]) if m.type == "error" else None
    )
    page.goto(base + "?lang=ko")
    page.wait_for_selector("#fieldLinks")
    snap("home")
    page.set_viewport_size(dict(width=390, height=844))
    snap("home-mobile")
    page.click("#fieldLinks a:first-child")
    # Said first, so that a long name of a district cannot push it out.
    expect(page.locator("#fgPlace")).to_contain_text(re.compile("^시뮬레이션 · "))
    path = page.locator("#fgPath button")
    scene = page.locator("#fgView")

    def step(i):
        expect(path.nth(i)).to_have_attribute("aria-current", "step", timeout=40000)
        page.wait_for_timeout(300)

    def street():
        # The open part of the scene, without the panel and the labels.
        box = scene.bounding_box()
        middle = dict(
            x=box["x"] + box["width"] * 0.3,
            y=box["y"] + box["height"] * 0.45,
            width=box["width"] * 0.4,
            height=box["height"] * 0.3,
        )
        return page.screenshot(clip=middle)

    for city in ["sel", "tyo", "sin", "nyc"]:
        if city != "sel":
            page.goto(
                base
                + "?lang=en&district="
                + city
                + "#lab/7/12/"
                + city
                + "/cinema/studio/guide/heat/guided"
            )
        for topic in ["heat", "flood", "bus", "crowd"]:
            step(0)
            assert "/" + city + "/cinema/studio/guide/" + topic in page.url
            expect(page.locator("#fgPair")).to_be_hidden()
            expect(page.locator("#fgCase")).to_be_hidden()
            if city == "sel":
                snap(topic + "-map")
            page.click("#fgNext")
            step(1)
            expect(page.locator("#fgSplit")).to_be_hidden()
            if city == "sel":
                snap(topic + "-before")
                calm = street()
                page.keyboard.press("ArrowUp")
                page.wait_for_timeout(200)
                assert street() != calm
                expect(page.locator("#fgHint")).to_be_hidden()
            page.click("#fgNext")
            step(2)
            slider = page.locator("#fgSplit")
            expect(slider).to_have_value("50")
            if city == "sel":
                snap(topic + "-after")
                slider.press("End")
                page.wait_for_timeout(200)
                before = street()
                slider.press("Home")
                page.wait_for_timeout(200)
                expect(slider).to_have_attribute(
                    "aria-valuetext", "변경 전 0%, 변경 후 100%"
                )
                assert street() != before, topic
            page.click("#fgNext")
            step(3)
            print(
                city,
                topic,
                page.inner_text("#fgTitle"),
                page.inner_text("#fgPair").split("\n"),
                flush=True,
            )
            if city == "sel":
                snap(topic + "-result")
                if topic == "heat":
                    # A reload opens the same step again.
                    title = page.inner_text("#fgTitle")
                    page.reload()
                    step(3)
                    expect(page.locator("#fgTitle")).to_have_text(title)
                page.click("#fgBefore")
                expect(page.locator("#fgBefore")).to_have_attribute(
                    "aria-pressed", "true"
                )
                page.click("#fgAfter")
                expect(page.locator("#fgAfter")).to_have_attribute(
                    "aria-pressed", "true"
                )
                page.set_viewport_size(dict(width=1440, height=900))
                page.wait_for_timeout(300)
                snap(topic + "-desktop")
                page.set_viewport_size(dict(width=390, height=844))
            page.select_option("#fgOption", index=1)
            assert not errors, errors
            page.click("#fgNext")
        # All four were seen, so the last button leads home.
        expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
        assert "#lab" not in page.url
        expect(page.locator("#homeDistrict")).to_have_value(city)
    page.goto(base + "?lang=ko#lab/7/12/sel/cinema/studio")
    page.click("#wbGuide")
    expect(page.locator("#wbHome")).to_contain_text("정책 실험실")
    page.click("#wbHome")
    expect(page.locator("#wbGuide")).to_be_visible()
    # No empty label stands over the site while the view goes down to the street.
    page = browser.new_page(viewport=dict(width=390, height=844))
    page.set_default_timeout(16000)
    page.add_init_script(
        """window.labels = []
        const { fillText } = CanvasRenderingContext2D.prototype
        CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
          window.labels.push(text)
          return fillText.call(this, text, ...rest)
        }"""
    )
    page.goto(base + "?lang=en#lab/7/12/tyo/cinema/studio/guide/bus/guided")
    path = page.locator("#fgPath button")
    step(0)
    page.wait_for_function("window.labels.includes('Street to visit')")
    page.click("#fgNext")
    step(1)
    page.wait_for_timeout(1500)
    assert "" not in page.evaluate("window.labels")
    browser.close()

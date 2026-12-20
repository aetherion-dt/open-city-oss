"""Exercise 3D layers, animation and movie export in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v88")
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
    page.goto(base + "?lang=ko#lab/7/12/sel/cinema")
    page.wait_for_selector("#ccValue")
    for k in ["transit", "walk", "event", "shade", "flood", "sky"]:
        page.click('[data-cc="' + k + '"]')
        print(k, page.inner_text("#ccValue"), flush=True)
        snap(k)
        if k in ["shade", "event", "flood"]:
            delta = page.inner_text("#ccDelta")
            assert "→" in delta
            moment = page.input_value("#ccSeek")
            page.click("#ccCompare")
            assert (
                page.input_value("#ccSeek") == moment
                and page.inner_text("#ccDelta") == delta
            )
            snap(k + "-other")
            page.click("#ccFocus")
            expect(page.locator("#ccLocal")).to_be_visible()
            page.click("#ccCompare")
            snap(k + "-inspected")
            if k == "event":
                # An inspected marker is framed at the off-axis centre of the model.
                page.mouse.click(936, 450)
                expect(page.locator("#ccLocal")).to_be_hidden()
                assert "−5" in delta
            elif k == "shade":
                assert "−105 m" in delta
            else:
                assert "−27 m" in delta
            if k != "event":
                page.select_option("#ccCount", "1")
                print(k, "one", page.inner_text("#ccDelta"), flush=True)
                if k == "shade":
                    page.select_option("#ccCount", "tree-4")
                    print("trees", page.inner_text("#ccDelta"), flush=True)
                    assert "−77 m" in page.inner_text("#ccDelta")
                    snap("trees-detail")
            page.click("#ccModel")
            expect(page.locator("#ccModel")).to_have_attribute("aria-pressed", "false")
            page.click("#ccModel")
    page.click("#ccStreet")
    expect(page.locator("#ccNext")).to_be_visible()
    page.locator("#ccSeek").fill("540")
    snap("street")
    page.click("#ccInk")
    expect(page.locator("#ccInk")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#ccSeek")).to_have_value("540")
    snap("print")
    assert (out / "print.jpg").read_bytes() != (out / "street.jpg").read_bytes()
    page.click("#ccNext")
    expect(page.locator("#ccValue")).to_contain_text("2 / 5")
    page.click("[data-look=natural]")
    page.click("#ccStreet")
    for style in ["night", "wash", "model", "natural"]:
        page.click('[data-look="' + style + '"]')
        expect(page.locator("#ccSeek")).to_have_value("540")
        snap("aerial-" + style)
    page.click("#ccStreet")
    page.click("[data-look=wash]")
    page.locator("#ccSeek").fill("423")
    snap("street-wash")
    page.click("[data-look=night]")
    snap("street-night")
    page.evaluate(
        """Object.defineProperty(navigator, 'clipboard', {value:{writeText: async text=>{window.shot=text}}})"""
    )
    # Simulate two fingers spreading out without touching the OS clipboard.
    page.set_viewport_size(dict(width=390, height=844))
    touch = page.context.new_cdp_session(page)
    touch.send(
        "Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 2}
    )
    for action, gap in [("touchStart", 50), ("touchMove", 85), ("touchEnd", 0)]:
        points = (
            [
                {"x": 195 + gap * side, "y": 338, "id": idx}
                for idx, side in enumerate([-1, 1])
            ]
            if gap
            else []
        )
        touch.send("Input.dispatchTouchEvent", {"type": action, "touchPoints": points})
    touch.send("Emulation.setTouchEmulationEnabled", {"enabled": False})
    page.click("#ccLink")
    saved = page.evaluate("window.shot")
    assert "/cinema/street/night/2/423/" in saved, saved
    assert 0.56 <= float(saved.split("/")[-2]) < 0.95, saved
    page.set_viewport_size(dict(width=1440, height=900))
    page.goto("about:blank")
    page.goto(saved)
    expect(page.locator("#ccSeek")).to_have_value("423")
    expect(page.locator("#ccValue")).to_contain_text("2 / 5")
    expect(page.locator("[data-look=night]")).to_have_attribute("aria-pressed", "true")
    page.click("[data-look=natural]")
    page.click("#ccStreet")
    page.locator("#ccSeek").fill("900")
    snap("night")
    page.locator("#ccSeek").fill("730")
    snap("golden")
    page.click("#ccPlay")
    page.wait_for_timeout(700)
    page.click("#ccPlay")
    page.click("[data-cc=event]")
    page.set_viewport_size(dict(width=390, height=844))
    snap("mobile")
    page.click("#ccFold")
    page.click("#ccFold")
    page.click("#ccBack")
    page.click("#cvFilm")
    expect(page.locator("#ccValue")).to_be_visible()
    for k in ["tyo", "nyc", "sin"]:
        page.goto("about:blank")
        page.goto(base + "?lang=en#lab/7/12/" + k + "/cinema/transit")
        expect(page.locator("#ccValue")).to_be_visible()
        page.click("[data-cc=event]")
        snap(k)
        page.goto("about:blank")
        page.goto(base + "?lang=en#lab/7/12/" + k + "/cinema/print")
        expect(page.locator("#ccInk")).to_have_attribute("aria-pressed", "true")
        for i in range(5):
            expect(page.locator("#ccValue")).to_contain_text(str(i + 1) + " / 5")
            snap(k + str(i))
            page.click("#ccNext")
        for style in ["night", "wash", "model"]:
            page.click('[data-look="' + style + '"]')
            snap(k + "-" + style)
            assert page.locator("#ccLooks").evaluate(
                "(el)=>el.scrollWidth<=el.clientWidth+1"
            )
        page.click("#ccPlant")
        expect(page.locator("#ccInk")).to_be_hidden()
        expect(page.locator("#ccModel")).to_have_attribute("aria-pressed", "true")
        for topic in ["shade", "flood", "event"]:
            if topic != "shade":
                page.click("[data-cc=" + topic + "]")
            if page.locator("#ccCompare").is_enabled():
                page.click("#ccCompare")
                page.click("#ccFocus")
            snap(k + "-policy-" + topic)
            assert page.locator("#ccPlan").evaluate(
                "(el)=>el.scrollWidth<=el.clientWidth+1"
            )
    browser.close()

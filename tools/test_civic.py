"""Check civic route, coverage, time, access and report exports in Chromium."""

import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v48")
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
    page.on(
        "console", lambda m: errors.append(m.text[:120]) if m.type == "error" else None
    )

    def snap(name):
        page.wait_for_timeout(380)
        page.screenshot(path=out / (name + ".jpg"), quality=94)
        assert not errors, errors
        assert page.locator("#cvPanel").evaluate("n=>n.scrollWidth<=n.clientWidth+2")

    def report(name):
        with page.expect_download() as job:
            page.click("#cvJson")
        file = out / (name + ".json")
        job.value.save_as(file)
        return json.loads(file.read_text())

    page.goto(base + "?lang=ko")
    press(page, ".civicLinks a:first-child")
    page.click("[data-task=transit]")
    page.select_option("#cvMetric", "shade")
    page.click("#cvFit")
    page.click("#cvFocus")
    snap("explore")
    page.select_option("#cvMetric", "transit")
    page.fill("#cvSearch", "잠실")
    page.locator("#cvResults button").first.focus()
    page.keyboard.press("Enter")
    expect(page.locator("#cvResults button").first).to_be_focused()
    expect(page.locator("#cvInfo a")).to_be_visible()
    page.click("#cvPolicy")
    page.click("#cvSuggest")
    a = report("shade")
    assert a["shadeAfterM"] > a["shadeBeforeM"]
    page.click("#cvCool")
    page.click("#cvSuggest")
    b = report("trial")
    assert b["trialCenterM"] > 0 and len(b["sites"]) == 2
    print(
        b["sampledM"],
        b["shadeBeforeM"],
        b["shadeAfterM"],
        b["trialCenterM"],
        flush=True,
    )
    snap("plan")
    page.click("#cvBefore")
    expect(page.locator("#cvStats")).to_contain_text("0%")
    page.click("#cvBefore")
    page.click("#cvPlus")
    page.click("#cvFit")
    page.evaluate("window.print=()=>{}")
    page.click("#cvPrint")
    page.wait_for_selector("#cvPaper", state="attached")
    page.emulate_media(media="print")
    page.pdf(path=out / "report.pdf", print_background=True, prefer_css_page_size=True)
    page.emulate_media(media="screen")
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    page.click("#cvUndo")
    assert report("undo")["trialCenterM"] == 0
    page.click("#cvClear")
    page.locator("#cvHour").fill("18")
    page.select_option("#cvWeather", "rain")
    expect(page.locator("#cvEvent")).to_contain_text("우천")
    page.select_option("#cvStart", "19")
    expect(page.locator("#cvEvent")).to_contain_text("시작 전")
    page.click("#cvVolume")
    snap("3d")
    page.click("#cvVolume")
    page.locator("#cvHour").fill("1")
    page.click("#cvShade")
    assert report("night")["shadeAfterM"] is None
    # The source line leaves the scale of the map free: it is drawn 51 px above the
    # lower edge, and 16 px high.
    for width, height in [(820, 1180), (1000, 700), (1280, 640), (1080, 800)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.goto(base + "?lang=ko#lab/7/12/sin/planner")
        page.wait_for_url("**/sin/planner")
        gap = page.locator("#cvCredit").evaluate(
            """(e) => {
              const r = e.getBoundingClientRect()
              const end = e.parentElement.getBoundingClientRect().bottom
              return [end - r.bottom, end - r.top]
            }"""
        )
        assert gap[0] >= 51 or gap[1] <= 36, (width, gap)
    page.set_viewport_size(dict(width=390, height=844))
    for code in ["sel", "sin", "tyo", "nyc"]:
        page.goto(base + "?lang=en#lab/7/12/" + code + "/policy")
        page.wait_for_url("**/" + code + "/policy")
        page.click("#cvCool")
        page.click("#cvSuggest")
        assert report(code)["trialCenterM"] > 0
        if code == "sel":
            page.click(".cvHead .themeSwitch")
        snap("mobile-" + code)
    for name, word in [("ja", "最初へ"), ("ko", "처음으로"), ("en", "Home")]:
        box = page.locator("#civic .cvLang").bounding_box()
        assert box and box["width"] >= 40 and box["x"] + box["width"] <= 390, box
        page.select_option("#cvTongue", name)
        page.wait_for_url(
            lambda url: "?lang=" + name + "#lab/7/12/nyc/policy/cool~" in url
        )
        # The placed site stays when the language changes.
        expect(page.locator("#cvUndo")).to_be_enabled()
        expect(page.locator("#civic .cvHome")).to_contain_text(word)
    print("PASS civic actions, four districts and the language menu on a phone")

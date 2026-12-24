"""Test district planning and exports in Chromium."""

import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v153")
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
    press(page, "#areaEntry")
    page.wait_for_timeout(1600)
    snap("map")
    page.mouse.click(793, 465)
    page.click("#bgTabs button:nth-child(2)")
    page.click("#bgVote")
    with page.expect_download() as dl:
        page.click("#bgSave")
    dl.value.save_as(out / "vote.json")
    page.set_input_files("#bgFiles", out / "vote.json")
    page.wait_for_timeout(400)
    expect(page.locator("#bgCount")).to_contain_text("1건")
    vote = json.loads((out / "vote.json").read_text())
    vote["id"] = "fixture-two"
    (out / "second.json").write_text(json.dumps(vote))
    page.set_input_files("#bgFiles", out / "second.json")
    expect(page.locator("#bgCount")).to_contain_text("2건")
    snap("votes")
    page.click("#bgRank button")
    page.click("#bgApply")
    page.wait_for_timeout(600)
    expect(page.locator("#bgCity")).to_contain_text("15 /")
    page.click("#bgTools button:nth-child(4)")
    page.mouse.click(1000, 450)
    page.wait_for_timeout(500)
    expect(page.locator("#bgCity")).to_contain_text("23 /")
    snap("plan")
    page.click("#bgWalk")
    page.wait_for_timeout(500)
    snap("walk")
    page.click("#bgReturn")
    with page.expect_download() as dl:
        page.click("#bgReport")
    dl.value.save_as(out / "report.html")
    if os.getenv("MOVIE"):
        with page.expect_download(timeout=240000) as dl:
            page.click("#bgFilm")
        dl.value.save_as(out / dl.value.suggested_filename)
    for city in ("tyo", "sin", "nyc"):
        page.goto(
            base
            + "?lang=en&city="
            + city
            + "#lab/7/12/"
            + city
            + "/cinema/studio/guide/district"
        )
        page.click("#bgTools button:nth-child(2)")
        page.click("#bgApply")
        expect(page.locator("#bgCity")).to_contain_text("10 /")
        page.click("#bgBefore")
        page.click("#bgAfter")
        snap(city)
        page.click("#bgUndo")
        expect(page.locator("#bgCity")).to_contain_text("0 /")
        # The way home loads the first screen again.
        with page.expect_event("load"):
            page.click("#wbHome")
        expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "?lang=ko#lab/7/12/sel/cinema/studio/guide/district")
    page.click("#bgNear")
    snap("mobile")
    browser.close()

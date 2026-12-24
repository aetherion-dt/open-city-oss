"""Exercise the two-angle projection and loopback-only batch import."""

import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
local = base == "http://127.0.0.1:8358/"
out = Path(".cache/multiview")
out.mkdir(parents=True, exist_ok=True)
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
        viewport={"width": 1440, "height": 900}, reduced_motion="reduce"
    )
    page.set_default_timeout(26000)
    errors = []
    requests = []
    page.on("pageerror", lambda err: errors.append(str(err)[:160]))
    page.on(
        "console",
        lambda msg: (
            errors.append(msg.text[:300])
            if msg.type == "error" and "Shader" in msg.text
            else None
        ),
    )
    page.on(
        "request",
        lambda req: (
            requests.append(req.url.split("?")[0])
            if req.url.startswith("http")
            else None
        ),
    )

    def snap(name):
        page.wait_for_timeout(380)
        assert not errors, errors
        page.screenshot(path=out / (name + ".jpg"), quality=95)

    def wall_change(a, b):
        region = (80, 190, 1360, 585)
        images = [Image.open(out / (name + ".jpg")).crop(region) for name in (a, b)]
        return sum(ImageStat.Stat(ImageChops.difference(*images)).mean) / 3

    def report(name):
        with page.expect_download() as job:
            page.click("#mvReport")
        path = out / (name + ".json")
        job.value.save_as(path)
        data = json.loads(path.read_text())
        for key in [
            "pose",
            "image",
            "filename",
            "gps",
            "data:image",
            str(Path.home()),
            "test-window",
        ]:
            assert key not in path.read_text(), key
        assert len(data["buildings"]) == sum(data["counts"])
        assert all(
            row["weightedPixels"][ord(row["source"]) - 65] == max(row["weightedPixels"])
            for row in data["buildings"]
        )
        return data

    page.goto(base + "?lang=ko#views")
    expect(page.locator(".mvCards button")).to_have_count(2)
    expect(page.locator("#welcome")).to_be_hidden()
    snap("walls")
    res = report("demo")
    print("sample", res["counts"], res["pairs"], flush=True)
    assert min(res["counts"]) > 15 and res["pairs"][0]["accepted"]
    page.click("#mvColor")
    snap("sources")
    assert wall_change("walls", "sources") > 4
    page.mouse.click(940, 310)
    expect(page.locator("#mvNote")).not_to_contain_text("누르면")
    page.locator("#mvMix").fill("0")
    expect(page.locator("#mvColor")).to_have_attribute("aria-pressed", "false")
    snap("original")
    assert wall_change("walls", "original") > 2
    page.locator(".mvCards button").first.click()
    expect(page.locator("#mvTime")).to_have_value("0")
    page.click("#mvPlay")
    page.wait_for_timeout(650)
    page.click("#mvPlay")
    assert 0 < float(page.locator("#mvTime").input_value()) < 1000
    page.keyboard.press("Escape")
    expect(page.locator("#fieldLinks")).to_be_visible()
    press(page, "#openViews")
    expect(page.locator(".mvCards button")).to_have_count(2)
    assert set(requests) == {base}, requests
    if local:
        files = page.locator("#mvFiles")
        files.set_input_files(["data/address.jpg", "data/address.jpg"])
        expect(page.locator("#mvNote")).to_contain_text("같은 시점")
        files.set_input_files(["data/address.jpg", "data/test-window.jpg"])
        expect(page.locator("#mvCredit")).to_contain_text("내 사진")
        received = report("local")
        assert received["counts"] == res["counts"]
        assert requests.count(base + "views") == 2 and set(requests) == {
            base,
            base + "views",
        }
    else:
        assert page.locator("#mvFiles").count() == 0
    page.click("#mvClose")
    page.goto(base + "?lang=en")
    page.locator(".themeSwitch:visible").first.click()
    press(page, "#openViews")
    expect(page.locator(".mvCards button")).to_have_count(2)
    snap("english")
    assert (
        page.locator("#multiView").evaluate("d=>getComputedStyle(d).backgroundColor")
        == "rgba(0, 0, 0, 0)"
    )
    page.set_viewport_size({"width": 390, "height": 844})
    snap("mobile")
    assert page.evaluate("document.querySelector('#multiView').scrollWidth<=innerWidth")
    page.click("#mvClose")
    press(page, "#startTour")
    page.click("#verifyDubai")
    expect(page.locator("#checkImage")).to_be_visible()
    assert not errors, errors
    browser.close()
    print(
        "PASS multi-view import, camera path, wall attribution, disposal, mobile and export"
    )

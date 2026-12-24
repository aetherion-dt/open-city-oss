"""Verify camera residuals and in-memory photo inspection in Chromium."""

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/alignment")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    b = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if sys.platform == "darwin" else [],
    )
    page = b.new_page(viewport=dict(width=1500, height=970), reduced_motion="reduce")
    page.set_default_timeout(16000)
    errors = []
    requests = []
    page.on(
        "console",
        lambda m: (
            errors.append(m.text[:400])
            if m.type == "error" and "Shader" in m.text
            else None
        ),
    )
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.on(
        "request",
        lambda r: (
            requests.append(r.url.split("?")[0].split("#")[0])
            if r.url.startswith("http")
            else None
        ),
    )

    def snap(name):
        page.wait_for_timeout(350)
        page.screenshot(path=out / (name + ".jpg"), quality=95)
        assert not errors, errors

    def export(key):
        with page.expect_download() as job:
            page.click("#checkDownload")
        path = out / (key + ".json")
        job.value.save_as(path)
        data = json.loads(path.read_text())
        print(key, data["summary"], flush=True)
        assert "pose" not in data and "image" not in data
        assert data["candidateCount"] - data["excludedCount"] == len(data["points"])
        assert sum(c["count"] for c in data["grid"]) == data["summary"]["n"]
        return data

    page.goto(base + "?lang=ko#alignment")
    page.wait_for_selector("#checkImage")
    snap("hotel")
    calibrated = export("refined")
    decision = calibrated["refinement"]
    assert decision["status"] == "accepted" and decision["displayed"] == "candidate"
    assert decision["all"]["after"] == calibrated["summary"]
    assert 49.4 < decision["all"]["medianReductionPercent"] < 49.6
    assert calibrated["summary"]["within"] == 227
    assert "baseline" not in decision and "candidate" not in decision
    expect(page.locator("#checkDelta")).to_contain_text("49.5%")
    page.locator("#checkBlend").fill("45")
    snap("overlay")
    page.click("#checkBefore")
    expect(page.locator("#checkFly")).to_be_disabled()
    snap("before")
    raw = export("holdout")
    assert raw["summary"] == decision["all"]["before"]
    assert raw["refinement"]["displayed"] == "baseline"
    assert [(p["index"], p["x"], p["y"]) for p in raw["points"]] == [
        (p["index"], p["x"], p["y"]) for p in calibrated["points"]
    ]
    page.click("#checkPhoto")
    assert raw["method"] == "heldOut" and raw["summary"]["n"] == 251
    assert 3.96 < raw["summary"]["median"] < 3.99 and 123 < raw["summary"]["rms"] < 124
    assert all((c["col"] + 2 * c["line"]) % 5 == 0 for c in raw["grid"])
    page.click("#checkWorst")
    expect(page.locator("#checkDetail")).to_contain_text("1392.14")
    page.click("#checkGrid")
    snap("grid")
    page.click("#checkGrid")
    page.check("#checkMask")
    consensus = export("consensus")
    assert consensus["summary"]["n"] == 239 and consensus["summary"]["rms"] < 4.1
    page.click("#checkAfter")
    masked = export("masked")
    assert masked["summary"] == decision["consensus"]["after"]
    assert masked["summary"]["rms"] < 2.49
    assert masked["refinement"]["selection"] == decision["consensus"]
    page.locator("#checkBlend").fill("52")
    snap("blend")
    page.click("#checkModel")
    snap("mesh")
    page.click("#checkManual")
    rect = page.locator("#checkImage").bounding_box()
    page.mouse.click(rect["x"] + 180, rect["y"] + 100)
    expect(page.locator("#checkBlend")).to_have_value("100")
    page.mouse.click(rect["x"] + 183, rect["y"] + 104)
    manual = export("manual")
    assert abs(manual["summary"]["median"] - 5 * 1500 / rect["width"]) < 0.05
    page.click("#checkUndo")
    expect(page.locator("#checkDownload")).to_be_disabled()
    page.keyboard.press("Escape")
    page.wait_for_selector("#fieldLinks")
    press(page, "#startTour")
    page.click("#verifyDubai")
    fit = export("fit")
    assert fit["method"] == "fit" and len(fit["points"]) == 5
    assert all(
        abs(r["error"] - e) < 0.001
        for r, e in zip(
            fit["points"], json.loads(Path("data/view.json").read_text())["errors"]
        )
    )
    page.click("#alignClose")
    page.goto(base + "?lang=en#lab/7/12/sin/verify")
    page.wait_for_selector("#checkImage")
    snap("sky")
    sky = export("sky")
    assert sky["method"] == "skyline" and sky["summary"]["n"] > 48
    assert all(r["dx"] == 0 for r in sky["points"])
    page.set_viewport_size(dict(width=390, height=844))
    snap("mobile")
    assert page.evaluate("document.querySelector('#alignment').scrollWidth<=innerWidth")
    page.keyboard.press("Escape")
    page.click("#takeCheck")
    page.click("#alignClose")
    page.click("#takeCompare")
    expect(page.locator("#takeSplit")).to_be_visible()
    assert set(requests) == {base}, requests
    page.goto(base + "?lang=ko")
    press(page, "#showCheck")
    page.set_viewport_size(dict(width=390, height=844))
    snap("refined-mobile")
    assert page.evaluate("document.querySelector('#alignment').scrollWidth<=innerWidth")
    page.set_viewport_size(dict(width=1440, height=900))
    page.click("#checkFly")
    page.wait_for_selector("#estimate")
    page.click("#compare")
    snap("flight")
    page.click("#compare")
    page.click("#verifyDubai")
    assert export("flight-check")["summary"] == calibrated["summary"]
    page.click("#alignClose")
    page.click("#resetShot")
    expect(page.locator("#estimate")).to_be_hidden()
    assert set(requests) == {base}, requests
    if base == "http://127.0.0.1:8358/":
        page.click("#photo")
        page.click("#trial")
        page.wait_for_selector("#estimate")
        page.click("#verifyDubai")
        local = export("local")
        assert local["summary"]["n"] > 100 and local["summary"]["median"] < 7
        assert (
            local["refinement"]["status"] == "accepted"
            and local["summary"]["median"] < 2.5
        )
        snap("local")
        page.click("#alignClose")
        page.click("#photo")
        page.click("#sample")
        page.wait_for_selector("#upload", state="hidden")
        page.click("#verifyDubai")
        expect(page.locator("#checkBefore")).to_have_attribute("aria-pressed", "true")
        unchanged = export("retained")
        assert unchanged["refinement"]["status"] == "unchanged"
        snap("retained")
        page.click("#checkAfter")
        page.click("#checkManual")
        page.click("#checkAuto")
        expect(page.locator("#checkBefore")).to_have_attribute("aria-pressed", "true")
    assert not errors, errors
    b.close()

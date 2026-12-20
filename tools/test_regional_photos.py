"""Exercise the regional skyline evidence and local browser import."""

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
local = base == "http://127.0.0.1:8358/"
out = Path(".cache/v33")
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
    uploads = []
    page.on("pageerror", lambda err: errors.append(str(err)[:160]))
    page.on("request", lambda req: uploads.append(req.method) if req.method == "POST" else None)
    page.goto(base + "?lang=ko#lab/7/12/sin/views")
    page.wait_for_selector("#mvReport:enabled")
    expect(page.locator("#multiView")).to_contain_text("근거 제한")
    page.wait_for_timeout(800)
    page.screenshot(path=out / "sin.jpg", quality=92)
    with page.expect_download() as job:
        page.click("#mvReport")
    job.value.save_as(out / "result.json")
    report = json.loads((out / "result.json").read_text())
    assert not report["edits"] and report["pairs"][0]["consistent"] == 1
    assert sum(v["within5Percent"] for v in report["evidence"]) >= 135
    page.click("#mvEdges")
    expect(page.locator("#mvContours")).to_be_visible()
    page.screenshot(path=out / "edges.jpg", quality=92)
    page.click("#mvEdges")
    page.locator("#mvFiles").set_input_files(["data/marina.jpg"] * 2)
    expect(page.locator("#mvNote")).to_contain_text("같은 시점")
    page.click("#mvClose")
    page.set_viewport_size({"width": 390, "height": 844})
    for city in ("sel", "nyc"):
        page.goto(base + "?lang=en&district=" + city + "#lab/7/12/" + city + "/views")
        expect(page.locator("#mvNote")).to_contain_text("daytime")
        expect(page.locator("#mvUpload")).to_be_in_viewport()
        page.click("#mvClose")
    assert not errors and not uploads, (errors, uploads)
    print("PASS regional photos, contours, duplicate rejection, mobile entry")

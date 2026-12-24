"""Exercise candidate selection, camera locking, cancellation and a real download."""

from pathlib import Path
import json
import os
import subprocess
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
out = Path(".cache/flight")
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
        args=["--use-angle=metal"] if os.uname().sysname == "Darwin" else [],
    )
    page = browser.new_page(
        viewport=dict(width=1400, height=980), reduced_motion="reduce", locale="ko-KR"
    )
    page.set_default_timeout(22000)
    errors = []
    requests = []
    page.on(
        "console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None
    )
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.on(
        "request",
        lambda req: (
            requests.append(req.url.split("#")[0])
            if req.url.startswith("http")
            else None
        ),
    )

    def snap(name):
        page.wait_for_timeout(420)
        page.screenshot(path=out / (name + ".jpg"), quality=95)
        assert not errors, errors

    page.goto(base + "#lab/7/12/sin/skyline")
    page.wait_for_selector("#skyResults button")
    cards = page.locator("#skyResults button")
    assert 1 <= cards.count() <= 3
    assert cards.first.evaluate(
        'e=>e.clientHeight>=e.querySelector("canvas").clientHeight'
    )
    snap("candidates")
    cards.first.click()
    page.wait_for_selector("#takeTime")
    assert "스카이라인 후보 선택" in page.inner_text("#takeTitle")
    page.locator("#takeTime").fill("5")
    snap("takeoff")
    page.click("#takeExport")
    page.select_option("#movieSize", "720")
    page.click("#makeMovie")
    page.click("#cancelMovie", timeout=8000)
    page.wait_for_selector("#makeMovie:enabled")
    assert "취소" in page.inner_text("#movieStatus")
    page.click("#closeMovie")
    assert float(page.input_value("#takeTime")) == 5
    page.click("#takeExit")
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "#lab/7/12/sel/flight")
    page.wait_for_selector("#takeTime")
    assert not page.is_visible("#takeCompare")
    assert page.locator("#takeExport").bounding_box()["x"] < 350
    page.click("#takeExport")
    page.select_option("#movieRatio", "tall")
    page.wait_for_selector("#makeMovie:enabled")
    assert page.input_value("#movieSize") == "720"
    snap("setup")
    with_audio = page.is_checked("#movieAudio")
    page.click("#makeMovie")
    page.wait_for_selector("#saveMovie", timeout=155000)
    snap("done")
    with page.expect_download() as d:
        page.click("#saveMovie")
    path = out / d.value.suggested_filename
    d.value.save_as(path)
    streams = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)]
        )
    )["streams"]
    video = next(s for s in streams if s["codec_type"] == "video")
    assert video["width"] == 720 and video["height"] == 1280
    assert not with_audio or any(s["codec_type"] == "audio" for s in streams)
    frames = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-count_packets",
            "-show_entries",
            "stream=nb_read_packets",
            "-of",
            "csv=p=0",
            str(path),
        ]
    )
    assert int(frames) == 432
    page.click("#closeMovie")
    page.click("#takeExit")
    page.wait_for_selector("#floor")
    assert all(url == base for url in requests), requests
    assert not errors, errors
    print(
        "PASS skyline, cancellation, portrait export, 432 frames, audio",
        with_audio,
        "local rendering",
    )
    browser.close()

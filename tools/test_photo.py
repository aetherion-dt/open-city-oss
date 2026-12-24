"""Check a real browser photo flight and reject missing or ambiguous evidence."""

from io import BytesIO
from pathlib import Path
import json, math, os
from PIL import Image, TiffImagePlugin
from playwright.sync_api import sync_playwright


def gps_fixture():
    # Synthetic pixels and EXIF only. No real device or user location.
    rational = TiffImagePlugin.IFDRational
    img = Image.new("RGB", (960, 540), (84, 134, 144))
    exif = Image.Exif()
    exif[34853] = {
        1: "N",
        2: tuple(map(rational, [37, 30, 47])),
        3: "E",
        4: tuple(map(rational, [127, 6, 9])),
        16: "T",
        17: rational(132),
    }
    buf = BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    return {"name": "geo.jpg", "mimeType": "image/jpeg", "buffer": buf.getvalue()}


base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
out = Path(".cache/photo-check")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or str(
        next(
            (Path.home() / "Library/Caches/ms-playwright").glob(
                "chromium_headless_shell-*/*/chrome-headless-shell"
            )
        )
    )
    b = p.chromium.launch(executable_path=exe, args=["--use-angle=metal"])
    errors = []
    page = b.new_page(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
        locale="ko-KR",
    )
    page.set_default_timeout(15000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None
    )
    requests = []
    page.on(
        "request",
        lambda r: requests.append(r.url) if r.url.startswith("http") else None,
    )

    def snap(key):
        page.wait_for_timeout(360)
        page.screenshot(path=out / (key + ".jpg"), quality=93)
        print(key, page.url, errors[:1], flush=True)
        assert not errors

    page.goto(base + "#atlas")
    page.click("#marinaTour")
    page.wait_for_selector("#takeTime")
    assert "세 타워" in page.inner_text("#takeTitle")
    page.click("#takeCompare")
    page.locator("#splitFraction").press("ArrowRight")
    snap("split")
    page.click("#takePlay")
    page.wait_for_timeout(650)
    assert float(page.input_value("#takeTime")) > 0
    page.click("#takePlay")
    page.keyboard.press("Escape")
    page.wait_for_selector("#quality")
    for value in ["2", "0", "1"]:
        page.select_option("#quality", value)
        page.wait_for_timeout(230)
    page.click("#photoFlight")
    page.set_input_files("#sceneJpeg", "data/test-window.jpg")
    page.wait_for_selector("#anchorBox")
    snap("rejected")
    # A known camera projects the default target pair onto the preview.
    # Check the two-click UI with that synthetic geometry.
    targets = json.loads(Path("data/sin.json").read_bytes())["map"]["b"]
    field = page.locator("#roofImage")
    field.scroll_into_view_if_needed()
    rect = field.bounding_box()
    w, h = rect["width"], rect["height"]
    for i in (0, 9):
        x, z, roof = targets[i][2:5]
        angle, pitch = math.radians(152), 0.14
        right = (x + 390) * math.cos(angle) + (z + 500) * math.sin(angle)
        forward = (x + 390) * math.sin(angle) - (z + 500) * math.cos(angle)
        k = (
            28
            * math.hypot(w, h)
            / 43.27
            / (forward * math.cos(pitch) + (roof - 2) * math.sin(pitch))
        )
        field.click(
            position={
                "x": w / 2 + k * right,
                "y": h / 2
                - k * ((roof - 2) * math.cos(pitch) - forward * math.sin(pitch)),
            }
        )
    page.click("#roofSolve")
    assert "옥상 두 점" in page.inner_text("#takeTitle")
    page.click("#takeExit")
    page.click("#photoFlight")
    if os.getenv("MARINA_CHECK"):
        page.set_input_files("#sceneJpeg", os.environ["MARINA_CHECK"])
        page.wait_for_selector("#takeTitle")
        assert "세 타워" in page.inner_text("#takeTitle")
        snap("independent")
        page.click("#takeExit")
    else:
        page.click("#closePhoto")
    page.click("#openAtlas")
    page.click('[data-city="sel"]')
    page.wait_for_url("**/*#lab/7/*/sel")
    page.click("#photoFlight")
    page.set_input_files("#sceneJpeg", gps_fixture())
    page.wait_for_selector("#poseMessage:not(:empty),#takeTitle", state="attached")
    page.wait_for_timeout(900)
    snap("gps")
    assert page.locator("#takeTitle").count() and "132.0°" in page.inner_text(
        "#takeTitle"
    )
    page.click("#takeExit")
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base + "#lab/7/12/sin/photo")
    page.wait_for_selector("#takeTime")
    page.click("#takeCompare")
    snap("mobile")
    assert page.locator("#takeCompare").bounding_box()["x"] < 330
    assert all(url.split("#")[0] == base for url in requests), requests
    print("PASS photo, controls, quality, GPS, no requests besides the document")
    b.close()

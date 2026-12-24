"""Take the still picture that the first screen shows until its 3D view is drawn.

Run it against a served build after a change to the opening view. The picture
reaches 1.05 screen heights to the left of the tower and 0.75 to the right, the
same numbers as `#hmStill` in src/home.css.
"""

import io
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
target = Path(__file__).parent.parent / "data/home-still.webp"
width, height = 2600, 1000
center = width * 0.697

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
        viewport=dict(width=width, height=height), reduced_motion="reduce"
    )
    page.goto(base)
    page.wait_for_selector("#boot", state="hidden", timeout=90000)
    page.add_style_tag(content="#journey { visibility: hidden; background: none }")
    page.wait_for_timeout(1500)
    shot = Image.open(io.BytesIO(page.screenshot(type="png"))).convert("RGB")
    browser.close()
shot = shot.crop(
    (round(center - 1.05 * height), 0, round(center + 0.75 * height), height)
)
shot = shot.resize((1152, 640), Image.LANCZOS)
for quality in range(80, 20, -2):
    shot.save(target, "WEBP", quality=quality, method=6)
    if target.stat().st_size <= 38 * 1024:
        break
print(target, shot.size, quality, target.stat().st_size)

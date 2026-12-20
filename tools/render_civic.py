"""Export a civic movie in Chromium."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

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

    page.on(
        "console", lambda m: errors.append(m.text[:1200]) if m.type == "error" else None
    )
    import sys

    mode = sys.argv[1] if len(sys.argv) > 1 else "sky"
    ratio = sys.argv[2] if len(sys.argv) > 2 else "wide"
    size = sys.argv[3] if len(sys.argv) > 3 else "1080"
    page.goto(base + "?lang=ko#lab/7/12/sel/cinema/" + mode)
    page.wait_for_selector("#ccValue")
    if len(sys.argv) > 4:
        style = sys.argv[4]
        if style not in ["print", "model", "night", "wash", "natural"] or (
            mode == "street" and style == "model"
        ):
            raise ValueError("Unsupported camera and style")
        page.click('[data-look="' + style + '"]')
        mode += "-" + style
    page.click("#ccSave")
    page.select_option("#movieSize", size)
    page.select_option("#movieRatio", ratio)
    page.click("#makeMovie")
    for _ in range(500):
        if page.locator("#saveMovie").is_visible():
            break
        if page.locator("#makeMovie").is_visible():
            raise RuntimeError(page.inner_text("#movieStatus"), errors)
        page.wait_for_timeout(2000)
        if _ % 10 == 0:
            print(page.inner_text("#movieStatus"), flush=True)
    with page.expect_download() as job:
        page.click("#saveMovie")
    file = Path("output") / (
        "Open-City-V88-"
        + mode
        + "-"
        + ratio
        + Path(job.value.suggested_filename).suffix
    )
    job.value.save_as(file)
    print(file, errors, flush=True)
    assert not errors
    browser.close()

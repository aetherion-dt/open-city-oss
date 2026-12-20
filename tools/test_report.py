"""Render the same HTML report used by the browser's Print / Save PDF action."""

from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/")
out = Path("output/pdf")
out.mkdir(parents=True, exist_ok=True)
proof = Path(".cache/v25")
proof.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    b = p.chromium.launch(executable_path=exe, args=["--use-angle=metal"])
    for lang, width in [("ko", 1600), ("en", 390), ("en", 1600)]:
        page = b.new_page(
            viewport=dict(width=width, height=980 if width > 500 else 844),
            reduced_motion="reduce",
        )
        page.set_default_timeout(12000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "/?lang=" + lang + "#lab/18/12/sel")
        page.wait_for_selector("#floorReport")
        page.wait_for_timeout(550)
        page.screenshot(path=proof / ("study-" + lang + ".jpg"), quality=94)
        page.click("#floorReport")
        page.wait_for_selector("#reportPreview")
        page.evaluate(
            'Promise.all(Array.from(document.querySelectorAll(".folioPhotos img"),i=>i.decode()))'
        )
        expect(page.locator(".folioPhotos img")).to_have_count(2)
        expect(page.locator(".sheet")).to_have_count(3)
        expect(page.locator(".sheet tbody tr")).to_have_count(37)
        expect(page.locator(".selectedRow")).to_have_count(1)
        print(
            lang,
            page.inner_text(".folioMetrics"),
            page.inner_text(".selectedRow"),
            flush=True,
        )
        assert "59%" in page.inner_text(".folioMetrics") and "345" in page.inner_text(
            ".selectedRow"
        )
        assert page.evaluate(
            "document.querySelector('#reportPreview').scrollWidth<=innerWidth+1"
        )
        page.screenshot(path=proof / ("preview-" + lang + ".jpg"), quality=94)
        page.emulate_media(media="print")
        gaps = page.evaluate(
            """Array.from(document.querySelectorAll('.sheet'),s=>s.lastElementChild.getBoundingClientRect().top-s.lastElementChild.previousElementSibling.getBoundingClientRect().bottom)"""
        )
        print("Footer clearance", gaps, flush=True)
        page.pdf(
            path=out / ("Open-City-Jamsil-" + lang + ".pdf"),
            prefer_css_page_size=True,
            print_background=True,
        )
        assert min(gaps) > 0
        page.emulate_media(media="screen")
        page.click("#closeReport")
        expect(page.locator("#reportPreview")).to_have_count(0)
        page.click("#firstFit")
        expect(page.locator("#floor")).to_have_value("26")
        assert not errors, errors
        page.close()
    b.close()

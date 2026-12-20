"""Check deterministic screening after independent page loads."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v159")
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

    for city in ["sel", "tyo", "nyc", "sin"]:
        outcomes = []
        for width in (1440, 390):
            page.set_viewport_size(
                dict(width=width, height=900 if width == 1440 else 844)
            )
            page.goto(base + "?lang=ko#lab/7/12/" + city + "/citizen")
            if width == 390:
                page.reload()
            page.wait_for_selector(".brDiagnosis")
            panel = page.locator(".brDiagnosis")
            rows = panel.locator("[data-cell]")
            assert rows.count() == 3
            if city == "nyc":
                expect(rows.nth(2)).to_contain_text("단일 조건")
            if city == "sel":
                expect(rows.first).to_contain_text("#192")
                expect(rows.first).to_contain_text("187.0 m")
            outcome = [panel.inner_text()]
            for j in range(rows.count()):
                rows.nth(j).click()
                expect(rows.nth(j)).to_have_attribute("aria-pressed", "true")
                outcome.append(panel.locator(".screenEvidence").inner_text())
            panel.locator("summary").click()
            outcome.append(panel.locator("details").text_content())
            outcomes.append(outcome)
            snap(city + str(width))
        assert outcomes[0] == outcomes[1], outcomes
        print(city, outcomes[0][0], outcomes[0][-1][:105], flush=True)
    browser.close()

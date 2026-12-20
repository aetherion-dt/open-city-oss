"""Compare independent local alternatives and restore mobile map state."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v161")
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
        viewport=dict(width=390, height=844), reduced_motion="reduce"
    )
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:140]))

    def snap(name):
        page.screenshot(path=out / (name + ".jpg"), quality=90)
        assert not errors, errors

    def frame():
        return page.locator("#cvMap").evaluate("el=>el.toDataURL()")

    for city in ("sel", "tyo", "nyc", "sin"):
        lang = "en" if city == "nyc" else "ko"
        page.emulate_media(reduced_motion="reduce")
        page.goto(base + "?lang=" + lang + "#lab/7/12/" + city + "/citizen")
        page.wait_for_selector("#screenPlay")
        page.evaluate("document.fonts.ready")
        rows = page.locator(".brDiagnosis [data-cell]")
        evidence = page.locator(".screenEvidence")
        choices = page.locator("[data-alternative]")
        result = page.locator(".cellTrial output")
        before = page.locator('[data-phase="before"]')
        after = page.locator('[data-phase="after"]')
        reset = page.locator("[data-reset]")
        for j in range(3):
            rows.nth(j).click()
            expect(before).to_be_disabled()
            ref = evidence.inner_text()
            initial = frame()
            for k in [0, 1, 2]:
                choices.nth(k).click()
                value = result.inner_text()
                print(city, j, k, value.replace("\n", " / "), flush=True)
                assert evidence.inner_text() == ref
                if city == "nyc" and k == 0 or city == "sin" and k == 2:
                    expect(before).to_be_disabled()
                if j == 0 and city in ("sel", "tyo") and k == 2:
                    assert "해당 길이 변화 없음" in value
                if before.is_enabled():
                    if k == 2:
                        assert "cm" in value
                    assert "→" in value
                    post = frame()
                    before.click()
                    assert frame() != post
                    after.click()
                    assert frame() == post
                    if j == 0:
                        page.locator(".cellTrial").evaluate(
                            "e=>e.scrollIntoView({block:'end'})"
                        )
                        snap(city + str(k))
                else:
                    assert "→" not in value
                    assert frame() == initial
                reset.click()
                assert frame() == initial
                expect(after).to_be_disabled()
            choices.nth(1).click()
            first = result.inner_text()
            choices.nth(2).click()
            choices.nth(1).click()
            assert result.inner_text() == first
            assert page.locator("#cvPanel").evaluate(
                "el=>el.scrollWidth<=el.clientWidth+1"
            )
        assert not errors, errors
    browser.close()

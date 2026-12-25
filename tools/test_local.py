"""Exercise local places, routes, walking budgets and event closures."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from steps import press

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/v68")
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

    import json

    def report():
        with page.expect_download() as d:
            page.click("#nbSave")
        return json.loads(d.value.path().read_text())

    page.goto(base + "?lang=ko")
    page.wait_for_selector("#fieldLinks")
    snap("home")
    press(page, "#nearby")
    for k in ["sel", "tyo", "nyc", "sin"]:
        if k != "sel":
            page.set_viewport_size(dict(width=390, height=844))
            page.goto(base + "?lang=en#lab/7/12/" + k + "/local")
        expect(page.locator("#cvCity")).to_have_value(k)
        page.wait_for_selector("#nbTitle")
        print(k, page.inner_text("#nbTitle"), errors, flush=True)
        snap(k + "-places")
        page.click('[data-nb="1"]')
        if page.locator("#nbList button").count():
            transfers = page.locator("#nbList button").filter(has_text="⇄")
            if transfers.count():
                transfers.first.click()
        snap(k + "-routes")
        page.click('[data-nb="2"]')
        lengths = []
        for m in [5, 10, 15]:
            page.click('[data-min="' + str(m) + '"]')
            lengths.append(len(report()["reachable"]))
        assert lengths == sorted(lengths)
        snap(k + "-walk")
        page.click('[data-nb="3"]')
        print(lengths, page.inner_text("#nbResult"), flush=True)
        snap(k + "-event")
        page.click("#nbAdd")
        page.fill("#nbTime", "18:10" if k in ("sel", "nyc") else "20:10")
        page.locator("#nbTime").blur()
        page.click("#nbAdd")
        assert len(report()["agenda"]) == 2
        expect(page.locator("#nbAgenda")).to_contain_text(
            "겹침" if k == "sel" else "Overlap"
        )
        page.locator("#nbAgenda button").first.click()
        page.locator("#nbAgenda button").last.click()
        assert len(report()["agenda"]) == 1
        if page.locator("#nbClose").is_visible():
            page.click("#nbClose")
            snap(k + "-closure")
            r = report()
            assert r["excluded"]
            assert all(
                e["key"] != r["original"]["peak"]["key"] for e in r["flow"]["edges"]
            )
            print("closure", page.inner_text("#nbResult"), flush=True)
        assert page.locator("#cvPanel").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        page.click("#cvOverview")
        expect(page.locator("#cvBrief")).to_be_visible()
    page.goto(base + "?lang=ko#lab/7/12/sel/local/events")
    expect(page.locator("#nbEvent")).to_be_visible()
    page.select_option("#cvCity", "tyo")
    page.wait_for_url("**/tyo/local/events")
    expect(page.locator("#nbEvent")).to_be_visible()
    page.goto(base + "?lang=ja#lab/7/12/tyo/local")
    page.reload()
    expect(page.locator("#nbTitle")).to_have_text("東京都庁 北展望室")
    expect(page.locator("#nbList")).to_contain_text("東京都庁 南展望室")
    # The keyboard stays in the list that is written again after a choice.
    page.locator("#nbList button").nth(2).focus()
    page.keyboard.press("Enter")
    assert page.evaluate(
        "document.activeElement === document.querySelector('#nbList [aria-pressed=true]')"
    )
    page.goto(base + "?lang=ko#lab/7/12/tyo/local/events")
    page.reload()
    expect(page.locator("#nbEvent")).to_be_visible()
    page.click("#civic .themeSwitch")
    snap("light")
    page.click("#cvSun")
    expect(page.locator("#htResult")).to_be_visible()
    assert not errors, errors
    browser.close()

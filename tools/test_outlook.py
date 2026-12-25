"""Exercise the floor study in the published or local build."""

from pathlib import Path
import csv
import json
import os
from playwright.sync_api import sync_playwright

out = Path(".cache/outlook")
out.mkdir(parents=True, exist_ok=True)
base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    b = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if exe and os.uname().sysname == "Darwin" else [],
    )
    page = b.new_page(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
        locale="ko-KR",
    )
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:250]))
    page.on(
        "console", lambda m: errors.append(m.text[:250]) if m.type == "error" else None
    )

    def snap(k):
        page.wait_for_timeout(550)
        page.screenshot(path=out / (k + ".jpg"), quality=96)
        assert not errors, errors

    def change(selector, value):
        page.locator(selector).evaluate(
            '(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',
            value,
        )

    def download(selector, name):
        with page.expect_download() as d:
            page.click(selector)
        d.value.save_as(out / name)

    page.goto(base + "#lab/18/12/sel")
    page.wait_for_selector("#floorChart .selected")
    snap("jamsil")
    assert page.locator("#floorChart button").count() == 37
    download("#report", "study.json")
    download("#floorCsv", "floors.csv")
    study = json.loads((out / "study.json").read_text())
    assert study["selectedFloor"] == 22 and study["matches"][0] == 26
    assert study["overlappingShapes"] > 0
    with (out / "floors.csv").open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    assert (
        len(rows) == 37
        and rows[21]["open_after_pct"] == "59"
        and rows[21]["sun_after_min"] == "345"
    )
    page.locator("#wipe").fill("74")
    assert (
        page.locator("#comparison").evaluate("e=>e.style.getPropertyValue('--edge')")
        == "74%"
    )
    for mode in ["before", "after", "wipe"]:
        page.click('[data-exposure="' + mode + '"]')
        assert page.locator("#comparison").is_visible() == (mode == "wipe")
        if mode != "wipe":
            snap(mode)
    page.click("#firstFit")
    assert page.input_value("#floor") == "26"
    page.click('[data-floor-pick="22"]')
    change("#date", "2026-06-21")
    assert "420 → 420" in page.inner_text(".readings")
    change("#minSun", 720)
    assert not page.locator("#firstFit").count()
    page.click("#editSite")
    change("#h", 160)
    page.click("#importSite")
    assert page.input_value("#studyHeight") == "160"
    page.click('[data-dir="4"]')
    assert page.input_value("#studyHeight") == "160"
    page.click("#ahead")
    assert page.input_value("#studyHeight") == "160"
    page.click("#labTools .themeSwitch")
    page.locator("#work").evaluate("e=>e.scrollTop=0")
    page.set_viewport_size({"width": 390, "height": 844})
    snap("mobile")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    # A key moves a control and keeps it, the panel stays and the result is in view.
    state = """(id) => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const [work, used, held] = ['#work', '#' + id, '#panel .held'].map(box)
      return {
        focus: document.activeElement.id,
        top: document.querySelector('#work').scrollTop,
        seen: held.top >= work.top - 1 && held.bottom <= work.bottom + 1 &&
          (used.top >= held.bottom || used.bottom <= held.top),
      }
    }"""
    for width, height in [(390, 844), (1280, 720)]:
        page.set_viewport_size({"width": width, "height": height})
        for tab, ids in [
            (10, ["h", "w"]),
            (12, ["temp", "store"]),
            (18, ["floor", "studyHeight", "minView"]),
        ]:
            page.click(f'[data-page="{tab}"]')
            for id in ids:
                slider = page.locator("#" + id)
                slider.evaluate("e => e.scrollIntoView({ block: 'center' })")
                slider.focus()
                first, top = float(slider.input_value()), page.evaluate(state, id)["top"]
                for _ in range(3):
                    page.keyboard.press("ArrowLeft")
                now = page.evaluate(state, id)
                step = float(slider.get_attribute("step"))
                assert abs(first - float(slider.input_value()) - 3 * step) < 0.01, (id, first)
                assert now["focus"] == id and now["seen"], (width, id, now)
                assert abs(now["top"] - top) < 1, (width, id, top, now)
        page.locator('[data-dir="5"]').focus()
        page.keyboard.press("Enter")
        assert page.evaluate("document.activeElement.dataset.dir") == "5"
    # The hours stand below the strip of direct sun.
    strip, hours = page.evaluate(
        """() => ['.daily i', '.daily + .tick'].map((s) =>
          document.querySelector(s).getBoundingClientRect()).map((r) => [r.top, r.bottom])"""
    )
    assert hours[0] >= strip[1], (strip, hours)
    # The open page is named in full on a phone, also after a change of language.
    page.set_viewport_size({"width": 320, "height": 640})
    page.click('[data-page="7"]')
    page.click('[data-page="18"]')
    for lang in ["ja", "en", "ko"]:
        page.locator("#labTools .language select").select_option(lang)
        page.wait_for_timeout(200)
        cut = page.evaluate(
            """() => document.querySelector('#labTabs .active').getBoundingClientRect().right -
              document.querySelector('#labTabs').getBoundingClientRect().right"""
        )
        assert cut < 1, (lang, cut)
    page.set_viewport_size({"width": 390, "height": 844})
    page.click('[data-page="7"]')
    assert not page.locator("#comparison").is_visible()
    page.click("#floorStudy")
    page.wait_for_selector("#floorChart .selected")
    assert not errors, errors
    print(
        "PASS 37-floor export, filters, before/after, site edits, theme and mobile layout"
    )
    b.close()

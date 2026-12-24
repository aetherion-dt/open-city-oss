"""Check what a visitor can do after a scenario: place it, or follow the day."""

import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/place")
out.mkdir(exist_ok=True, parents=True)
foreign = dict(
    ko=r"[\u3040-\u30ff]", en=r"[\u3040-\u30ff\uac00-\ud7a3]", ja=r"[\uac00-\ud7a3]"
)


def numbers(text):
    return [float(n.replace(",", "")) for n in re.findall(r"\d[\d,]*\.?\d*", text)]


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
    errors = []

    def visit(size, lang, topic):
        page = browser.new_page(
            viewport=dict(width=size[0], height=size[1]), reduced_motion="reduce"
        )
        page.set_default_timeout(20000)
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.goto(
            f"{base}?lang={lang}#lab/7/12/sel/cinema/studio/guide/{topic}/guided"
        )
        page.click("#fgPath button:last-child")
        expect(page.locator("#fgEdit")).to_be_visible()
        return page

    def seen(page, *ids):
        # Fully inside the window and the panel, without scrolling either.
        for name in ids:
            assert page.evaluate(
                """(id) => {
                  const e = document.querySelector(id), r = e.getBoundingClientRect()
                  const p = e.closest('.wbPanel').getBoundingClientRect()
                  return r.height > 0 && r.top >= p.top && r.bottom <= p.bottom
                    && p.bottom <= innerHeight && r.right <= p.right
                }""",
                name,
            ), name

    def tidy(page, lang, name):
        found = page.evaluate(
            """() => {
              const p = document.querySelector(
                '.impactPanel:not([hidden]), .dayPanel:not([hidden])')
              // Stop names stay as mapped; everything else is translated.
              const words = p.cloneNode(true)
              words.querySelectorAll('select, #dayStops').forEach((e) => e.remove())
              const controls = [...p.querySelectorAll('button, select'),
                document.querySelector('#wbHome')].filter((e) => e.offsetParent)
              return {
                small: controls.filter((e) => e.offsetHeight < 40).map((e) => e.id),
                cut: controls.filter((e) => e.scrollWidth > e.clientWidth + 1)
                  .map((e) => e.id),
                wide: document.documentElement.scrollWidth > innerWidth
                  || p.scrollWidth > p.clientWidth,
                text: words.textContent,
              }
            }"""
        )
        assert not found["small"], (name, found["small"])
        assert not found["cut"], (name, found["cut"])
        assert not found["wide"], name
        assert not re.search(foreign[lang], found["text"]), (name, found["text"])

    for size, lang in [
        ((390, 844), "ko"),
        ((320, 640), "en"),
        ((820, 1180), "ja"),
        ((1440, 900), "ko"),
        ((844, 390), "ja"),
    ]:
        name = f"{size[0]}-{lang}"
        page = visit(size, lang, "heat")
        page.click("#fgEdit")
        panel = page.locator(".impactPanel")
        expect(panel).to_be_visible()
        if size != (844, 390) and size != (320, 640):
            seen(page, "#imTitle", "#imHelp", "#imResult", "#imBefore", "#imAuto")
        else:
            seen(page, "#imTitle", "#imHelp", "#imResult")
        first = page.inner_text("#imResult")
        shape = panel.bounding_box()
        expect(page.locator("#imUndo")).to_be_disabled()
        page.screenshot(path=out / f"place-{name}.jpg", quality=90)
        # Tap a spot on the open part of the model.
        view = page.locator("#wb").bounding_box()
        below = size[0] < 1050 and size[1] > 520
        right = shape["x"] + shape["width"]
        page.mouse.click(
            view["width"] * 0.42 if below else (right + size[0]) / 2,
            shape["y"] * 0.72 if below else size[1] * 0.58,
        )
        expect(page.locator("#imUndo")).to_be_enabled()
        assert page.inner_text("#imResult") != first
        # The answer changes in place: neither the panel nor the page moves.
        assert panel.bounding_box() == shape, (shape, panel.bounding_box())
        page.click("#imUndo")
        assert page.inner_text("#imResult") == first
        for i in range(6):
            page.click(f"#im{i}")
            tidy(page, lang, f"{name} facility {i}")
            rows = page.evaluate(
                """() => Object.fromEntries([...document.querySelectorAll(
                  '#imResult [class]')].map((e) => [e.className, e.innerText]))"""
            )
            if "kept" in rows:
                start, end = numbers(rows["kept"].split("\n")[-1])
                gain = numbers(rows["gain"])[-1]
                loss = numbers(rows["loss"])[-1] if "loss" in rows else 0
                assert start + gain - loss == end, rows
        page.click("#im3")
        page.click("#imFocus")
        page.wait_for_timeout(200)
        page.click("#imFocus")
        page.click("#wbHome")
        expect(page.locator("#fieldLinks")).to_be_visible()
        assert "#lab" not in page.url
        page.close()

        # The event continues with the same visitors at the same hour.
        page = visit(size, lang, "crowd")
        rate = numbers(page.inner_text("#fgBefore"))[-1]
        page.click("#fgEdit")
        expect(page.locator("#dayTime")).to_contain_text("18:30")
        expect(page.locator("#dayCount")).to_have_value("3000")
        assert rate in numbers(page.inner_text("#dayLoad")), (
            rate,
            page.inner_text("#dayLoad"),
        )
        tidy(page, lang, name + " day")
        if size[1] > 640:
            seen(page, "#dayKey", "#dayTime", "#dayPlay", "#dayPhase3", "#dayLoad")
        page.screenshot(path=out / f"day-{name}.jpg", quality=90)
        places = []
        for i in range(4):
            page.click(f"#dayPhase{i}")
            places.append(page.locator("#dayTravel").bounding_box())
        assert all(q == places[0] for q in places), places
        page.click("#dayPhase2")
        switch = page.locator("#dayClosed")
        switch.scroll_into_view_if_needed()
        spot = switch.bounding_box()
        switch.check()
        expect(page.locator("#dayBefore")).not_to_be_empty()
        assert switch.bounding_box() == spot
        page.keyboard.press("Escape")
        expect(page.locator("#fieldLinks")).to_be_visible()
        page.close()
        print(name, "ok", flush=True)
    assert not errors, errors

    # From the studio, the same button returns to the studio.
    page = browser.new_page(
        viewport=dict(width=390, height=844), reduced_motion="reduce"
    )
    page.set_default_timeout(20000)
    page.goto(base + "?lang=ko#lab/7/12/sel/cinema/studio")
    for opener, panel in [("#wbImpact", ".impactPanel"), ("#wbDay", ".dayPanel")]:
        page.click(opener)
        expect(page.locator(panel)).to_be_visible()
        expect(page.locator("#wbHome")).to_contain_text("정책 실험실")
        page.click("#wbHome")
        expect(page.locator(panel)).to_be_hidden()
        expect(page.locator(opener)).to_be_visible()
    browser.close()
print("PASS · facilities and city day after a scenario")

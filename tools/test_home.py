"""Check the first screen: while loading, by language, by width and on the way back."""

import io
import os
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/home")
out.mkdir(exist_ok=True, parents=True)
html = urlopen(base).read()
# The text of the page, then the 3D bundle that makes up most of its size.
cut = html.index(b'id="cityScript"') + 400000
rest = threading.Event()
data = Path(__file__).parent.parent / "data"
served = []
# The way to the other projects: what it says and its full name.
catalogue = {
    "ko": ("← 오픈소스", "에테리온 오픈소스"),
    "en": ("← Open Source", "Aetherion Open Source"),
    "ja": ("← オープンソース", "エテリオンのオープンソース"),
}


class SlowPage(BaseHTTPRequestHandler):
    """Send the start of the page, then wait before sending the remainder."""

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.partition("?")[0]
        served.append(path)
        try:
            if path != "/":
                body = urlopen(base + path[1:]).read()
                self.send_response(200)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            self.wfile.write(html[:cut])
            self.wfile.flush()
            rest.wait(40)
            self.wfile.write(html[cut:])
        except OSError:
            pass


server = ThreadingHTTPServer(("127.0.0.1", 0), SlowPage)
threading.Thread(target=server.serve_forever, daemon=True).start()
slow = f"http://127.0.0.1:{server.server_port}/"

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

    def visit(width=390, height=844, locale="ko-KR", script=None):
        page = browser.new_page(
            viewport=dict(width=width, height=height),
            reduced_motion="reduce",
            locale=locale,
            has_touch=width < 1000,
        )
        page.set_default_timeout(16000)
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        if script:
            page.add_init_script(script)
        return page

    # Readable and usable before the bundle has arrived.
    page = visit()
    page.goto(slow, wait_until="commit")
    expect(page.locator("#hmAsk")).to_have_text("무엇을 바꿔 볼까요?")
    expect(page.locator("#fieldLinks a").first).to_be_visible()
    expect(page.locator("#oc-state")).to_contain_text("내려받는 중")
    expect(page.locator("#oc-share")).to_contain_text(re.compile(r"^\d+%$"))
    share = int(page.inner_text("#oc-share")[:-1])
    assert 0 < share < 40, share
    assert page.evaluate("typeof window.__THREE__") == "undefined"
    page.screenshot(path=out / "loading.jpg", quality=90)
    page.select_option("#homeDistrict", "tyo")
    page.click("#fieldLinks a:nth-child(2)")
    # The same download goes on, and the page says what is about to open.
    expect(page.locator("#oc-plan h2")).to_have_text("빗물 저류조 설치하기")
    expect(page.locator("#oc-plan li")).to_have_count(4)
    expect(page.locator("#oc-plan small")).to_have_text("도쿄 · 신주쿠")
    page.screenshot(path=out / "chosen.jpg", quality=90)
    rest.set()
    expect(page.locator("#fgName")).to_contain_text("저류조", timeout=60000)
    assert "/tyo/cinema/studio/guide/flood" in page.url
    assert served.count("/") == 1, served
    # Back on the first screen the district is still the chosen one.
    page.keyboard.press("Escape")
    expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
    expect(page.locator("#homeDistrict")).to_have_value("tyo")
    expect(page.locator("#boot")).to_be_hidden(timeout=40000)
    assert page.locator("#welcome [data-area]").evaluate_all(
        "links => links.every((a) => a.hash.includes('/tyo/'))"
    )
    # Space scrolls the page as on any other site.
    page.keyboard.press("Space")
    page.wait_for_timeout(300)
    expect(page.locator("#fieldLinks")).to_be_visible()
    page.close()

    # On a PC a still picture of the opening view stands in for the 3D scene.
    # The scene takes over at the same place, and no text or button moves.
    assert (data / "home-still.webp").stat().st_size <= 40 * 1024
    for lang, loading, ready in [
        ("ko", "3D 화면을 불러오는 중", "배경 · 두바이"),
        ("en", "the 3D view is loading", "Background · 3D model"),
        ("ja", "3D画面を読み込み中", "背景 · ドバイ"),
    ]:
        rest.clear()
        page = visit(1440, 900)
        page.goto(slow + "?lang=" + lang, wait_until="commit")
        still = page.locator("#hmStill")
        caption = page.locator(".hmScene")
        expect(still).to_have_css("background-image", re.compile("image/webp"))
        expect(caption).to_contain_text(loading)
        boxes = """() => ['.hmScene', '#welcome h1', '#fieldLinks'].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect()
          return [r.right, r.bottom, r.height]
        })"""
        # The strip with the progress leaves the picture and its text free.
        strip = page.locator("#boot").bounding_box()
        assert strip["x"] + strip["width"] <= caption.bounding_box()["x"], strip
        page.wait_for_timeout(300)
        places = page.evaluate(boxes)
        before = page.screenshot(path=out / f"still-{lang}.png")
        rest.set()
        expect(still).to_have_class("gone", timeout=60000)
        expect(caption).to_contain_text(ready)
        expect(page.locator("#boot")).to_be_hidden(timeout=40000)
        page.wait_for_timeout(700)
        after = page.screenshot(path=out / f"scene-{lang}.png")
        assert page.evaluate(boxes) == places
        page.close()
        first, second = (
            Image.open(io.BytesIO(shot)).convert("L").crop((690, 70, 1430, 820))
            for shot in (before, after)
        )
        inside = (12, 12, first.width - 12, first.height - 12)
        gaps = {
            (x, y): ImageStat.Stat(
                ImageChops.difference(
                    first.crop(inside), ImageChops.offset(second, x, y).crop(inside)
                )
            ).mean[0]
            for x in (-8, -4, 0, 4, 8)
            for y in (-8, -4, 0, 4, 8)
        }
        assert min(gaps, key=gaps.get) == (0, 0) and gaps[0, 0] < 10, gaps

    # The browser language decides first, then the visitor's own choice.
    for locale, title in [
        ("ja-JP", "何を変えてみますか？"),
        ("en-GB", "What would you like to change?"),
        ("fr-FR", "What would you like to change?"),
    ]:
        page = visit(locale=locale)
        page.goto(base)
        expect(page.locator("#hmAsk")).to_have_text(title)
        page.close()
    page = visit(locale="ja-JP")
    page.goto(base)
    page.select_option("#homeLanguage", "ko")
    page.goto("about:blank")
    page.goto(base)
    expect(page.locator("#hmAsk")).to_have_text("무엇을 바꿔 볼까요?")
    page.goto("about:blank")
    page.goto(base + "?lang=en")
    expect(page.locator("#hmAsk")).to_have_text("What would you like to change?")
    page.close()

    # Without WebGL 2 the page explains itself instead of waiting forever.
    page = visit(
        script="""const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
          return kind === 'webgl2' ? null : get.call(this, kind, ...rest)
        }"""
    )
    page.goto(base + "#lab/7/12/sel/cinema/studio/guide/heat/guided")
    expect(page.locator("#boot.oc-error")).to_be_visible()
    expect(page.locator("#oc-state")).to_contain_text("3D")
    expect(page.locator("#oc-slow button")).to_be_visible()
    page.screenshot(path=out / "unsupported.jpg", quality=90)
    page.close()
    errors[:] = [e for e in errors if "No WebGL 2" not in e]

    # One column of aligned controls at every width, with nothing cut off.
    for width, height in [(320, 640), (390, 844), (820, 1180), (1440, 900)]:
        page = visit(width, height)
        for lang in ["ko", "en", "ja"]:
            page.goto(base + "?lang=" + lang)
            expect(page.locator("#boot")).to_be_hidden(timeout=40000)
            page.evaluate("document.fonts.ready")
            assert page.evaluate("document.documentElement.scrollWidth") <= width
            assert page.locator("#welcome").evaluate("e => e.scrollWidth") <= width
            label, name = catalogue[lang]
            catalog = page.get_by_role("link", name=name, exact=True)
            expect(catalog).to_have_text(label)
            expect(catalog).to_have_attribute(
                "href", f"https://labs.atrn.ai/?lang={lang}"
            )
            assert page.locator('a[href="https://atrn.ai/"]:visible').count() == 1
            spans = page.locator("#journey header :is(a, select, button)").evaluate_all(
                """items => items.filter((e) => e.checkVisibility())
                     .map((e) => e.getBoundingClientRect())
                     .map((r) => [r.left, r.right])"""
            )
            assert spans[0][0] >= 0 and spans[-1][1] <= width, (width, lang, spans)
            for left, right in zip(spans, spans[1:]):
                assert left[1] <= right[0] + 0.5, (width, lang, spans)
            for group in page.locator(".hmMore summary").all():
                group.click()
                small = page.evaluate(
                    """() => [...document.querySelectorAll(
                         '#welcome :is(a, button, select, summary), #journey header :is(a, button, select)')]
                       .filter((e) => e.checkVisibility({ visibilityProperty: true }))
                       .filter((e) => !e.closest('.hmFoot'))
                       .map((e) => [e.textContent.trim().slice(0, 24), e.getBoundingClientRect()])
                       .filter(([, r]) => r.height < 40 || r.left < 0 || r.right > innerWidth)
                       .map(([name, r]) => [name, r.left, r.right, r.height])"""
                )
                assert not small, (width, lang, small)
            page.screenshot(path=out / f"{lang}-{width}.jpg", quality=90)
        page.close()
    assert not errors, errors
    browser.close()
server.shutdown()
print("PASS first screen while loading, languages, early choice, widths and errors")

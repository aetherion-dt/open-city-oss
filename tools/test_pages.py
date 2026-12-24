"""Check every page opened from the first screen: way home, sizes, fit and contrast."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/pages")
out.mkdir(exist_ok=True, parents=True)
back = {"ko": "← 처음으로", "en": "← Home", "ja": "← 最初へ"}
# Where the way home is on each kind of page.
pages = {
    "lab/7/12/sel/citizen": ".cvHome",
    "lab/7/12/sel/response": ".cvHome",
    "lab/7/12/sel/citizen/manage": ".cvHome",
    "lab/7/12/sel/citizen/field": ".cvHome",
    "lab/7/12/sel/local": ".cvHome",
    "lab/7/12/sel/policy": ".cvHome",
    "lab/7/12/sel/heat": ".cvHome",
    "lab/7/12/sel/cinema/sky": "#ccHome",
    "lab/7/12/sel/cinema/studio": "#wbTop",
    "lab": "#labHome",
    "lab/18/12/sel": "#labHome",
    "dubai": ".hmBack",
}
measure = """() => {
  const seen = (e) => {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      return null
    const r = e.getBoundingClientRect()
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight
      ? r
      : null
  }
  const scrolls = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement)
      if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true
    return false
  }
  const name = (e) => (e.id || e.className || e.tagName) + ' ' +
    e.textContent.trim().slice(0, 20)
  const low = [], cut = [], small = []
  for (const e of document.querySelectorAll('button, select, summary')) {
    const r = seen(e)
    if (!r) continue
    if (r.height < 39.5) low.push(name(e) + ' ' + r.height.toFixed(0))
    if ((r.right > innerWidth + 1 || r.left < -1) && !scrolls(e))
      cut.push(name(e) + ' ' + r.left.toFixed(0) + '-' + r.right.toFixed(0))
  }
  const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (text.nextNode()) {
    const e = text.currentNode.parentElement
    if (!text.currentNode.textContent.trim() || !seen(e)) continue
    if (parseFloat(getComputedStyle(e).fontSize) < 12) small.push(name(e))
  }
  return { low, cut, small, wide: document.documentElement.scrollWidth - innerWidth }
}"""
contrast = """(selector) => {
  const parts = (c) => c.match(/[\\d.]+/g).map(Number)
  const light = (c) => {
    const f = (v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const e = document.querySelector(selector)
  let p = e, back
  do {
    back = parts(getComputedStyle(p).backgroundColor)
    p = p.parentElement
  } while (back.length > 3 && back[3] < 0.9)
  const [a, b] = [light(parts(getComputedStyle(e).color)), light(back)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}"""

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
    errors, faults = [], []

    def visit(path, width, height, lang, scheme="dark"):
        page = browser.new_page(
            viewport=dict(width=width, height=height),
            reduced_motion="reduce",
        )
        page.add_init_script(
            f"localStorage.setItem('aetherion.dubai.theme', '{scheme}')"
        )
        page.set_default_timeout(20000)
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.goto(f"{base}?lang={lang}#{path}")
        expect(page.locator("#boot")).to_be_hidden(timeout=40000)
        page.wait_for_timeout(500)
        return page

    for width, height, lang in [
        (320, 700, "en"),
        (390, 844, "ko"),
        (820, 1180, "ja"),
        (1440, 900, "ko"),
    ]:
        for path, home in pages.items():
            page = visit(path, width, height, lang)
            where = f"{width} {lang} {path}"
            found = page.evaluate(measure)
            for key in ("low", "cut", "small"):
                if found[key]:
                    faults.append((where, key, found[key][:5]))
            if found["wide"] > 0:
                faults.append((where, "wide", found["wide"]))
            link = page.locator(home).first
            if not link.count() or not link.is_visible():
                faults.append((where, "no way home", home))
            elif link.inner_text().strip() != back[lang]:
                faults.append((where, "way home reads", link.inner_text()))
            elif width == 390:
                link.click()
                expect(page.locator("#fieldLinks")).to_be_visible(timeout=40000)
            page.close()

    # Results and legends stay readable on the light theme.
    for path, item in [
        ("lab/18/12/sel", "#floorReport"),
        ("lab/7/12/sel/heat", "#htResult b"),
        ("lab/7/12/sel/citizen", "#cvKey b:last-of-type"),
    ]:
        page = visit(path, 390, 844, "ko", "light")
        ratio = page.evaluate(contrast, item)
        if ratio < 4.5:
            faults.append((path, item, round(ratio, 2)))
        page.close()

    for fault in faults:
        print(*fault)
    assert not faults, f"{len(faults)} faults"
    assert not errors, errors
    browser.close()
print("pages opened from the first screen: way home, sizes, fit and contrast")

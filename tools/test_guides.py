"""Use the five guides and check that the panel stays where it is.

The sentence that says what to do comes first. The panel, the way home and the
buttons at the bottom may not move by more than 2 px when a step changes, and the
controls and their result are in view together, on a phone and on a PC. On the
smallest phone and on a phone held sideways the panel may scroll to a control.
The keyboard starts in the panel and never reaches the map page underneath. What
was placed is visible at once and is still there after a reload.

    python3 tools/test_guides.py 390x844 ja
"""

import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/") + "/"
out = Path(".cache/guides")
out.mkdir(exist_ok=True, parents=True)
sizes = [a for a in sys.argv[1:] if "x" in a] or [
    "1440x900",
    "390x844",
    "320x640",
    "844x390",
]
languages = [a for a in sys.argv[1:] if "x" not in a] or ["ko", "en", "ja"]


def tool(n):
    return f"#dsTools button:nth-child({n})"


def spot(n):
    return f"#streetPins button:nth-child({n})"


# Path, buttons that keep their place, controls with their result, steps.
guides = {
    "": (
        ["#resBack", "#resAuto", "#resNext", "#resBefore", "#resAfter"],
        ["#resBar", "#resBefore", "#resAfter", "#resWho", "#resTrip"],
        ["#resNext"] * 3 + ["#resBefore", "#resAfter", "#resNext", "#resBack"],
    ),
    "/day": (
        ["#lfBack", "#lfPlay", "#lfNext", "#lfBefore", "#lfAfter", "#lfMetric"],
        ["#lfSteps", "#lfMetric", "#lfBefore", "#lfAfter", "#lfPerson"],
        ["#lfNext"] * 3 + ["#lfBefore", "#lfAfter", "#lfBack"],
    ),
    "/mission": (
        ["#msReset", "#msPlay", "#msFinish", "#msShade", "#msSpread", "#msBase"],
        ["#msShade", "#msSun", "#msSpread", "#msRate", "#msBase", "#msPlan"],
        ["#msShade", "#msSpread", "#msBase", "#msPlan", "#msRoad", "#msReset"],
    ),
    "/build": (
        [".gdBack", "#dsPlay", "#dsNext", "#dsPerson"],
        [".gdBox", "#dsPerson"],
        [tool(5), spot(2), tool(1), spot(2), tool(4), spot(1), "#dsMove", spot(1)]
        + ["#dsNext"] * 4,
    ),
    "/district": (
        [".gdSide", ".fgFoot .fgMain", "#bgTabs"],
        ["#bgTabs", ".gdBox"],
        [
            "#bgTools button:nth-child(2)",
            "#bgApply",
            "#bgWalk",
            "#bgReturn",
            "#bgTabs button:nth-child(2)",
            "#bgVote",
            "#bgTabs button:nth-child(1)",
        ],
    ),
}
measure = """([steady, together]) => {
  const panel = document.querySelector('#wb .gd:not([hidden])')
  const body = panel.querySelector('.fgBody')
  const task = body.firstElementChild
  const box = (e) => {
    const r = e.getBoundingClientRect()
    const down = body.contains(e) ? body.scrollTop : 0
    return [r.left, r.top + down, r.right, r.bottom + down]
  }
  const view = body.getBoundingClientRect()
  const places = { panel: box(panel), home: box(document.querySelector('#wbHome')) }
  for (const s of steady) places[s] = box(panel.querySelector(s))
  return {
    places,
    first: task.matches('.gdTask') && task.firstElementChild.tagName === 'H2',
    task: task.firstElementChild.textContent.trim(),
    top: box(task.firstElementChild).slice(0, 2),
    lines: Math.round(
      task.firstElementChild.offsetHeight /
        parseFloat(getComputedStyle(task.firstElementChild).lineHeight),
    ),
    scrolled: body.scrollTop,
    hidden: together.filter((s) => {
      const r = panel.querySelector(s).getBoundingClientRect()
      return r.top < view.top - 1 || r.bottom > view.bottom + 1
    }),
    cut: [...panel.querySelectorAll('button, select, h2')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => e.id + ' ' + e.textContent.trim().slice(0, 24)),
    inside:
      panel.querySelector('.gdAt b').getBoundingClientRect().right <=
      panel.getBoundingClientRect().right - 8,
    covered: [...document.querySelectorAll('#streetPins button')]
      .filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => {
        const [left, top, right, bottom] = box(e)
        const x = (left + right) / 2
        return document.elementFromPoint(x, (top + bottom) / 2) !== e
      })
      .map((e) => e.textContent.trim()),
    page: document.documentElement.scrollWidth - innerWidth,
  }
}"""

# Where the keyboard is, and whether something else lies on top of it.
focused = """() => {
  const e = document.activeElement
  if (e === document.body) return null
  const r = e.getBoundingClientRect()
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  return { panel: !!e.closest('.resident'), open: !!top && e.contains(top), id: e.id }
}"""
# The map credit fits the screen and no marker of the street lies on it.
credit = """() => {
  const box = (e) => e.getBoundingClientRect()
  const line = box(document.querySelector('.ccCredit'))
  const free = [...document.querySelectorAll('#streetPins button')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }))
    .every((e) => box(e).bottom <= line.top || box(e).left >= line.right || box(e).right <= line.left)
  return line.left >= 0 && line.right <= innerWidth && free
}"""
# Path, how to place something, the result and the points spent.
placing = {
    "/build": ([spot(1)], "#dsResults div:nth-child(2)", "10 / 40 pt"),
    "/district": (
        ["#bgTools button:nth-child(3)", "#bgApply"],
        "#bgMetrics",
        "15 / 80 pt",
    ),
}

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
    for size in sizes:
        width, height = map(int, size.split("x"))
        page = browser.new_page(
            viewport=dict(width=width, height=height),
            has_touch=width < 1000,
            is_mobile=width < 1000,
            reduced_motion="reduce",
        )
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        whole = height > 700
        for lang in languages:
            for path, (steady, together, steps) in guides.items():
                name = f"{path[1:] or 'walk'}-{lang}-{width}"
                page.goto("about:blank")
                page.goto(
                    f"{base}?lang={lang}#lab/7/12/sel/cinema/studio/guide{path}"
                )
                page.wait_for_selector("#wbHome", timeout=60000)
                page.wait_for_selector("#boot", state="hidden", timeout=60000)
                page.wait_for_timeout(500)
                assert page.evaluate(focused)["panel"], (name, "keyboard elsewhere")
                for _ in range(4):
                    page.keyboard.press("Tab")
                    at = page.evaluate(focused)
                    assert at and at["panel"], (name, "keyboard left the panel", at)
                assert page.locator(".cvHead").evaluate("e => e.inert"), name
                assert page.evaluate(credit), (name, "map credit cut or covered")
                page.locator(".resident:not([hidden]) .fgBody").evaluate(
                    "e => (e.scrollTop = 0)"
                )
                start = page.evaluate(measure, [steady, together])
                page.screenshot(path=out / f"{name}.jpg", quality=88)
                tasks = [start["task"]]
                for number, step in enumerate([None, *steps]):
                    if step:
                        page.click(step)
                        page.wait_for_timeout(260)
                    now = page.evaluate(measure, [steady, together])
                    at = (name, number, step)
                    assert now["first"] and now["task"], (at, "no task on top")
                    assert now["lines"] == 1, (at, now["task"])
                    assert not now["cut"], (at, now["cut"])
                    assert not now["covered"], (at, "covered", now["covered"])
                    assert now["inside"], (at, "the step or the score is cut off")
                    assert now["page"] <= 0, at
                    if whole:
                        assert not now["hidden"], (at, "out of view", now["hidden"])
                        assert now["scrolled"] == 0, at
                    assert now["top"] == start["top"], (at, now["top"], start["top"])
                    for part, box in now["places"].items():
                        gap = max(
                            abs(a - b) for a, b in zip(box, start["places"][part])
                        )
                        assert gap <= 2, (at, part, start["places"][part], box)
                    tasks.append(now["task"])
                page.screenshot(path=out / f"{name}-end.jpg", quality=88)
                assert len(set(tasks)) > 1, (name, "the task never changes")
                if path in placing:
                    actions, result, spent = placing[path]
                    page.goto("about:blank")
                    page.goto(
                        f"{base}?lang={lang}#lab/7/12/sel/cinema/studio/guide{path}"
                    )
                    page.wait_for_selector("#boot", state="hidden", timeout=60000)
                    page.wait_for_timeout(500)
                    for action in actions:
                        page.click(action)
                        page.wait_for_timeout(260)
                    seen = page.locator(result).evaluate(
                        """(e) => {
                          const r = e.getBoundingClientRect()
                          const v = e.closest('.fgBody').getBoundingClientRect()
                          return r.top >= v.top - 1 && r.bottom <= v.bottom + 1
                        }"""
                    )
                    assert seen, (name, "the result of placing is out of view")
                    page.reload()
                    page.wait_for_selector("#boot", state="hidden", timeout=60000)
                    page.wait_for_timeout(500)
                    score = page.locator(".resident:not([hidden]) .gdAt > b")
                    assert score.inner_text() == spent, (name, "lost after a reload")
                assert not errors, (name, errors)
                print("PASS", name, flush=True)
        # The plans after the mission keep the way home and quiet empty bars.
        page.goto("about:blank")
        page.goto(
            f"{base}?lang={languages[0]}#lab/7/12/sel/cinema/studio/guide/mission"
        )
        page.wait_for_selector("#boot", state="hidden", timeout=60000)
        for button in ["#msShade", "#msSpread", "#msFinish"]:
            page.click(button)
        page.wait_for_selector("#pfFindings meter")
        bar = page.locator(".pfBar meter").first
        assert bar.evaluate("e => getComputedStyle(e).appearance") == "none"
        page.click("#wbHome")
        page.wait_for_selector("#fieldLinks", timeout=40000)
        assert "#lab" not in page.url
        print("PASS plans", size, flush=True)
        page.close()
    browser.close()

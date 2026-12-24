"""Open every screen in Korean, English and Japanese.

Every text on the page counts: labels, menus, names for screen readers and the
words drawn on a canvas. No language may show up inside another. Names of places
and products, units and codes are allowed.

    python3 tools/test_tongues.py ja heat flood
"""

import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/").rstrip("/")
data = Path(__file__).parent.parent / "data"
hangul = "[가-힣]"
kana = "[ぁ-んァ-ヺ]"

# Names from the map data keep the language they were recorded in.
names = {
    "OpenStreetMap contributors",
    "Marina Bay",
    "MET Norway",
    "Marina Bay Sands Tower 2",
    "Downtown",
    "Dubai",
    "DUBAI",
    "UNITED ARAB EMIRATES",
    "URBAN ATLAS",
    "OpenFreeMap",
    "OpenMapTiles",
    "openstreetmap.org/copyright",
    "OPENSTREETMAP CONTRIBUTORS",
    "THREE.JS · MIT",
    "ToNameOrNotToName",
    "7777777kz",
    "Photo ©",
    "PHOTO /",
    "Lab 04",
    "CC BY",
    "A JavaScript library for interactive maps",
    "English",
    "한국어",
    "日本語",
}
for city, area in json.loads((data / "civic.json").read_text("utf-8")).items():
    names.update(n for p in area["places"] for n in p[3:5] if n)
    shapes = json.loads((data / f"{city}.json").read_text("utf-8"))
    # A building with a Korean name has a translation in src/buildings.js.
    named = [" ".join(b[1].split()) for b in shapes["map"]["b"] if b[1]]
    names.update(n for n in named if not re.search(hangul, n))
places = json.loads((data / "neighborhood.json").read_text("utf-8"))
for area in places.values():
    for p in [*area["spots"], *area["stops"].values()]:
        names.update(n for n in (p.get("name"), p.get("en")) if n)
# The sample building has its own names of floors, parts and properties.
for part in json.loads((data / "bim.json").read_text("utf-8"))["objects"]:
    names.update([part["guid"], part["label"], part["kind"], part["floor"]])
    names.update(part["props"])
names.discard("on")
known = re.compile(
    "|".join(re.escape(n) for n in sorted(names, key=len, reverse=True) if len(n) > 1)
    # Small headings in capital letters are the same in every language.
    + "|(?<=/ )[A-Z][A-Z ]+$"
)

# Words that are the same in every language.
shared = set(
    """a b c d e g h i j k l m n o p s t u v w x y z ab ko en ja am pm km mm cm
    json pdf osm odbl usgs mapzen copernicus landsat nasa noaa gps ip html png
    webm mp4 csv url id pt ha utc gmt kst jst sgt edt est nw ne sw se
    openstreetmap open city aetherion osrm github way node kt kddi ns
    datakorea ndvi cityjson xml openfreemap overpass leaflet aws places
    crs mb mw mwh kwh fps px rmse sec f pp min bim ifc ifc4 cc cc0 dxb
    d mp esc""".split()
)
# Read every text that is on the page, with the strings drawn on a canvas.
hook = """() => {
  const seen = (window.__drawn = new Set())
  for (const kind of ['fillText', 'strokeText']) {
    const draw = CanvasRenderingContext2D.prototype[kind]
    CanvasRenderingContext2D.prototype[kind] = function (text, ...rest) {
      if (this.canvas.isConnected) seen.add(String(text))
      return draw.call(this, text, ...rest)
    }
  }
}"""
read = """() => {
  const out = new Set()
  const add = (v) => v && v.trim() && out.add(v.trim().replace(/\\s+/g, ' '))
  const open = (e) => e.checkVisibility({ visibilityProperty: true })
  add(document.title)
  // Nothing behind an open window is read. Search results are recorded names.
  const front = [...document.querySelectorAll('dialog[open]')].pop()
  for (const e of (front || document.body).querySelectorAll('*')) {
    if (e.closest('script,style,noscript,#placeResults')) continue
    if (e.tagName === 'OPTION' ? !open(e.closest('select')) : !open(e)) continue
    for (const k of ['aria-label', 'title', 'placeholder', 'alt'])
      add(e.getAttribute(k))
    for (const n of e.childNodes) if (n.nodeType === 3) add(n.data)
  }
  for (const v of window.__drawn) add(v)
  window.__drawn.clear()
  return [...out]
}"""


def mixed(language, text):
    """Say what does not belong to the language, or return nothing."""
    rest = known.sub(" ", text)
    if language != "ko" and re.search(hangul, rest):
        return "Korean"
    if language != "ja" and re.search(kana, rest):
        return "Japanese"
    if language == "en":
        return "Chinese characters" if re.search("[一-龥]", rest) else None
    words = [w for w in re.findall("[A-Za-z]+", rest) if w.lower() not in shared]
    return "English" if words else None


guide = "/cinema/studio/guide"
views = {
    "walk": (guide, ["#resNext"] * 4),
    "day": (guide + "/day", ["#lfNext"] * 6),
    "mission": (guide + "/mission", ["#msShade", "#msSpread", "#msRoad"]),
    "street": (
        guide + "/build",
        ["#dsTools button", "#streetPins button", "#dsNext", "#dsNext", "#dsCompare"],
    ),
    "neighborhood": (
        guide + "/district",
        ["#bgTools button:nth-child(2)", "#bgApply", "#bgTabs button + button"]
        + ["#bgVote"],
    ),
    "lab": ("/cinema/studio", ["#wbTab1", "#wbTab2", "#wbCompare", "#wbShow"]),
    "equity": ("/cinema/studio", ["#wbAccess"]),
    "links": ("/cinema/studio", ["#wbDistrict"]),
    "files": ("/cinema/studio", ["#wbFiles"]),
    "feedback": ("/cinema/studio", ["#wbResponses"]),
    "rank": ("/cinema/studio", ["#wbRank"]),
    "replay": ("/cinema/studio", ["#wbReplay"]),
    "edits": ("/cinema/studio", ["#wbImpact"]),
    "city day": ("/cinema/studio", ["#wbDay"]),
    "mix": ("/cinema/studio/mix", []),
    "plans": ("/cinema/studio/mix/compare", ["#pfGoal1", "#pfGoal2", "#pfRisk"]),
    "flight": ("/cinema/sky", []),
    "resident": ("/citizen", ["#screenPlay", "[data-alternative]"]),
    "planner": ("/planner", []),
    "response": ("/response", []),
    "local": ("/local", ['[data-nb="1"]', '[data-nb="2"]', '[data-nb="3"]']),
    "explore": ("/civic", []),
    "policy": ("/policy", ["#cvSuggest", "#cvCool", "#cvSuggest", "#cvBefore"]),
    "heat": (
        "/heat",
        [f'[data-heat="{k}"]' for k in ("daily", "lst", "ndvi", "gap", "walk")]
        + ["#htDemo"],
    ),
    "flood": ("/flood", [f'[data-step="{n}"]' for n in (1, 2, 3)]),
    "review": ("/citizen/manage", ["[data-pick]", "#rrSpread summary"]),
    "field": ("/citizen/field", ["#rrNext"]),
    "cities": ("#atlas", ["#mapLoad", "#returnCities"]),
    "search": ("#atlas", ["#atlasPlaces", "#savedTab"]),
    "study": (
        "#lab/7/12/sin",
        [f'[data-page="{n}"]' for n in (8, 9, 10, 11, 12, 18)] + ["#floorReport"],
    ),
    "study in Seoul": ("#lab/7/22/sel", ["[data-page='8']", "[data-page='18']"]),
    "study in Tokyo": ("#lab/7/12/tyo", ["[data-page='8']", "[data-page='11']"]),
    "hills": ("#lab/7/12/sf", ["#hillFlight"]),
    "photo": ("#lab/7/12/sin/photo", ["#takeExport"]),
    "photos": ("#lab/7/12/sin/views", []),
    "alignment": ("#lab/7/12/sin/verify", []),
    "tour": ("#dubai", ["#explore", "#evidence", "#places button", "#info"]),
    "tour photos": ("#views", []),
    "tour alignment": ("#alignment", []),
    "office": ("?role=desk", []),
    "owner": ("?role=owner", []),
    "staff": ("?role=staff", ["#cpSave"]),
    "check": ("?role=field", []),
    "guest": ("?role=guest&to=hall", ["#cpGo", "#cpGo"]),
    "large site": ("?role=desk&scale=100", []),
    "large check": ("?role=field&scale=100", []),
    "visitor": ("visit.html?to=studio", ["#cpGo", "#cpGo"]),
    "no destination": ("visit.html?to=nowhere", []),
}
languages = [a for a in sys.argv[1:] if a in ("ko", "en", "ja")] or ["ko", "en", "ja"]
chosen = [a for a in sys.argv[1:] if a in views] or list(views)

with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or next(
        (Path.home() / "Library/Caches/ms-playwright").glob(
            "chromium_headless_shell-*/*/chrome-headless-shell"
        ),
        None,
    )
    browser = p.chromium.launch(
        executable_path=exe,
        args=["--use-angle=metal"] if sys.platform == "darwin" else [],
    )
    wrong = []
    for language in languages:
        for name in chosen:
            path, steps = views[name]
            page = browser.new_page(
                viewport=dict(width=1440, height=900), reduced_motion="reduce"
            )
            page.set_default_timeout(20000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)[:200]))
            page.add_init_script(f"({hook})()")
            page.route(re.compile("^https:"), lambda route: route.abort())
            file, _, query = path.partition("?")
            if query:
                address = f"{file}?lang={language}&{query}"
            else:
                view = path if path[0] == "#" else "#lab/7/12/sel" + path
                address = f"?lang={language}{view}"
            page.goto(f"{base}/{address}")
            page.wait_for_selector("#boot", state="hidden", timeout=60000)
            page.wait_for_timeout(700)
            seen = set()
            for step in [None, *steps]:
                if step:
                    page.locator(step).first.click()
                    page.wait_for_timeout(300)
                page.evaluate(
                    "document.querySelectorAll('details').forEach((e) => (e.open = true))"
                )
                seen.update(page.evaluate(read))
            assert len(seen) > 8, (language, name, seen)
            assert not errors, (language, name, errors)
            page.close()
            found = sorted((mixed(language, t), t[:160]) for t in seen if mixed(language, t))
            wrong += [(language, name, *f) for f in found]
            print(language, name, len(seen), "texts", found or "", flush=True)
    browser.close()
assert not wrong, f"{len(wrong)} texts in another language"
print("PASS", len(chosen), "views in", ", ".join(languages))

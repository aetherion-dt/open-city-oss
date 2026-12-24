"""Browser checks for local presets and a deterministic map selection."""

from pathlib import Path
from playwright.sync_api import sync_playwright
from steps import press
import os, json

base = os.getenv("STUDIO_URL", "http://127.0.0.1:8358/")
out = Path(".cache/ui13")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM_SHELL")
        or str(
            next(
                (Path.home() / "Library/Caches/ms-playwright").glob(
                    "chromium_headless_shell-*/*/chrome-headless-shell"
                )
            )
        ),
        args=["--use-angle=metal"],
    )
    page = b.new_page(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
        locale="ko-KR",
    )
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None
    )

    def snap(name):
        page.wait_for_timeout(650)
        page.screenshot(path=out / (name + ".jpg"), quality=92)
        print(name, page.url, errors[:2], flush=True)

    page.goto(base + "#atlas")
    snap("atlas")
    for key in ["sel", "nyc", "tyo", "sin", "dxb"]:
        page.click('[data-city="' + key + '"]')
        page.wait_for_selector("#floor")
        snap(key)
        if key != "dxb":
            page.click("#setA")
            page.click("#setB")
        for i in range(8, 13):
            page.click('[data-page="' + str(i) + '"]')
            page.wait_for_selector('#labTabs button.active[data-page="' + str(i) + '"]')
            assert "NaN" not in page.inner_text("#lab")
            if i == 9:
                snap(key + "-sun")
        page.click("#openAtlas")
        assert not errors, errors
    page.route(
        "https://tile.openstreetmap.org/**",
        lambda r: r.fulfill(path="data/ground.jpg", content_type="image/jpeg"),
    )
    page.click("#mapLoad")

    def fixture(r):
        features = []
        for i in range(3):
            features.append(
                dict(
                    id=i + 1,
                    tags={
                        "building": "yes",
                        "height": "40",
                        "name": "Sample " + str(i),
                    },
                    geometry=[
                        dict(
                            lat=25.1972 + y * 0.0005, lon=55.2744 + (x + i * 2) * 0.0005
                        )
                        for x, y in [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]
                    ],
                )
            )
        r.fulfill(
            json={"elements": features}, headers={"access-control-allow-origin": "*"}
        )

    page.route(
        "https://tiles.openfreemap.org/**",
        lambda r: r.fulfill(
            json={"tiles": []}, headers={"access-control-allow-origin": "*"}
        ),
    )
    page.route("https://overpass-api.de/**", fixture)
    page.route(
        "https://s3.amazonaws.com/elevation-tiles-prod/**",
        lambda r: r.fulfill(
            status=200, body=b"", headers={"access-control-allow-origin": "*"}
        ),
    )
    page.click("#generate")
    page.wait_for_selector("#floor")
    snap("custom")
    assert "custom" in page.url and "Sample" in page.inner_text("#panel")
    assert "고도 자료 미지원" in page.inner_text("#panel")
    page.click("#floorStudy")
    page.wait_for_selector("#floorChart .selected")
    assert page.locator("#floorChart button").count() >= 1
    assert not errors, errors
    page.click("#openAtlas")
    page.click("#extract summary")
    page.fill("#fileZone", "9")
    xml = '<osm><bounds minlat="37.50" minlon="127" maxlat="37.51" maxlon="127.01"/>'
    for i in range(2):
        for j, (x, y) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
            xml += f'<node id="{4 * i + j}" lat="{37.504 + y * 0.001}" lon="{127.001 + (x + 2 * i) * 0.001}"/>'
        xml += (
            f'<way id="{i + 1}">'
            + "".join(f'<nd ref="{4 * i + j}"/>' for j in [0, 1, 2, 3, 0])
            + '<tag k="building" v="yes"/><tag k="name" v="Local XML"/><tag k="addr:street" v="Example Road"/><tag k="addr:housenumber" v="71"/></way>'
        )
    page.set_input_files(
        "#osmFile",
        {
            "name": "test.osm",
            "mimeType": "application/xml",
            "buffer": (xml + "</osm>").encode(),
        },
    )
    page.get_by_text("Local XML", exact=True).first.wait_for(state="attached")
    assert not errors, errors
    page.click("#findPlace")
    page.fill("#placeQuery", "71 Example Road")
    assert page.locator("#placeResults button").count() == 2
    page.click("#placeResults button:first-child")
    page.click("#floorStudy")
    change = "(el)=>{el.value=180;el.dispatchEvent(new Event('change',{bubbles:true}))}"
    page.locator("#studyHeight").evaluate(change)
    page.click("#pinPlace")
    page.click("#savePlace button")
    page.wait_for_selector("#savedResults strong")
    page.evaluate("sessionStorage.removeItem('open-city.area')")
    page.goto(base)
    press(page, "#openPlaces")
    page.click("#savedTab")
    page.click("#savedResults strong")
    page.wait_for_selector("#studyHeight")
    assert page.input_value("#studyHeight") == "180"
    assert "Local XML" in page.inner_text("#sceneInfo")
    assert not errors, errors
    print("PASS regional views, map selection and offline OSM import")
    b.close()

"""End-to-end studio smoke test. Needs optional Playwright and Chromium."""

from pathlib import Path
from playwright.sync_api import sync_playwright
from steps import press
import os, json

base = "http://127.0.0.1:8358/"
out = Path(".cache/ui12")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or str(
        next(
            (Path.home() / "Library/Caches/ms-playwright").glob(
                "chromium_headless_shell-*/*/chrome-headless-shell"
            )
        )
    )
    b = p.chromium.launch(executable_path=exe, args=["--use-angle=metal"])
    page = b.new_page(
        viewport={"width": 1440, "height": 900},
        reduced_motion="reduce",
        locale="ko-KR",
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda m: errors.append(m.text[:700]) if m.type == "error" else None
    )
    page.set_default_timeout(18000)
    click = page.click

    def snap(name):
        page.wait_for_timeout(520)
        page.screenshot(path=out / (name + ".jpg"), quality=95)
        print(name, flush=True)

    def tab(n):
        click(f'[data-page="{n}"]')

    def theme():
        return page.get_attribute("html", "data-theme")

    def check_scene():
        assert page.locator("#view").is_visible()
        assert not errors, errors

    def report(name):
        with page.expect_download() as dl:
            click("#report")
        f = out / (name + ".json")
        dl.value.save_as(f)
        return json.loads(f.read_text())

    page.goto(base)
    click("#journey .themeSwitch")
    assert theme() == "light"
    snap("Tour")
    click("#photo")
    snap("Upload")
    click("#cancelUpload")
    press(page, "#roam")
    click('[data-light="-1"]')
    snap("Explore")
    click("#ui .themeSwitch")
    assert theme() == "dark"
    click("#ui .themeSwitch")
    assert theme() == "light"
    page.goto(base + "#lab/7")
    page.locator("#floor").wait_for()
    assert theme() == "light"
    snap("V7")
    click("#windowView")
    snap("Window")
    click("#saveView")
    click('[data-dir="2"]')
    click("#recall")
    assert "북서측" in page.inner_text("#sceneInfo")
    click("#sectionView")
    snap("Section")
    click("#toBim")
    snap("Site")
    tab(8)
    snap("V8")
    assert len(report("Views")["results"]) == 44
    click("#shadeOnly")
    click('[data-result="0"]')
    assert page.locator("#windowView").is_visible()
    tab(9)
    snap("V9")
    click("#runSun")
    page.wait_for_timeout(1350)
    click("#runSun")
    tab(10)
    snap("V10")
    assert report("Scenario")["lost"] == 14
    click("#before")
    click("#after")
    click("#remove")
    snap("Removal")
    tab(11)
    click("#demo")
    snap("V11")
    click("#mep")
    snap("Systems")
    page.set_input_files("#ifcFile", "data/Lab04.ifc")
    page.wait_for_selector('#sceneInfo:has-text("Lab04.ifc")')
    page.select_option("#level", label="04 · Plant")
    assert "AHU-01" in page.inner_text("#element")
    snap("Plant")
    click("#zoomElement")
    snap("AHU")
    click("#demo")
    click("#labTools .themeSwitch")
    assert theme() == "dark"
    snap("Dark")
    click("#labTools .themeSwitch")
    tab(12)
    snap("V12")
    assert report("Energy")["synthetic"]
    page.reload()
    page.locator("#curve").wait_for()
    assert theme() == "light"
    page.set_viewport_size({"width": 390, "height": 844})
    tab(11)
    snap("Mobile")
    page.goto(base)
    page.wait_for_selector("#fieldLinks")
    snap("MobileTour")
    check_scene()
    b.close()
    print("PASS city, upload dialog, views, scenario, IFC, energy, theme and reload")

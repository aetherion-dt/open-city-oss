"""Check simulated overlap share differences in the standalone build."""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_SHELL"))
    for width in (390, 1440):
        page = browser.new_page(viewport={"width":width,"height":900}, reduced_motion="reduce")
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("https://**/*",lambda r:r.abort())
        for city in ("sel","tyo","nyc","sin"):
            page.goto("about:blank")
            page.goto(Path("index.html").resolve().as_uri()+"?lang=ko#lab/7/12/"+city+"/citizen/manage")
            page.click("#rrSpread summary")
            buttons = page.locator("#rrSpread button")
            expect(buttons).to_have_count(3)
            gains = page.locator("#rrSpread [data-gain]")
            vals = gains.evaluate_all("bs=>bs.map(b=>Number(b.dataset.gain))")
            label = page.inner_text("#rrSpread b")
            print(width,city,label,flush=True)
            if len(vals)>1:
                shown = float(re.search(r"([\d.]+)\s*%p", label)[1])
                assert abs(shown-(max(vals)-min(vals)))<=0.051
                other = page.locator('#rrSpread [aria-pressed=false]:enabled').first
                other.click()
                expect(page.locator("#rrCell")).not_to_have_value("0")
                page.click("#rrUndo")
                expect(page.locator("#rrCell")).to_have_value("0")
            else:
                assert "부족" in label
            assert not errors, errors
        page.close()
    browser.close()

"""Exercise early navigation on the local HQ build, without external requests."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1] / "output/V161-HQ/web"
base = "https://city.atrn.ai/"
# Select the guide in the same task as the final texture callback. This
# forces model readiness to run before the browser delivers hashchange.
race = """
if (!location.hash) {
  const listen = HTMLImageElement.prototype.addEventListener
  HTMLImageElement.prototype.addEventListener = function(type, fn, options) {
    if (type === 'load') listen.call(this, type, () => {
      if (!location.hash && this.src.includes('/ground-')) {
        sessionStorage.setItem('early', 'yes')
        document.querySelector('[data-topic=flood]').click()
      }
    }, {once:true})
    return listen.call(this, type, fn, options)
  }
}
"""

def serve(route):
    url = route.request.url
    path = root / (urlsplit(url).path.lstrip('/') or 'index.html')
    if url.startswith(base) and path.is_file():
        route.fulfill(path=str(path))
    else:
        route.abort()


with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=metal'])
    def check(width, height, lang, topic, district='sel', force=False):
        page = browser.new_page(viewport=dict(width=width, height=height),
                                has_touch=width < 1000, reduced_motion='reduce')
        page.route('**/*', serve)
        if force:
            page.add_init_script(race)
        target = '#lab/7/12/' + district + '/'
        role = topic == 'manage'
        target += 'citizen/manage' if role else 'cinema/studio/guide/' + topic + '/guided'
        page.goto(base + '?lang=' + lang, wait_until='domcontentloaded')
        if not force:
            if district != 'sel':
                page.select_option('#homeDistrict', district)
            if role:
                page.locator('summary:has([data-say=workGroup])').click()
            link = page.locator('#roleLinks a:first-child' if role else '[data-topic=' + topic + ']')
            if width < 1000:
                link.tap()
            elif district != 'sel':
                link.press('Enter')
            else:
                link.click()
        try:
            expect(page.locator('#rrCell' if role else '#fgNext')).to_be_visible()
            assert urlsplit(page.url).fragment == target[1:], page.url
            if force:
                assert page.evaluate("sessionStorage.getItem('early')") == 'yes'
            print(width, lang, target, flush=True)
        finally:
            print('final', page.url, flush=True)
            page.close()

    check(1440, 900, 'ko', 'flood', force=True)
    for w, h in [(1440, 900), (820, 1180), (390, 844)]:
        for language in ('ko', 'en', 'ja'):
            check(w, h, language, 'flood')
    for key, city in [('heat', 'tyo'), ('bus', 'sin'), ('crowd', 'nyc'), ('manage', 'sel')]:
        check(1440, 900, 'ko', key, city)
    browser.close()

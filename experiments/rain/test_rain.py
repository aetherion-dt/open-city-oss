"""Checks the archived day, the calculation and the page built by build_rain.mjs.

    node experiments/rain/build_rain.mjs && python3 experiments/rain/test_rain.py [chromium|webkit]

No request leaves this machine: the public service is answered by a stub.
Set CHECK_PUBLIC=1 to ask it once for the latest readings as well.
"""
import json
import math
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

here = Path(__file__).resolve().parent
page_file = here.parents[1] / 'output/Rain/index.html'
archive = json.loads((here / 'nea-rain.json').read_text())
land = json.loads((here / 'land.json').read_text())
stations = {s['id']: s for s in archive['stations']}
API = 'https://api-open.data.gov.sg/'

# 1. The archived day, read here without the page's own code.
assert archive['date'] == '2026-12-10' and archive['minutes'] == 5 and len(stations) == 91
assert {len(s['mm']) for s in stations.values()} == {288}
values = [v for s in stations.values() for v in s['mm'] if v is not None]
assert min(values) == 0 and max(values) == 15 and all(abs(v * 10 - round(v * 10)) < 1e-9 for v in values)
gaps = {k: [i for i, v in enumerate(s['mm']) if v is None] for k, s in stations.items()}
gaps = {k: v for k, v in gaps.items() if v}
assert {stations[k]['name']: len(v) for k, v in gaps.items()} == {'Bedok Stadium': 1, 'Sunset Way': 7, 'Airport Boulevard': 9}
total = {k: round(sum(v or 0 for v in s['mm']), 1) for k, s in stations.items()}
assert round(sum(total.values()), 1) == 2064.2
assert (total['S902'], total['S227'], total['S66'], total['S211']) == (79.4, 11, 30.2, 5.6)


def km(a, b):
    """Spherical law of cosines, a different formula from the one the page uses."""
    p, q = math.radians(stations[a]['latitude']), math.radians(stations[b]['latitude'])
    turn = math.radians(stations[b]['longitude'] - stations[a]['longitude'])
    return 6371.0088 * math.acos(min(1, math.sin(p) * math.sin(q) + math.cos(p) * math.cos(q) * math.cos(turn)))


def nearest(keys):
    return [(k, *min((km(k, o), o) for o in keys if o != k)) for k in keys]


def differ(pairs, limit):
    return sum(max(total[k], total[o]) / min(total[k], total[o]) >= limit for k, _, o in pairs)


complete = [k for k in stations if k not in gaps]
pairs = nearest(complete)
assert len(pairs) == 88 and differ(pairs, 2) == 24 and differ(pairs, 1.5) == 46
bands = [[p for p in pairs if low <= p[1] < high] for low, high in ((0, 2), (2, 3), (3, 99))]
assert [(len(b), differ(b, 2)) for b in bands] == [(54, 6), (24, 10), (10, 8)]
without = nearest([k for k in complete if k != 'S907'])
assert (len(without), differ(without, 2)) == (87, 22)
assert abs(km('S902', 'S227') - 4.095) < .001 and abs(km('S66', 'S211') - 2.57) < .01
print('archive: 91 gauges, 288 readings, 24 of 88 differ by a factor of two')


def on_land(x, y):
    """Even-odd rule over the outlines, with about 150 m of tolerance for gauges on a quay."""
    def inside(px, py):
        for ring in land['rings']:
            points = list(zip(ring[::2], ring[1::2]))
            hit = False
            for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
                if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax:
                    hit = not hit
            if hit:
                return True
        return False
    return any(inside(x + dx, y + dy) for dx in (0, -.0014, .0014) for dy in (0, -.0014, .0014))


at_sea = [s['name'] for s in stations.values() if not on_land(s['longitude'], s['latitude'])]
assert not at_sea, at_sea

requests = []
answer = {'status': 200, 'json': None}


def service(route):
    requests.append(route.request)
    head = {'access-control-allow-origin': '*'}
    if answer['status'] == 'offline':
        return route.abort()
    route.fulfill(status=answer['status'], headers=head, json=answer['json'] or {})


def window(first, last, change=None):
    """The service's answer for part of the archived day, newest first."""
    rows = [{'timestamp': f'2026-12-10T{i // 12:02}:{i % 12 * 5:02}:00+08:00',
             'data': [{'stationId': k, 'value': s['mm'][i]} for k, s in stations.items() if s['mm'][i] is not None]}
            for i in range(last, first - 1, -1)]
    if change:
        change(rows)
    return {'code': 0, 'data': {'readings': rows, 'stations': [
        {'id': k, 'deviceId': k, 'name': s['name'], 'location': {'latitude': s['latitude'], 'longitude': s['longitude']}} for k, s in stations.items()]}}


def clean(text):
    return ' '.join(text.split())


with sync_playwright() as play:
    kind = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
    executable = os.getenv('CHROMIUM_SHELL') if kind == 'chromium' else None
    browser = getattr(play, kind).launch(executable_path=executable)
    errors = []

    def open_page(lang='ko', width=390, height=844, **options):
        context = browser.new_context(viewport={'width': width, 'height': height}, locale='ko-KR', has_touch=width < 500, **options)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route(API + '**', service)
        page.goto(page_file.as_uri() + '?lang=' + lang)
        return page

    def read(page, key):
        return clean(page.inner_text('#' + key))

    def seek(page, clock):
        page.evaluate('''(clock) => { const t = document.getElementById('time')
          for (let i = 0; i <= +t.max; i++) { t.value = i; t.dispatchEvent(new Event('input'))
            if (t.getAttribute('aria-valuetext') === clock) return } throw Error('No step at ' + clock) }''', clock)

    # 2. The page calculates the same numbers.
    page = open_page()
    result = page.evaluate('''() => { const g = rainModel.read(archive.stations), n = rainModel.neighbours(g)
      return {count: rainModel.count(n), rows: n.map(r => [r.gauge.id, r.other.id, r.km]), totals: Object.fromEntries(g.map(x => [x.id, x.total / 10])),
        start: Object.fromEntries(g.map(x => [x.id, x.start]))} }''')
    assert result['count'] == {'complete': 88, 'compared': 88, 'twice': 24, 'half': 46}
    assert result['totals'] == total
    for (k, distance, other), row in zip(sorted(pairs), sorted(result['rows'])):
        assert (k, other) == (row[0], row[1]) and abs(distance - row[2]) < 1e-3, (k, other, row)
    assert result['start']['S66'] == 13 * 12 + 2 and result['start']['S211'] == 13 * 12 + 9
    odd = page.evaluate('''() => [rainModel.factor(9, 0), rainModel.factor(0, 0), rainModel.factor(10, 0) === Infinity, rainModel.factor(30, 10)]''')
    assert odd == [None, None, True, 3]

    # 3. First view: the question, the result of the day and the strongest pair of neighbours on this side of the island.
    assert '가장 가까운 관측소만 보면 될까요?' in read(page, 'question')
    assert '관측소 88곳 중 24곳이' in read(page, 'lead')
    assert read(page, 'answer') == '가장 가까운 관측소인데 하루 강수량이 5.4배 달랐습니다.'
    assert [read(page, k) for k in ('nameA', 'mmA', 'fromA', 'nameB', 'mmB', 'fromB', 'whyB')] == [
        'Kranji Reservoir', '30.2 mm', '13:10에 1 mm 도달', 'Kranji Road', '5.6 mm', '13:45에 1 mm 도달', '2.6 km 떨어진 곳']
    assert read(page, 'until') == '하루 동안 내린 비'
    assert [clean(t) for t in page.locator('#bands li span').all_inner_texts()] == ['54곳 중 6곳', '24곳 중 10곳', '10곳 중 8곳']
    assert page.locator('#map .dot').count() == 91 and not requests

    # 4. Tapping the map moves A, and B follows as the nearest gauge.
    def tap(page, gauge):
        spot = page.evaluate('''(id) => { const g = document.querySelector(`#map [data-id=${id}]`).getScreenCTM(); return [g.e, g.f] }''', gauge)
        page.mouse.click(*spot)

    page.locator('#station').scroll_into_view_if_needed()
    tap(page, 'S109')
    assert (read(page, 'nameA'), read(page, 'nameB'), read(page, 'answer')) == (
        'Ang Mo Kio Avenue 5', 'Ang Mo Kio Avenue 10', '가장 가까운 관측소인데 하루 강수량이 2.2배 달랐습니다.')
    # A total with missing readings is a lower limit on the card, on the map and in the chart alike.
    for gauge in gaps:
        page.select_option('#a', gauge)
        least = f'{total[gauge]:.1f}+ mm'
        assert read(page, 'mmA') == least, gauge
        expect(page.locator('#map')).to_contain_text(least)
        expect(page.locator('#curves')).to_contain_text(f'A {least}')
        expect(page.locator('#curves')).to_have_attribute('aria-label', re.compile(re.escape(f'{total[gauge]:.1f}+') + '\u00a0mm'))
    page.select_option('#a', 'S66')
    expect(page.locator('#curves')).to_have_attribute('aria-label', re.compile('30.2\u00a0mm'))
    # Any two gauges from the lists. A choice of B stays until the nearest gauge is asked for again.
    page.select_option('#a', 'S902')
    assert read(page, 'nameB') == 'Sembawang Met Station'
    page.select_option('#b', 'S227')
    assert read(page, 'answer') == '4.1 km 떨어진 두 곳의 하루 강수량이 7.2배 달랐습니다.'
    expect(page.locator('#nearest')).to_have_attribute('aria-pressed', 'false')
    tap(page, 'S115')
    assert read(page, 'nameB') == 'Woodlands Drive 62' and read(page, 'nameA') == 'Tuas South Avenue 3'
    page.click('#nearest')
    assert read(page, 'nameB') == 'Tengeh Reservoir'
    expect(page.locator('#nearest')).to_have_attribute('aria-pressed', 'true')
    first = page.locator('#b option').all_inner_texts()[1:4]
    assert [float(re.search(r'([\d.]+)\skm', t)[1]) for t in first] == sorted(float(re.search(r'([\d.]+)\skm', t)[1]) for t in first)
    # 1.95 is not shown as 2.0, because the text and the count treat two as a limit.
    page.select_option('#a', 'S910')
    assert '1.95배' in read(page, 'answer'), read(page, 'answer')
    page.select_option('#a', 'S66')
    # Arrow keys move A to a neighbouring gauge.
    page.focus('#station')
    page.keyboard.press('ArrowRight')
    assert read(page, 'nameA') != 'Kranji Reservoir'
    page.select_option('#a', 'S66')
    page.click('#mark')
    assert page.locator('#map.marked .dot.twice').count() == 24
    page.click('#mark')

    # 5. No reading is not a dry gauge.
    def look(gauge):
        return page.locator(f'#map [data-id={gauge}]').get_attribute('class').split()
    seek(page, '12:05')
    assert 'gone' in look('S224') and 'dry' not in look('S224') and 'dry' in look('S66')
    page.select_option('#a', 'S224')
    assert read(page, 'fromA') == '지금 값 없음' and '배수를 계산하지 않습니다' in read(page, 'answer')
    seek(page, '15:00')
    assert 'gone' not in look('S224') and read(page, 'fromA') == '빠진 값 있음' and read(page, 'mmA').endswith('+ mm')
    page.select_option('#a', 'S66')
    assert [clean(t) for t in page.locator('#gaps li').all_text_contents()] == [
        'Bedok Stadium: 288회 중 1회, 07:05', 'Sunset Way: 288회 중 7회, 23:25~23:55', 'Airport Boulevard: 288회 중 9회, 11:30~12:10']

    # 6. The slider, the map, the cards and the curves show the same moment.
    for clock in ('13:30', '14:20', '17:00', '20:00', '21:15'):
        seek(page, clock)
        i = int(clock[:2]) * 12 + int(clock[3:]) // 5
        for gauge, letter in (('S66', 'A'), ('S211', 'B')):
            assert read(page, 'mm' + letter) == f'{sum(v or 0 for v in stations[gauge]["mm"][:i + 1]):.1f} mm', (clock, letter)
        wet = {k for k, s in stations.items() if (s['mm'][i] or 0) > 0}
        assert page.locator('#map .dot.now').count() == len(wet)
        gap = page.evaluate('''() => { const t = document.getElementById('time'), b = t.getBoundingClientRect(), p = document.querySelector('.point.is-a').getBoundingClientRect()
          return p.x + p.width / 2 - (b.x + 12 + (b.width - 24) * t.value / t.max) }''')
        assert abs(gap) < 1.5, gap
    seek(page, '하루 전체')
    assert read(page, 'mmA') == '30.2 mm'
    seek(page, '20:00')
    box = page.locator('#curves').bounding_box()
    page.mouse.click(box['x'] + 12, box['y'] + 40)
    assert read(page, 'until') == '12:00까지 내린 비'

    # 7. Nothing moves or changes size while it plays, and playing ends by itself.
    places = '''() => [...document.querySelectorAll('#app, #app h1, #app h2, #app p, #app b, #app span, #app strong, #app button, #app select, #app input, #app section, #station, #map, #curves, #legend')]
      .map(e => { const b = e.getBoundingClientRect(); return [e.id || e.className || e.tagName, Math.round(b.y + scrollY), Math.round(b.height), e.closest('#until, .fell, #play') ? 0 : Math.round(b.width)] })'''
    for width, lang in ((360, 'en'), (390, 'ko'), (390, 'ja'), (1440, 'ko')):
        view = open_page(lang, width, 900)
        view.evaluate('scrollTo(0, 300)')
        still = view.evaluate(places)
        together = view.evaluate("document.getElementById('time').getBoundingClientRect().bottom - document.getElementById('map').getBoundingClientRect().top")
        assert together < 610, (width, together)
        top = view.evaluate('scrollY')
        view.click('#play')
        seen = set()
        for _ in range(6):
            view.wait_for_timeout(180)
            assert view.evaluate(places) == still, [x for x in zip(still, view.evaluate(places)) if x[0] != x[1]][:3]
            seen.add(view.inner_text('#until'))
        assert len(seen) >= 4 and view.evaluate('scrollY') == top, (seen, top)
        view.context.close()
    page.evaluate('''() => { const t = document.getElementById('time'); t.value = t.max - 4; t.dispatchEvent(new Event('input')) }''')
    page.click('#play')
    page.wait_for_function("document.getElementById('time').value === document.getElementById('time').max")
    page.wait_for_function("document.getElementById('play').textContent === '재생'")
    calm = open_page('en', 390, 844, reduced_motion='reduce')
    calm.click('#play')
    calm.wait_for_function("document.getElementById('until').textContent === 'Rain until 13:00'")
    calm.click('#play')

    # 8. The latest readings are fetched only on request, without personal data, and shown in the same view.
    assert not requests

    def spoil(rows):
        values = rows[0]['data']
        by = {e['stationId']: e for e in values}
        by['S66']['value'] = None
        by['S109']['value'] = -1
        values.remove(by['S108'])
        values.append({'stationId': 'S222', 'value': 99})
        values.append({'stationId': 'unknown', 'value': 3})

    page.select_option('#a', 'S66')
    answer.update(status=200, json=window(156, 180, spoil))
    height = page.evaluate('document.documentElement.scrollHeight')
    page.click('#live')
    expect(page.locator('#live')).to_have_text('12월 10일 보기')
    today = datetime.now(timezone(timedelta(hours=8))).strftime('%Y-%m-%d')
    assert len(requests) == 1 and requests[0].url == API + 'v2/real-time/api/rainfall?date=' + today and requests[0].method == 'GET'
    assert 'referer' not in requests[0].headers and 'cookie' not in requests[0].headers
    assert read(page, 'state') == '싱가포르 시각 12월 10일 13:05~15:00. 값이 빠진 곳 4곳', read(page, 'state')
    assert read(page, 'until') == '최근 2시간 동안 내린 비' and '값이 빠진 시각이 있어' in read(page, 'answer')
    assert all('gone' in look(k) for k in ('S66', 'S109', 'S108', 'S222')) and page.locator('#map .dot.gone').count() == 4
    page.select_option('#a', 'S902')
    assert '최근 2시간 강수량' in read(page, 'answer')
    recent = sum(stations['S902']['mm'][157:181])
    assert read(page, 'mmA') == f'{recent:.1f} mm'
    assert page.evaluate('document.documentElement.scrollHeight') == height
    page.click('#live')
    assert read(page, 'mmA') == '79.4 mm' and read(page, 'until') == '하루 동안 내린 비'
    # Dry weather is a result too.
    answer.update(json=window(0, 24, lambda rows: [e.update(value=0) for r in rows for e in r['data']]))
    page.click('#live')
    expect(page.locator('#answer')).to_contain_text('두 곳 모두 최근 2시간 강수량이 1 mm가 안 돼')
    assert page.locator('#map .dot.dry').count() == 91 and page.locator('#mark').is_disabled()
    page.click('#live')
    # What the answer holds decides what the page says. Gauges report one after another, so a newest reading that is
    # still filling up is left out. A time that is not there is missing everywhere. After midnight there is less to show.
    for reply, until, state in (
            (window(156, 180, lambda rows: rows[0].update(data=rows[0]['data'][:41])), '최근 2시간 동안 내린 비', '13:00~14:55. 값이 빠진 곳 0곳'),
            (window(156, 180, lambda rows: rows.pop(4)), '최근 2시간 동안 내린 비', '13:05~15:00. 값이 빠진 곳 91곳'),
            (window(0, 6), '최근 35분 동안 내린 비', '00:00~00:30. 값이 빠진 곳 0곳'),
            (window(170, 170), '최근 5분 동안 내린 비', '14:10~14:10. 값이 빠진 곳 0곳')):
        answer.update(json=reply)
        page.click('#live')
        expect(page.locator('#state')).to_have_text('싱가포르 시각 12월 10일 ' + state)
        assert read(page, 'until') == until
        page.click('#live')
    # An id or a name from outside is text, never markup.
    odd = '"><img src=x onerror="window.ran=1">'

    def rename(rows):
        for row in rows:
            for e in row['data']:
                e['stationId'] += odd if e['stationId'] == 'S66' else ''

    reply = window(156, 180, rename)
    for s in reply['data']['stations']:
        if s['id'] == 'S66':
            s.update(id='S66' + odd, name=odd)
    answer.update(json=reply)
    page.click('#live')
    expect(page.locator('#live')).to_have_text('12월 10일 보기')
    page.select_option('#a', 'S66' + odd)
    assert read(page, 'nameA') == odd and page.locator('#map .dot').count() == 91
    assert page.locator('#app img').count() == 0 and page.evaluate('window.ran') is None
    page.click('#live')
    page.select_option('#a', 'S902')
    # A failed request leaves the view as it was.
    before = read(page, 'answer')
    for status, body, words in ((429, None, '요청이 많아'), (500, None, '값을 받지 못했습니다'), (200, {'code': 4}, '값을 받지 못했습니다'),
                                (200, {'code': 0, 'data': {'stations': [], 'readings': []}}, '값을 받지 못했습니다'), ('offline', None, '값을 받지 못했습니다')):
        answer.update(status=status, json=body)
        page.click('#live')
        expect(page.locator('#state')).to_contain_text(words)
        expect(page.locator('#live')).to_be_enabled()
        assert read(page, 'answer') == before and page.locator('#map .dot').count() == 91
    page.context.close()

    # The view keeps one height for every choice, for a refused request and for the latest readings.
    tall = "[Math.round(document.getElementById('board').getBoundingClientRect().height)]"
    choices = '''() => { const $ = (id) => document.getElementById(id), seen = new Set()
      const pick = (list, value) => { list.value = value; list.dispatchEvent(new Event('change')); seen.add(Math.round($('board').getBoundingClientRect().height)) }
      for (const { value } of [...$('a').options]) {
        if ($('nearest').getAttribute('aria-pressed') !== 'true') $('nearest').click()
        pick($('a'), value)
        for (const i of [5, 40, $('b').options.length - 1]) pick($('b'), $('b').options[i].value)
      }
      return [...seen] }'''
    for lang in ('ko', 'en', 'ja'):
        for width in (320, 360, 390, 760, 960):
            view = open_page(lang, width, 900)
            heights = set(view.evaluate(tall) + view.evaluate(choices))
            for status, body in ((429, None), (500, None), (200, window(156, 180))):
                answer.update(status=status, json=body)
                view.click('#live')
                expect(view.locator('#live')).to_be_enabled()
                heights.update(view.evaluate(tall))
            heights.update(view.evaluate(choices))
            assert len(heights) == 1, (lang, width, heights)
            view.context.close()

    # 9. Three languages, six widths, light and dark.
    titles = {}
    for lang in ('ko', 'en', 'ja'):
        for width in (320, 360, 390, 600, 820, 1440):
            view = open_page(lang, width, 900, color_scheme='dark' if width == 390 else 'light')
            view.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
            text = view.inner_text('body')
            assert view.evaluate('document.documentElement.lang') == lang
            assert view.evaluate('document.documentElement.scrollWidth <= innerWidth'), (lang, width)
            if lang != 'ko':
                assert not re.search('[가-힣]', text), re.findall('.*[가-힣].*', text)[:3]
            if lang == 'en':
                assert not re.search('[ぁ-んァ-ヶ一-龯]', text)
            assert 'undefined' not in text and 'NaN' not in text
            low = view.evaluate('''() => [...document.querySelectorAll('#app button, #app select, #app input, #app summary')].filter(e => e.offsetWidth)
              .map(e => [e.id || e.textContent.slice(0, 20), e.getBoundingClientRect().height]).filter(([, h]) => h < 43.9)''')
            assert not low, (lang, width, low)
            small = view.evaluate('''() => { const out = new Set(), walk = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT)
              while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (walk.currentNode.nodeValue.trim() && e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13) out.add(e.id || e.className.baseVal || e.className || e.tagName) }
              return [...out] }''')
            assert not small, (lang, width, small)
            assert view.evaluate("[...document.querySelectorAll('#app select')].every(e => parseFloat(getComputedStyle(e).fontSize) >= 16)")
            cut = view.evaluate("[...document.querySelectorAll('.fell strong, .fell span, #until, #answer')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > e.closest('.gauge, .panel').getBoundingClientRect().right).map(e => e.id)")
            assert not cut, (lang, width, cut)
            # The title, the text, the cards and the source share one left and one right edge.
            size, *edges = view.evaluate('''() => [getComputedStyle(document.getElementById('question')).fontSize,
              ...['question', 'lead', 'board', 'credit'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, document.documentElement.clientWidth - r.right] })]''')
            assert size == ('24px' if width >= 760 else '20px'), (lang, width, size)
            assert all(abs(side - edges[0][0]) < 1 for pair in edges for side in pair), (lang, width, edges)
            assert abs(edges[0][0] - max(min(width * .03, 36), 12) - max(width - 1312, 0) / 2) < 1, (lang, width, edges)
            if width in (390, 820, 1440):
                view.set_viewport_size(dict(width=width, height={390:844,820:1180,1440:900}[width]))
                view.emulate_media(reduced_motion='reduce')
                activate = view.tap if width == 390 else view.click
                activate('#pulse')
                assert view.input_value('#time') == '20'
                assert read(view, 'readings') == '13:40 · A 10.4 mm ↑7.0 · B 0.0 mm ='
                assert view.get_attribute('.dot[data-id="S66"]', 'data-trend') == 'up'
                activate('#later')
                assert read(view, 'readings') == '13:45 · A 2.6 mm ↓7.8 · B 2.0 mm ↑2.0'
                assert view.get_attribute('.dot[data-id="S66"]', 'data-trend') == 'down'
                activate('#pulsePlay')
                activate('#rise')
                assert view.input_value('#time') == '20'
                assert view.inner_text('#pulsePlay') == '▶'
                activate('#earlier')
                assert view.input_value('#time') == '19'
                view.select_option('#a', 'S224')
                view.press('#time', 'Home')
                assert view.locator('.dot.gone[data-id="S224"]').count() == 1
                assert 'A 0.0' not in read(view, 'readings')
                assert view.evaluate('document.documentElement.scrollWidth <= innerWidth')
                activate('#pulse')
                assert view.locator('#pulsePanel').is_hidden()
                for left, right, step, label in [('S66','S211','27','14:15 · A +26.0 mm'),
                                                  ('S227','S902','51','16:15 · B +68.6 mm')]:
                    view.select_option('#a', left)
                    view.select_option('#b', right)
                    view.click('#play')
                    if width == 390:
                        view.tap('#peakGap')
                    else:
                        view.press('#peakGap', 'Enter')
                    assert view.input_value('#time') == step
                    assert read(view, 'gapNow') == label
                    assert view.locator('.gapMark').count() == 1
                    ring = view.locator('#map .dot[data-id="S902"] circle')
                    before = ring.get_attribute('r')
                    view.press('#time', 'Home')
                    assert view.input_value('#time') == '0'
                    if left == 'S227':
                        assert ring.get_attribute('r') != before
                view.select_option('#a', next(iter(gaps)))
                assert view.is_disabled('#peakGap') and not view.locator('.gapMark').count()
            titles[lang] = view.title()
            view.context.close()
    assert len(set(titles.values())) == 3

    if os.getenv('CHECK_PUBLIC') == '1':
        page = open_page()
        page.unroute(API + '**')
        page.click('#live')
        expect(page.locator('#live')).to_have_text('12월 10일 보기', timeout=15000)
        print('latest readings:', read(page, 'state'))
    assert not errors, errors
    browser.close()
print('page: ' + kind + ' passed')

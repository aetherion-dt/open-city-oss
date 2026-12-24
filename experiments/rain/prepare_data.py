"""Rebuild nea-rain.json and land.json from the two open datasets of data.gov.sg.

    python3 experiments/rain/prepare_data.py               fetch both, about 13 plain requests
    python3 experiments/rain/prepare_data.py --day day.json --land region.geojson
                                                           use files that are already here

day.json holds {"stations": [...], "readings": {timestamp: {station id: mm}}}.
region.geojson is "Master Plan 2019 Region Boundary (No Sea)" as published.
"""
import argparse
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

DATE = '2026-12-10'
RAIN = 'https://api-open.data.gov.sg/v2/real-time/api/rainfall?date=' + DATE
LAND = 'd_bf4d24df9129d5a8ff8cf82e20959ee0'
LICENCE = 'Singapore Open Data Licence 1.0, https://data.gov.sg/open-data-licence'
KM = 111.195  # one degree of latitude
here = Path(__file__).resolve().parent


def ask(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'open-data-check'})
    with urllib.request.urlopen(request, timeout=60) as reply:
        return json.load(reply)


def fetch_day():
    stations, readings, token = {}, {}, ''
    while True:
        page = ask(RAIN + (f'&paginationToken={urllib.parse.quote(token)}' if token else ''))['data']
        stations.update((s['id'], s) for s in page['stations'])
        for row in page['readings']:
            readings[row['timestamp']] = {e['stationId']: e['value'] for e in row['data']}
        token = page.get('paginationToken')
        if not token:
            return {'stations': list(stations.values()), 'readings': readings}
        time.sleep(.3)


def fetch_land():
    found = ask(f'https://api-open.data.gov.sg/v1/public/api/datasets/{LAND}/poll-download')
    return ask(found['data']['url'])


def archive(day):
    """One list of 288 values per gauge, in mm as published. A missing value is null, never 0."""
    times = [f'{DATE}T{m // 60:02}:{m % 60:02}:00+08:00' for m in range(0, 1440, 5)]
    assert sorted(day['readings']) == times, 'The day is not complete'
    rows = [{'id': s['id'], 'name': s['name'], 'latitude': s['location']['latitude'], 'longitude': s['location']['longitude'],
             'mm': [day['readings'][t].get(s['id']) for t in times]} for s in sorted(day['stations'], key=lambda s: s['id'])]
    return {'title': 'Rainfall across Singapore, 5-minute totals', 'publisher': 'National Environment Agency',
            'source': RAIN, 'licence': LICENCE, 'accessed': '2026-12-25', 'date': DATE, 'timezone': '+08:00', 'minutes': 5, 'stations': rows}


def simplify(ring, tolerance):
    """Douglas-Peucker in kilometres."""
    flat = [(x * KM * math.cos(math.radians(1.35)), y * KM) for x, y in ring]
    keep, todo = {0, len(ring) - 1}, [(0, len(ring) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = flat[a], flat[b]
        dx, dy = bx - ax, by - ay
        size = dx * dx + dy * dy
        far, at = tolerance, None
        for i in range(a + 1, b):
            px, py = flat[i][0] - ax, flat[i][1] - ay
            t = max(0, min(1, (px * dx + py * dy) / size)) if size else 0
            gap = math.hypot(px - t * dx, py - t * dy)
            if gap > far:
                far, at = gap, i
        if at:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [ring[i] for i in sorted(keep)]


def outline(land, tolerance=.08, smallest=.2):
    """Outer rings of the five regions, islands under 0.2 km² left out, as flat lists of longitude and latitude."""
    rings = []
    for feature in land['features']:
        for polygon in feature['geometry']['coordinates']:
            ring = [point[:2] for point in polygon[0]]
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2 * KM ** 2
            if area >= smallest:
                rings.append((area, simplify(ring, tolerance)))
    return {'title': 'Master Plan 2019 Region Boundary (No Sea)', 'publisher': 'Urban Redevelopment Authority',
            'source': f'https://data.gov.sg/datasets/{LAND}/view', 'licence': LICENCE, 'accessed': '2026-12-25',
            'changes': f'Outer rings only, simplified to {tolerance * 1000:.0f} m, islands under {smallest} km² removed',
            'rings': [[round(v, 4) for point in ring for v in point] for _, ring in sorted(rings, key=lambda r: -r[0])]}


if __name__ == '__main__':
    options = argparse.ArgumentParser()
    options.add_argument('--day', type=Path)
    options.add_argument('--land', type=Path)
    given = options.parse_args()
    day = json.loads(given.day.read_text()) if given.day else fetch_day()
    land = json.loads(given.land.read_text()) if given.land else fetch_land()
    for name, content in (('nea-rain.json', archive(day)), ('land.json', outline(land))):
        text = json.dumps(content, ensure_ascii=False, separators=(',', ':'))
        (here / name).write_text(text.replace('{"id"', '\n{"id"') + '\n')
        print(name, len(text), 'bytes')

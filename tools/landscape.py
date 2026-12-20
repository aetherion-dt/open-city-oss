"""Derive central paths and suggested planting from the same local OSM extract."""
import json
import random
from pathlib import Path

from shapely import contains_xy, prepare, union_all
from shapely.geometry import LineString, Polygon, box
from geo import ways

data = json.loads(Path("data/map.json").read_text())
bounds = box(-1000, -1000, 1000, 1000)
rng = random.Random(127)
paths, green, excluded = [], [], []


def pairs(p):
    return list(zip(p[::2], p[1::2]))


for coords in data["w"] + [b[7] for b in data["b"] if b[5] < 6]:
    excluded.append(Polygon(pairs(coords)).buffer(2.8))
for w, coords in data["t"]:
    excluded.append(LineString(pairs(coords)).buffer(w / 2 + 2))

for p, t in ways.values():
    if len(p) < 2:
        continue
    if len(p) > 3 and p[0] == p[-1] and (
        t.get("landuse") in ("grass", "forest", "meadow", "recreation_ground")
        or t.get("natural") in ("wood", "grassland", "scrub")
        or t.get("leisure") in ("garden", "park")
    ):
        green.append(Polygon(p).buffer(0))
    if (
        t.get("highway") not in ("path", "footway", "pedestrian", "service", "cycleway")
        or "indoor" in t or "level" in t or "bridge" in t
        or t.get("layer", "0") != "0" or t.get("tunnel", "no") != "no"
    ):
        continue
    line = LineString(p).intersection(bounds)
    for path in getattr(line, "geoms", [line]):
        if path.length < 5 or path.geom_type != "LineString":
            continue
        width = 4 if t["highway"] in ("pedestrian", "service") else 1.8
        paths.append([width, [round(v, 1) for pt in path.coords for v in pt]])
        excluded.append(path.buffer(width / 2 + .7))

available = bounds.difference(union_all(excluded))
park = union_all(green)
prepare(available)
prepare(park)
trees = []
for x in range(-1000, 1000, 8):
    for z in range(-1000, 1000, 8):
        a, b = round(x + rng.uniform(-2, 2), 1), round(z + rng.uniform(-2, 2), 1)
        if contains_xy(available, a, b) and contains_xy(park, a, b) and rng.random() < .37:
            trees.extend((a, b))
for w, coords in paths:
    path = LineString(pairs(coords))
    for d in range(6, int(path.length), 13):
        if rng.random() > .56:
            continue
        a, b = path.interpolate(d), path.interpolate(d+1)
        side = rng.choice((-1, 1)) * (w/2 + 2.9)
        x = round(a.x + (b.y-a.y)*side, 1)
        z = round(a.y - (b.x-a.x)*side, 1)
        if contains_xy(available, x, z):
            trees.extend((x, z))
print(len(paths), 'path segments,', len(trees)//2, 'suggested plantings')
Path('data/landscape.json').write_text(json.dumps(dict(paths=paths, trees=trees), separators=(',', ':')))

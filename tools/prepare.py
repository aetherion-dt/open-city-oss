from geo import *
import json, random, re, os, base64
from shapely import ops
from shapely.geometry import box, MultiLineString
from PIL import Image, ImageDraw, ImageFilter

rng = random.Random(41)
A = 1344
SZ = 4096
sc = SZ / (2 * A)
bound = box(-A, -A, A, A)


def polygons(g):
    if g.geom_type == "Polygon":
        yield g
    elif hasattr(g, "geoms"):
        for p in g.geoms:
            yield from polygons(p)


def flat(p):
    return [round(v, 1) for pair in p for v in pair]


def num(s):
    if s:
        m = re.search(r"\d+(?:\.\d+)?", s)
        if m:
            return float(m[0])
    return 0


def pixels(p):
    return [(round((x + A) * sc), round((z + A) * sc)) for x, z in p]


def mk(i, p, t):
    g = Polygon(p).buffer(0)
    if g.area < 0.1 or not g.intersects(bound):
        return
    part = "building:part" in t
    name = t.get("name:en") or t.get("name") or ""
    kind = t.get("building") or "part"
    h = num(t.get("height"))
    n = num(t.get("building:levels"))
    low = num(t.get("min_height")) or num(t.get("building:min_level")) * 3.4
    mode = 0 if h else 1 if n else 2
    if not h:
        h = (
            n * 3.4
            if n
            else 4
            if g.area < 100 or kind in ("garage", "roof", "shed")
            else 12
            if g.area > 2900
            else rng.uniform(8, 19)
            if g.centroid.x < -500 or g.area < 500
            else rng.uniform(19, 39)
        )
    if i == "446646206":
        h = 14
        mode = 2
    for s in polygons(g):
        if s.area < 0.1:
            continue
        x, z = s.centroid.coords[0]
        if h <= low:
            low = 0
        buildings.append(
            [
                i,
                name,
                round(x, 1),
                round(z, 1),
                round(h, 1),
                round(low, 1),
                mode,
                flat(s.simplify(0.08 if h > 300 else 0.32).exterior.coords[:-1]),
                int(part),
                int(n),
                kind,
                round(s.area),
            ]
        )


buildings = []
water = []
jets = []
roads = []
parks = []
blocks = []
parts = []
trails = []
main = []
shores = []
for id, (p, t) in ways.items():
    if len(p) < 2:
        continue
    if p[0] == p[-1] and len(p) > 3:
        if "building" in t or "building:part" in t:
            if (
                t.get("building") != "no"
                and t.get("building:part") != "no"
                and "indoor" not in t
            ):
                mk(id, p, t)
        if t.get("natural") == "water" or t.get("leisure") == "swimming_pool":
            g = Polygon(p).buffer(0).intersection(bound)
            for s in polygons(g):
                if s.area > 25:
                    water.append(flat(s.simplify(0.3).exterior.coords[:-1]))
                    if s.area > 1500:
                        shores.append(flat(s.exterior.coords))
        if (
            t.get("landuse") in ("grass", "forest", "meadow", "recreation_ground")
            or t.get("natural") in ("wood", "grassland", "scrub")
            or t.get("leisure") in ("garden", "park", "pitch")
        ):
            parks.append(p)
        if (
            t.get("landuse") in ("construction", "commercial", "retail", "residential")
            or t.get("amenity") == "parking"
        ):
            blocks.append(p)
    h = t.get("highway", "")
    if (
        h
        and t.get("tunnel") not in ("yes", "building_passage")
        and not t.get("layer", "0").startswith("-")
        and "indoor" not in t
        and "level" not in t
    ):
        k = h.split("_")[0]
        w = {
            "motorway": 18,
            "trunk": 15,
            "primary": 13,
            "secondary": 11,
            "tertiary": 9,
            "residential": 6,
            "unclassified": 6,
            "pedestrian": 4,
            "service": 4,
            "footway": 1.6,
            "cycleway": 1.5,
            "path": 1.3,
        }.get(k, 0)
        if not w:
            continue
        if "link" in h:
            w *= 0.57
        g = LineString(p).intersection(bound)
        if g.is_empty:
            continue
        for s in getattr(g, "geoms", [g]):
            if s.length < 1:
                continue
            p = list(s.coords)
            roads.append((w, p))
            if w >= 5 and s.length > 8:
                trails.append([round(w, 1), flat(p)])
for r in root.iter("relation"):
    id = r.get("id")
    if id in ("18195959", "1715611", "15670582"):
        lines = [
            ways[e.get("ref")][0] for e in r.iter("member") if e.get("role") == "outer"
        ]
        for s in ops.polygonize(lines):
            if id == "15670582":
                jets.append(flat(s.exterior.coords))
            else:
                mk("r" + id, list(s.exterior.coords), tags(r))
print(len(jets), len(buildings), len(water), len(trails))
assert len(jets) == 7 and any(b[0] == "r18195959" for b in buildings)
img = Image.new("RGB", (SZ, SZ), (53, 60, 72))
draw = ImageDraw.Draw(img)
for p in blocks:
    draw.polygon(pixels(p), fill=(60, 65, 74), outline=(68, 71, 80))
for p in parks:
    draw.polygon(pixels(p), fill=(23, 59, 58), outline=(28, 68, 67))
for w, p in sorted(roads):
    path = pixels(p)
    if w < 3:
        draw.line(path, fill=(92, 91, 91), width=2)
    else:
        for pad, col in [(4, (76, 77, 85)), (2, (125, 114, 101)), (0, (34, 40, 52))]:
            draw.line(path, fill=col, width=int(sc * (w + pad)), joint="curve")
        if w > 6:
            draw.line(path, fill=(106, 96, 86), width=1)
for p in shores:
    pts = list(zip(p[::2], p[1::2]))
    draw.line(pixels(pts), fill=(151, 143, 121), width=round(sc * 5))
for b in buildings:
    p = pixels(list(zip(b[7][::2], b[7][1::2])))
    draw.polygon(p, fill=(38, 42, 51), outline=(90, 87, 80), width=3)
img.save("data/ground.jpg", quality=87, optimize=True)
json.dump(
    dict(b=buildings, w=water, j=jets, t=trails, s=shores),
    open("data/map.json", "w"),
    ensure_ascii=False,
    separators=(",", ":"),
)
print(collections.Counter(b[6] for b in buildings))

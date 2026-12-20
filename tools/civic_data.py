"""Reduce local OSM XML extracts to public places and outdoor path segments."""

import json, math
from pathlib import Path
from xml.etree import ElementTree as ET


def category(t):
    if t.get("highway") == "bus_stop" or t.get("railway") == "subway_entrance":
        return "transit"
    if t.get("amenity") in ("hospital", "clinic", "pharmacy", "doctors"):
        return "health"
    if t.get("amenity") in (
        "school",
        "kindergarten",
        "college",
        "university",
        "library",
    ):
        return "school"
    if t.get("leisure") in ("park", "playground", "garden"):
        return "park"
    if t.get("amenity") == "marketplace" or t.get("shop") in (
        "supermarket",
        "mall",
        "convenience",
        "department_store",
    ):
        return "shop"
    if t.get("amenity") in (
        "bench",
        "toilets",
        "drinking_water",
        "bicycle_rental",
        "shelter",
    ):
        return "public"


def extract(city):
    r = json.loads(Path(f"data/{city}.json").read_text())
    root = ET.parse(f".cache/{city}.osm").getroot()
    xy = {
        n.get("id"): (
            round(
                (float(n.get("lon")) - r["lon"])
                * 111320
                * math.cos(math.radians(r["lat"])),
                1,
            ),
            round((r["lat"] - float(n.get("lat"))) * 111320, 1),
        )
        for n in root.findall("node")
    }
    places = []
    paths = []
    seen = set()
    trees, links, ids = [], [], {}
    for obj in root:
        if obj.tag not in ("node", "way"):
            continue
        tags = {n.get("k"): n.get("v") for n in obj.findall("tag")}
        if not tags or tags.get("access") in ("no", "private"):
            continue
        pts = (
            [xy[obj.get("id")]]
            if obj.tag == "node"
            else [xy[n.get("ref")] for n in obj.findall("nd") if n.get("ref") in xy]
        )
        if (
            tags.get("natural") == "tree"
            and obj.tag == "node"
            and max(map(abs, pts[0])) <= r["width"] / 2
        ):
            trees.append(pts[0])
        if not pts:
            continue
        if (
            tags.get("highway") in ("footway", "pedestrian", "path", "steps")
            and not any(
                tags.get(k) not in ("no", "0", None)
                for k in (
                    "indoor",
                    "tunnel",
                    "bridge",
                    "area",
                    "layer",
                    "level",
                    "covered",
                )
            )
            and tags.get("foot") not in ("no", "private")
        ):
            refs = [n.get("ref") for n in obj.findall("nd") if n.get("ref") in xy]
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                key = tuple(sorted([a, b]))
                if (
                    key in seen
                    or math.dist(a, b) < 0.5
                    or any(abs(v) > r["width"] / 2 for v in a + b)
                ):
                    continue
                seen.add(key)
                paths.append(a + b)
                links.append([ids.setdefault(k, len(ids)) for k in refs[i : i + 2]])
        kind = category(tags)
        if not kind:
            continue
        if len(pts) > 1 and pts[0] == pts[-1]:
            pts.pop()
        x, z = [round(sum(v) / len(v), 1) for v in zip(*pts)]
        if max(abs(x), abs(z)) > r["width"] / 2:
            continue
        typ = next(
            (
                tags[k]
                for k in ("amenity", "railway", "highway", "leisure", "shop")
                if k in tags
            ),
            "",
        )
        places.append(
            [
                x,
                z,
                kind,
                tags.get("name:ko") or tags.get("name", ""),
                tags.get("name:en", ""),
                typ,
                obj.tag + "/" + obj.get("id"),
            ]
        )
    print(
        city,
        len(places),
        len(paths),
        {
            k: sum(p[2] == k for p in places)
            for k in ("park", "shop", "public", "school", "health", "transit")
        },
    )
    return dict(places=places, paths=paths, trees=trees, links=links)


if __name__ == "__main__":
    Path("data/civic.json").write_text(
        json.dumps(
            {key: extract(key) for key in ["sel", "tyo", "nyc", "sin"]},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n"
    )

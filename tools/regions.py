"""Convert local OSM XML extracts to compact Open City scene files.

Only geometry and selected feature tags are passed to the scene builder.
The source bounds and projection origin are stored with each scene.
"""

from pathlib import Path
from xml.etree import ElementTree
import json, subprocess, sys
from shapely import box, get_parts
from shapely.ops import polygonize, unary_union


def water(root, key):
    relation_id = {"sel": "9856886", "sin": "9542146"}.get(key)
    if not relation_id:
        return []
    if key == "sin":
        root = ElementTree.parse(".cache/marina.osm").getroot()
    rel = root.find("relation[@id='" + relation_id + "']")
    coord = {
        n.get("id"): (float(n.get("lon")), float(n.get("lat")))
        for n in root.findall("node")
    }
    lines = {
        w.get("id"): [coord[n.get("ref")] for n in w.findall("nd")]
        for w in root.findall("way")
    }

    def rings(role):
        return unary_union(
            list(
                polygonize(
                    [
                        lines[m.get("ref")]
                        for m in rel.findall("member")
                        if m.get("role") == role
                    ]
                )
            )
        )

    clip = (
        box(127.091, 37.505, 127.114, 37.521)
        if key == "sel"
        else box(103.85, 1.275, 103.866, 1.291)
    )
    area = (
        rings("outer").difference(rings("inner")).intersection(clip).simplify(0.000012)
    )

    def coords(ring):
        return [dict(lat=y, lon=x) for x, y in ring.coords]

    return [
        dict(
            id=int(relation_id),
            tags=dict(natural="water"),
            geometry=coords(poly.exterior),
            holes=[coords(r) for r in poly.interiors],
        )
        for poly in get_parts(area)
        if poly.geom_type == "Polygon"
    ]


for key in sys.argv[1:] or ["sel", "nyc", "tyo", "sin"]:
    if key not in ("sel", "nyc", "tyo", "sin"):
        raise ValueError("Unknown preset")
    root = ElementTree.parse(Path(".cache") / (key + ".osm")).getroot()
    points = {
        n.get("id"): dict(lat=float(n.get("lat")), lon=float(n.get("lon")))
        for n in root.findall("node")
    }
    ways = water(root, key)
    print(key, "water bodies", len(ways))
    names = {}
    omit = set()
    for r in root.findall("relation"):
        tags = {t.get("k"): t.get("v") for t in r.findall("tag")}
        if tags.get("type") != "building":
            continue
        parts = [m.get("ref") for m in r.findall("member") if m.get("role") == "part"]
        if len(parts) < 3:
            continue
        if r.get("id") == "2098969":
            omit.add("34633854")
        for member in parts:
            names[member] = tags.get("name:ko") or tags.get("name", "")
    for w in root.findall("way"):
        tags = {t.get("k"): t.get("v") for t in w.findall("tag")}
        if w.get("id") in omit:
            continue
        if w.get("id") in names and not tags.get("name"):
            tags["name"] = names[w.get("id")]
        if (
            not {"building", "building:part", "highway", "natural", "leisure"}
            & tags.keys()
        ):
            continue
        ways.append(
            dict(
                id=int(w.get("id")),
                tags=tags,
                geometry=[points[n.get("ref")] for n in w.findall("nd")],
            )
        )
    subprocess.run(
        ["node", "tools/region.mjs", key], check=True, input=json.dumps(ways).encode()
    )

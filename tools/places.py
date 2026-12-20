"""Extract a small gazetteer from the same OSM extracts as the building models."""

from pathlib import Path
import json
import gzip
import xml.etree.ElementTree as ET


def labels(tags):
    street = tags.get("addr:street") or tags.get("addr:place", "")
    number = tags.get("addr:housenumber", "")
    order = (
        [street, number] if any("가" <= c <= "힣" for c in street) else [number, street]
    )
    address = " ".join(filter(None, order)) if street else ""
    names = [
        tags.get(k) for k in ("name", "name:ko", "name:en", "alt_name", "short_name")
    ]
    return [address, *dict.fromkeys(n for n in names if n)]


result = {}
for key in ("sel", "nyc", "dxb", "sin", "tyo"):
    data = json.loads(
        Path("data", ("map" if key == "dxb" else key) + ".json").read_text()
    )
    buildings = {b[0]: b[1] for b in data.get("map", data)["b"]}
    found = {}
    with (
        gzip.open(".cache/center.osm.gz")
        if key == "dxb"
        else open(".cache/" + key + ".osm", "rb")
    ) as source:
        for way in ET.parse(source).findall("way"):
            uid = way.get("id")
            if uid not in buildings:
                continue
            tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
            address, *names = labels(tags)
            names = [n for n in names if n != buildings[uid]]
            if address or names:
                found[uid] = [address, *names]
    print(key, len(found), sum(bool(row[0]) for row in found.values()))
    result[key] = found
Path("data/places.json").write_text(
    json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
)

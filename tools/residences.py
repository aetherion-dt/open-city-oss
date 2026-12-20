"""Select residential footprints from local OSM extracts matching the bundled maps."""

import json
from pathlib import Path
import xml.etree.ElementTree as ET

result = {}
for city in ("sel", "tyo", "nyc", "sin"):
    district = json.loads(Path(f"data/{city}.json").read_text())
    ids = {
        way.get("id")
        for _, way in ET.iterparse(f".cache/{city}.osm")
        if way.tag == "way"
        and any(
            tag.get("k") == "building"
            and tag.get("v")
            in ("apartments", "residential", "house", "detached", "terrace")
            for tag in way.findall("tag")
        )
    }
    result[city] = [
        {"x": x, "z": z}
        for key, _, x, z, *_ in district["map"]["b"]
        if key in ids and max(abs(x), abs(z)) <= district["width"] / 2
    ]
Path("data/residences.json").write_text(
    json.dumps(result, separators=(",", ":")) + "\n"
)

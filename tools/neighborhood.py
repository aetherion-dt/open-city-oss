"""Extract mapped destinations and route relations from the Civic Lab OSM snapshots."""

import json, math
from pathlib import Path
from xml.etree import ElementTree as ET


def extract(city):
    r = json.loads(Path(f"data/{city}.json").read_text())
    root = ET.parse(f".cache/{city}.osm").getroot()
    h = r["width"] / 2

    def tags(e):
        return {v.get("k"): v.get("v") for v in e.findall("tag")}

    nodes = {n.get("id"): n for n in root.findall("node")}
    xy = {
        k: (
            round(
                (float(n.get("lon")) - r["lon"])
                * 111320
                * math.cos(math.radians(r["lat"])),
                1,
            ),
            round((r["lat"] - float(n.get("lat"))) * 111320, 1),
        )
        for k, n in nodes.items()
    }
    ways = {
        n.get("id"): [v.get("ref") for v in n.findall("nd")]
        for n in root.findall("way")
    }

    def inside(p):
        return max(map(abs, p)) <= h

    def place(n, x, z, kind):
        t = tags(n)
        return dict(
            x=x,
            z=z,
            kind=kind,
            name=t.get("name:ko") or t.get("name", ""),
            en=t.get("name:en", ""),
            ref=n.tag + "/" + n.get("id"),
        )

    spots = []
    for e in root:
        if e.tag not in ("node", "way"):
            continue
        t = tags(e)
        if not t.get("name") or t.get("access") in ("private", "no"):
            continue
        if t.get("amenity") == "marketplace":
            kind = "market"
        elif t.get("leisure") in ("garden", "park"):
            kind = "park"
        elif t.get("amenity") in (
            "theatre",
            "cinema",
            "arts_centre",
            "library",
            "events_venue",
        ) or t.get("tourism") in ("museum", "gallery"):
            kind = "culture"
        elif t.get("tourism") in ("attraction", "viewpoint") or t.get("historic") in (
            "monument",
            "memorial",
        ):
            kind = "sight"
        elif t.get("shop") in ("mall", "department_store", "supermarket"):
            kind = "shop"
        else:
            continue
        a = (
            [xy[e.get("id")]]
            if e.tag == "node"
            else [xy[i] for i in ways[e.get("id")] if i in xy]
        )
        if not a:
            continue
        p = [round(sum(v) / len(a), 1) for v in zip(*a)]
        if inside(p) and not any(
            s["name"] == (t.get("name:ko") or t["name"])
            and math.dist(p, [s["x"], s["z"]]) < 100
            for s in spots
        ):
            spots.append(place(e, *p, kind))
    lines = {}
    stops = {}
    for e in root.findall("relation"):
        t = tags(e)
        mode = t.get("route")
        if mode not in ("bus", "subway") or not t.get("ref"):
            continue
        key = mode + " " + t["ref"]
        line = lines.setdefault(
            key, dict(mode=mode, ref=t["ref"], segments={}, stops=[], relations=[])
        )
        line["relations"].append(e.get("id"))
        for m in e.findall("member"):
            i = m.get("ref")
            if (
                m.get("type") == "node"
                and i in xy
                and inside(xy[i])
                and (
                    m.get("role", "").startswith(("stop", "platform", "bus_stop"))
                    or tags(nodes[i]).get("highway") == "bus_stop"
                )
            ):
                s = stops.setdefault(i, place(nodes[i], *xy[i], mode) | dict(lines=[]))
                if key not in s["lines"]:
                    s["lines"].append(key)
                    line["stops"].append(i)
            if m.get("type") == "way" and not m.get("role"):
                ids = ways.get(i, [])
                for a, b in zip(ids, ids[1:]):
                    if a not in xy or b not in xy:
                        continue
                    if any(
                        min(xy[a][j], xy[b][j]) > h or max(xy[a][j], xy[b][j]) < -h
                        for j in (0, 1)
                    ):
                        continue
                    line["segments"][tuple(sorted((a, b)))] = xy[a] + xy[b]
    lines = {k: v for k, v in lines.items() if v["stops"] or v["segments"]}
    for l in lines.values():
        l["segments"] = list(l["segments"].values())
    return dict(spots=spots, stops=stops, lines=lines)


if __name__ == "__main__":
    data = {k: extract(k) for k in ["sel", "tyo", "nyc", "sin"]}
    Path("data/neighborhood.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    )

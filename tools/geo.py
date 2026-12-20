import gzip, xml.etree.ElementTree as ET, collections, math
from shapely.geometry import Polygon, LineString, Point

root = ET.parse(gzip.open(".cache/center.osm.gz"))


def tags(el):
    return {e.get("k"): e.get("v") for e in el.iter("tag")}


nodes = {
    n.get("id"): (
        round((float(n.get("lon")) - 55.2744) * 100810, 2),
        round((25.1972 - float(n.get("lat"))) * 110776, 2),
    )
    for n in root.iter("node")
}
ways = {
    w.get("id"): ([nodes[e.get("ref")] for e in w.iter("nd")], tags(w))
    for w in root.iter("way")
}
if __name__ == "__main__":
    for id, (p, t) in ways.items():
        if len(p) < 3:
            continue
        g = Polygon(p)
        x, y = map(round, g.centroid.coords[0])
        name = t.get("name:en", t.get("name", ""))
        if (
            (
                ("building" in t or "building:part" in t)
                and (
                    name
                    or math.hypot(x, y) < 110
                    or "height" in t
                    and float(t["height"].split(" ")[0]) >= 175
                )
            )
            or (t.get("natural") == "water" and g.area > 5000)
            or t.get("amenity") == "fountain"
        ):
            if math.hypot(x, y) < 1100:
                print(
                    id,
                    x,
                    y,
                    int(g.area),
                    name,
                    t.get("building", "P"),
                    t.get("height", ""),
                    t.get("min_height", ""),
                    t.get("building:levels", ""),
                    t.get("natural", ""),
                )
    print(collections.Counter([t.get("highway") for p, t in ways.values()]))
    for r in root.iter("relation"):
        t = tags(r)
        if t.get("type") in ["building", "multipolygon"] and (
            t.get("name:en") or t.get("natural") == "water"
        ):
            print(
                "rel",
                r.get("id"),
                t.get("name:en"),
                t.get("natural"),
                len(r.findall("member")),
            )

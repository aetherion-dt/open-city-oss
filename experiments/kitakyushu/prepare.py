"""Reduce the Kitakyushu records and the two PLATEAU extracts to viewer inputs.

Use Python 3.12 with the versions in requirements.txt. All source files are
validated against inputs.json. Use a separate directory for the raw records.
"""

import argparse
import concurrent.futures
import datetime
import gzip
import hashlib
import json
import lzma
import math
from pathlib import Path
import struct
import subprocess
import zipfile
import zlib

import DracoPy
import mapbox_vector_tile as mvt
import mercantile
import numpy as np
import openpyxl
from pyproj import Transformer
import shapely as shp

manifest = json.loads(Path(__file__).with_name("inputs.json").read_text())


def fetch_one(name):
    item = manifest[name]
    path = base / name
    if not path.exists() and item["group"] != "energy":
        if not opt.fetch:
            raise FileNotFoundError(name)
        raw = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--compressed",
                "--max-time",
                "45",
                "--retry",
                "2",
                "--max-filesize",
                "12000000",
                item["url"],
            ],
            stdout=subprocess.PIPE,
            check=True,
        ).stdout
        if hashlib.sha256(raw).hexdigest() != item["sha256"]:
            raise ValueError(name)
        path.write_bytes(raw)
    if hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
        raise ValueError(name)


def download_energy():
    url = "https://ndownloader.figshare.com/files/45849783"
    tail = 56982272
    root = base

    def getrg(start, end):
        b = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--max-time",
                "25",
                "--retry",
                "2",
                "--range",
                f"{start}-{end}",
                "--max-filesize",
                str(end - start + 1),
                url,
            ],
            check=True,
            capture_output=True,
        ).stdout
        assert len(b) == end - start + 1
        return b

    if not (root / "zend").exists():
        (root / "zend").write_bytes(getrg(tail, 57005343))

    def extract(info):
        i, x = info
        dst = root / (str(i) + ".xlsx")
        print(i, x.filename, flush=True)
        if dst.exists():
            return
        s = x.header_offset + tail
        chunk = getrg(s, s + x.compress_size + 256)
        assert chunk[:4] == b"PK\003\004"
        name, attr = struct.unpack_from("<HH", chunk, 26)
        assert chunk[30 : 30 + name].decode() == x.filename
        # Local header offsets are relative to the in-memory range
        head = 30 + name + attr
        assert x.compress_type in (95, 0, 8)
        data = chunk[head : head + x.compress_size]
        if x.compress_type == 8:
            data = zlib.decompress(data, -15)
        if x.compress_type == 95:
            data = lzma.decompress(data)
        assert len(data) == x.file_size and zlib.crc32(data) == x.CRC
        assert manifest[dst.name]["path"] == x.filename
        dst.write_bytes(data)

    with zipfile.ZipFile(root / "zend") as f:
        pairs = [
            (i, x)
            for i, x in enumerate(f.infolist())
            if x.filename.endswith("__2018.xlsx")
        ]
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as e:
            list(e.map(extract, pairs))


def station():
    w = openpyxl.load_workbook(base / "ko25.xlsx", read_only=True, data_only=True)
    dates = ["2025-11-02", "2025-11-03", "2025-11-04"]
    cols = {
        "1": [2, 5, 8],
        "2": [14, 17],
        **{str(k): [23 + 3 * (k - 3)] for k in range(3, 13)},
    }
    out = []
    for ix, date in enumerate(dates):
        sh = w.worksheets[ix + 2]
        d = list(sh.values)
        # Date in the cell and survey description agree. The third tab retains an older name.
        assert f"（2025）年11月{ix + 2}日" in d[0][0]
        stages = []
        for h, row in enumerate([*range(6, 34, 3), *range(39, 52, 3)], start=9):
            assert d[row - 2][0] == f"{h}時台"
            lines = []
            for key, idx in cols.items():
                vals = [d[row][k : k + 3] for k in idx]
                if all(all(x == None for x in v) for v in vals):
                    lines.append(None)
                    continue
                assert all(t == a + b for a, b, t in vals), (ix, h, key, vals)
                for k in idx:
                    for z in range(3):
                        assert d[row][k + z] == d[row - 2][k + z] + d[row - 1][k + z], (
                            h,
                            ix,
                            key,
                            vals,
                        )
                A, B, S = [sum(v) for v in zip(*vals)]
                if key == "1" or key == "2":
                    a, b, t = d[row][idx[-1] + 3 : idx[-1] + 6]
                    assert (
                        a + b == t
                        and abs(a - A) <= 2
                        and abs(b - B) <= 2
                        and abs(S - t) <= 3
                    )
                    A, B = a, b
                lines.append(
                    [A, B, [list(v[:2]) for v in vals]] if len(vals) > 1 else [A, B]
                )
            stages.append(lines)
        assert len(stages) == 15
        for i, k in enumerate(cols):
            vals = [r[i] for r in stages if r[i]]
            sums = [sum(v[z] for v in vals) for z in [0, 1]]
            idx = cols[k]
            if k in ("1", "2"):
                idx = [idx[-1] + 3]
            assert sums == [sum(d[57][j + z] for j in idx) for z in (0, 1)], (
                ix,
                k,
                sums,
            )
        out.append({"date": date, "hours": stages})
    return out


def meters():
    out = {}
    for key, meta in manifest.items():
        if meta["group"] != "energy":
            continue
        wb = openpyxl.load_workbook(base / key, data_only=True, read_only=True)
        series = []
        for i, row in enumerate(wb.active.iter_rows(min_row=2, values_only=True)):
            timestamp = datetime.datetime.strptime(row[0], "%Y %m-%d %H:%M")
            assert timestamp == datetime.datetime(2018, 1, 1) + datetime.timedelta(
                hours=i
            )
            supply, ret, flow, load, *_ = row[1:]
            assert abs((supply - ret) * flow * 7 / 6 - load) < 1e-6
            series.append([supply, ret, flow, round(load, 3)])
        wb.close()
        assert len(series) == 8760
        out[Path(key).stem] = series
    return out


def loadtiles(infile, key, lon, lat, kx, ky):
    catalog = json.loads((base / infile).read_text())
    src = manifest[infile]["url"]

    def visit(r):
        if "content" in r:
            c = r["content"]
            x, y, X, Y = (math.degrees(f) for f in c["boundingVolume"]["region"][:4])
            if X > lon - kx and x < lon + kx and Y > lat - ky and y < lat + ky:
                yield (c.get("uri", c.get("url")), src, bool(r.get("children")), key)
        for e in r.get("children", []):
            yield from visit(e)

    return list(visit(catalog["root"]))


def extract(data):
    magic, v, n, f, fb, b, bb = struct.unpack_from("<4s6I", data)
    assert magic == b"b3dm"
    feature = json.loads(data[28 : 28 + f])
    begin = 28 + f + fb
    batch = json.loads(data[begin : begin + b])
    p = begin + b + bb
    h, v, total, s, k = struct.unpack_from("<4sIII4s", data, p)
    assert h == b"glTF"
    model = json.loads(data[p + 20 : p + 20 + s])
    payload = data[p + 20 + s + 8 :]
    return feature, batch, model, payload


xf = Transformer.from_crs(4978, 4979, always_xy=True).transform
origins = {"w": (130.7106, 33.88937), "k": (130.8801, 33.8849)}


def bldgs(prefix, root):
    if prefix == "w":
        tasks = loadtiles("wakamatsu", "w", 130.71098, 33.88765, 0.0053, 0.0035)
    else:
        tasks = loadtiles("kokura", "k", 130.8821, 33.8851, 0.005, 0.004)
    origin = origins[prefix]
    for f, src, par, key in tasks:
        if par:
            continue
        name = key + f.split("/")[-1]
        a, bt, model, data = extract((root / name).read_bytes())
        assert len(model["meshes"]) == 1 and len(model["meshes"][0]["primitives"]) == 1
        assert np.allclose(
            model["extensions"]["CESIUM_RTC"]["center"][0], -3450000, rtol=0.02
        )
        ext = model["meshes"][0]["primitives"][0]["extensions"][
            "KHR_draco_mesh_compression"
        ]
        view = model["bufferViews"][ext["bufferView"]]
        p = view.get("byteOffset", 0)
        d = DracoPy.decode(data[p : p + view["byteLength"]])
        # glTF Y-up to ECEF Z-up, then a small local plane, east and south in metres.
        pts = d.points[:, [0, 2, 1]] * [1, -1, 1] + np.array(
            model["extensions"]["CESIUM_RTC"]["center"]
        )
        g = np.array(xf(*pts.T)).T
        g = (g - np.array([*origin, 0])) * [
            111319.49 * math.cos(math.radians(origin[1])),
            -110922,
            1,
        ]
        ids = (
            d.get_attribute_by_unique_id(ext["attributes"]["_BATCHID"])["data"]
            .reshape(-1)
            .astype(int)
        )
        assert np.all(np.ptp(ids[d.faces], axis=1) == 0)
        labels = ids[d.faces[:, 0]]
        for i in np.unique(labels):
            faces = d.faces[labels == i]
            pts = g[faces]
            low, high = pts[:, :, 2].min(), pts[:, :, 2].max()
            roof = pts[(pts[:, :, 2] > high - 0.15).all(1)]
            if not len(roof):
                roof = pts[(pts[:, :, 2] < low + 0.15).all(1)]
            if not len(roof):
                continue
            polys = shp.union_all(shp.polygons(roof[:, :, :2]), grid_size=0.05)
            if not polys.is_valid:
                polys = shp.make_valid(polys)
            for j, poly in enumerate(shp.get_parts(polys)):
                if poly.area < 12 or poly.geom_type != "Polygon":
                    continue
                poly = poly.simplify(0.32, preserve_topology=True)
                center = poly.representative_point()
                ht = bt["bldg:measuredHeight"][i]
                if ht is None or ht < 0.02:
                    ht = high - low
                bid = f"{name.split('.')[0][5:]}-{i}" + (f"-{j}" if j else "")

                def ring(r):
                    return [round(y, 1) for q in list(r.coords)[:-1] for y in q]

                rings = [ring(poly.exterior)] + [
                    ring(r) for r in poly.interiors if shp.Polygon(r).area >= 3
                ]
                if ht <= 0:
                    continue
                yield dict(
                    id=bid,
                    h=round(ht, 1),
                    x=round(center.x),
                    y=round(center.y),
                    foot=round(poly.area),
                    rings=rings,
                    name=bt["gml:name"][i] or "",
                    gml=bt["gml_id"][i],
                    span=round(high - low, 1),
                    base=round(low, 1),
                )


extents = {"k": [510, 465], "w": [524, 335]}


def get(p):
    tag, x, y, z = p
    name = base / f"{tag}-{z}-{x}-{y}.mvt"
    blob = name.read_bytes()
    if blob[:2] == b"\x1f\x8b":
        blob = gzip.decompress(blob)
    tiles = mvt.decode(blob, default_options={"y_coord_down": True})
    return x, y, z, next(iter(tiles.values()))


def read(key, tag):
    width, height = extents[key]
    lon, lat = origins[key]
    sx = 111319.49 * math.cos(math.radians(lat))
    sy = 110922
    area = (lon - width / sx, lat - height / sy, lon + width / sx, lat + height / sy)
    bbox = shp.box(-width, -height, width, height)
    jobs = [(tag, x, y, z) for x, y, z in mercantile.tiles(*area, zooms=[16])]
    print(key, tag, len(jobs), flush=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as e:
        for x, y, z, layer in e.map(get, jobs):

            def transform(a):
                l, t = (a / layer["extent"] + [x, y]).T
                lng = l / 2**z * 360 - 180
                phi = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * t / 2**z))))
                return np.array([(lng - lon) * sx, (lat - phi) * sy]).T

            for ft in layer["features"]:
                g = shp.transform(shp.geometry.shape(ft["geometry"]), transform)
                if not g.is_valid:
                    g = shp.make_valid(g)
                if not shp.intersects(g, bbox):
                    continue
                yield shp.intersection(g, bbox), ft["properties"]


def clip(items):
    g = shp.union_all(items, grid_size=0.09).simplify(0.43)

    def ring(r):
        return [round(item, 1) for xy in list(r.coords)[:-1] for item in xy]

    return [
        [ring(p.exterior)] + [ring(r) for r in p.interiors if shp.Polygon(r).area > 3]
        for p in shp.get_parts(g)
        if p.geom_type == "Polygon" and p.area > 7
    ]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--fetch", action="store_true")
    opt = parser.parse_args()
    if not __debug__:
        raise RuntimeError("Source cross-checks require assertions")
    base = opt.cache
    base.mkdir(exist_ok=True, parents=True)
    out = opt.output
    out.mkdir(exist_ok=True, parents=True)
    if opt.fetch and any(
        not (base / k).exists() for k, v in manifest.items() if v["group"] == "energy"
    ):
        download_energy()
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(fetch_one, manifest))
    sites = [
        [225, -252, 16],
        [192, -142, 16],
        [121, -53, 281],
        [-17, -79, 281],
        [-1, 43, 12],
        [17, 135, 281],
        [-26, 162, 12],
        [-53, 288, 12],
        [-117, 111, 281],
        [-263, -75, 295],
        [-292, 84, 280],
        [156, 162, 281],
    ]
    signals = station()
    days = ["2018-07-18", "2018-08-04", "2018-01-24"]
    keys = [["133", "176-81"], ["64", "176-5"], ["110", "176-161"]]
    data = meters()
    samples = []
    for day in days:
        start = (datetime.date.fromisoformat(day) - datetime.date(2018, 1, 1)).days * 24
        samples.append(
            {
                "date": day,
                "hours": [[data[k][start + h] for k, b in keys] for h in range(24)],
            }
        )

    def dump(name, js):
        (out / name).write_text(
            json.dumps(js, ensure_ascii=False, separators=(",", ":")) + "\n"
        )

    dump("readings.json", dict(sites=sites, counts=signals, links=keys, energy=samples))
    for s in ["k", "w"]:
        d = list(bldgs(s, base))
        width, height = extents[s]
        fg = [
            q
            for q in d
            if abs(q["x"]) < width and abs(q["y"]) < height and q["h"] >= 0.3
        ]
        ground = list(read(s, "land"))
        groups = {}
        for a, chars in [
            ("water", ["水面"]),
            ("park", ["公共空地", "山林", "その他自然地"]),
        ]:
            groups[a] = clip(
                [
                    g
                    for g, t in ground
                    if any(
                        (t.get("luse_class") or "").startswith(name) for name in chars
                    )
                ]
            )
        if s == "w":
            for _, key in keys:
                target = next(t for t in fg if t["id"] == key)
                print(target["gml"], target["x"], target["y"], target["foot"])
        roads = clip([g for g, t in read(s, "tran")])
        records = [
            q
            for q in fg
            if q["id"]
            in (s == "w" and ["176-81", "176-5", "176-161"] or ["44-659", "44-230"])
        ]
        land = dict(
            origin=origins[s],
            size=extents[s],
            objects=len(set(x["gml"] for x in fg)),
            anchors={
                q["id"]: {k: q[k] for k in ["x", "y", "h", "gml"]} for q in records
            },
            masses=[
                [q["h"], q["rings"], q["id"] if q in records else None] for q in fg
            ],
            roads=roads,
            **groups,
        )
        dump(("campus" if s == "w" else "center") + ".json", land)
        print(s, len(fg), len(roads), len(land["water"]), land["objects"])

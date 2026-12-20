"""Sample public Landsat Collection 2 L2SP scenes on local 30 m grids.
Optional data preparation dependency: rasterio and requests. No API key.
"""

import json, math, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import rasterio
from rasterio.warp import transform
import requests

api = "https://planetarycomputer.microsoft.com/api/"


def fetch(city):
    r = json.loads(Path("data/" + city + ".json").read_text())
    lat, lon, width = r["lat"], r["lon"], r["width"]
    n = math.ceil(width / 30)
    xs = [
        lon + ((i + 0.5) * 30 - width / 2) / (111320 * math.cos(math.radians(lat)))
        for j in range(n)
        for i in range(n)
    ]
    ys = [
        lat - ((j + 0.5) * 30 - width / 2) / 111320 for j in range(n) for i in range(n)
    ]
    result = requests.get(
        api + "stac/v1/search",
        params={
            "collections": "landsat-c2-l2",
            "bbox": f"{lon - 0.005},{lat - 0.004},{lon + 0.005},{lat + 0.004}",
            "datetime": "2025-06-01/2025-09-30",
            "limit": 50,
        },
        timeout=30,
    ).json()
    for item in sorted(
        result["features"], key=lambda x: x["properties"]["eo:cloud_cover"]
    )[:9]:
        try:

            def band(name):
                url = item["assets"][name]["href"]
                signed = requests.get(
                    api + "sas/v1/sign", params={"href": url}, timeout=25
                ).json()["href"]
                with rasterio.open(signed) as ds:
                    x, y = transform("EPSG:4326", ds.crs, xs, ys)
                    rows, cols = rasterio.transform.rowcol(ds.transform, x, y)
                    a, b = min(rows), min(cols)
                    if (
                        a < 0
                        or b < 0
                        or max(rows) >= ds.height
                        or max(cols) >= ds.width
                    ):
                        raise ValueError()
                    window = rasterio.windows.Window(
                        int(b), int(a), int(max(cols) - b + 1), int(max(rows) - a + 1)
                    )
                    return ds.read(1, window=window)[rows - a, cols - b].tolist()

            qa = band("qa_pixel")
            if sum(not (q & 63) for q in qa) < 0.7 * n * n:
                continue
            temp, red, nir = [band(key) for key in ["lwir11", "red", "nir08"]]
            lst = [
                round(v * 0.00341802 + 149 - 273.15, 1) if v and not (q & 63) else None
                for v, q in zip(temp, qa)
            ]
            ndvi = []
            for a, b, q in zip(red, nir, qa):
                x, y = a * 0.0000275 - 0.2, b * 0.0000275 - 0.2
                ndvi.append(
                    round((y - x) / (y + x), 2)
                    if min(x, y) > 0 and not (q & 63)
                    else None
                )
            if sum(v != None for v in lst) < n * n * 0.6:
                continue
            print(city, item["id"], sum(v != None for v in lst), flush=True)
            model = dict(
                scene=item["id"],
                utc=item["properties"]["datetime"],
                n=n,
                lst=lst,
                ndvi=ndvi,
            )
            Path(".cache/v53/" + city + ".json").write_text(json.dumps(model))
            return
        except Exception as e:
            print(city, item["id"], type(e).__name__, flush=True)
    raise RuntimeError(city)


if __name__ == "__main__":
    keys = ["sel", "tyo", "nyc", "sin"]
    Path(".cache/v53").mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(3) as executor:
        list(executor.map(fetch, sys.argv[1:] or keys))
    Path("data/thermal.json").write_text(
        json.dumps(
            {
                k: json.loads(Path(".cache/v53/" + k + ".json").read_text())
                for k in keys
            },
            separators=(",", ":"),
        )
        + "\n"
    )

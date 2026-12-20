import gzip, urllib.request, xml.etree.ElementTree as ET
import os

os.makedirs(".cache", exist_ok=True)
url = "https://api.openstreetmap.org/api/0.6/map?bbox=55.261,25.185,55.287,25.209"
req = urllib.request.Request(
    url,
    headers={
        "User-Agent": "AetherionDowntownAtlas/0.1 (local 3D osm extract)",
        "Accept-Encoding": "gzip",
    },
)
try:
    d = urllib.request.urlopen(req, timeout=55).read()
except urllib.error.HTTPError as e:
    print(e.read()[:300])
    raise
if d[:2] == b"\x1f\x8b":
    d = gzip.decompress(d)
print(len(d), len(ET.fromstring(d).findall("node")))
with gzip.open(".cache/center.osm.gz", "wb") as f:
    f.write(d)

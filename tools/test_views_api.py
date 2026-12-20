"""Use public fixtures to verify the local multi-photo boundary and rejection paths."""

import base64
import json
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image

origin = "http://127.0.0.1:8358"


def send(images, code, header=None, source=origin):
    sizes = header if header is not None else ",".join(str(len(im)) for im in images)
    req = Request(
        origin + "/views",
        data=b"".join(images),
        headers={"Origin": source, "X-Photo-Sizes": sizes, "X-Local-Photo": "1"},
    )
    try:
        with urlopen(req, timeout=45) as reply:
            assert reply.status == code
            return json.load(reply)
    except HTTPError as exc:
        assert exc.code == code, exc.code
        return json.load(exc)


a, b, obs, other = [
    Path("data", name + ".jpg").read_bytes()
    for name in ["address", "test-window", "observatory", "ground"]
]
send([b"bad", b"bad"], 403, source="https://example.org")
send([b"bad", b"bad"], 400)
send([b"bad"], 413)
send([b"xx"] * 5, 413)
send([b"xx"], 413, "1,2")
assert send([a, other], 422)["error"] == "location"
assert send([a, obs], 422)["error"] == "overlap"
assert send([a, a], 422)["error"] == "duplicate"
data = send([a, b], 200)
assert data["pairs"][0]["accepted"] and data["pairs"][0]["median"] < 3
for shot in data["shots"]:
    im = Image.open(BytesIO(base64.b64decode(shot["image"].split(",")[1])))
    assert not im.getexif() and im.size == (shot["width"], shot["height"])
print(
    "PASS two photos, malformed lengths, duplicate, disconnected views, outside references and stripped output"
)

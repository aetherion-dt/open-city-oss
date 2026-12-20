"""Test the real loopback upload endpoint with independent photo bytes."""

import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

root = Path(__file__).resolve().parents[1]
origin = "http://127.0.0.1:8358"


def post(photo, expected, source=origin):
    req = Request(
        origin + "/pose",
        data=photo,
        headers={"Origin": source, "X-Local-Photo": "1", "Content-Type": "image/jpeg"},
    )
    try:
        with urlopen(req, timeout=18) as r:
            assert expected == r.status
            body = json.load(r)
            assert body.pop("image").startswith("data:image/jpeg;base64,")
            return body
    except HTTPError as e:
        assert e.code == expected, (e.code, expected)
        print("Rejected", e.code)


post(b"bad", 403, "https://example.org")
post(b"bad", 400)
post((root / "data/ground.jpg").read_bytes(), 422)
result = post((root / "data/test-window.jpg").read_bytes(), 200)
assert result["reference"] == "address" and result["inliers"] > 100
assert len(result["checks"]) > 100
assert result["refinement"]["status"] == "accepted"
assert result["pose"] == result["refinement"]["candidate"]
print("Local photo upload OK", {k: v for k, v in result.items() if k != "checks"})

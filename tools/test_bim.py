from pathlib import Path
import json, ifcopenshell, ifcopenshell.validate
import urllib.request, urllib.error

data = Path("data/Lab04.ifc")
log = ifcopenshell.validate.json_logger()
f = ifcopenshell.open(data)
ifcopenshell.validate.validate(f, log)
assert not log.statements, log.statements[:1]
assert len(f.by_type("IfcBuildingStorey")) == 4
origin = "http://127.0.0.1:8358"


def post(buf, status, host=origin):
    req = urllib.request.Request(
        origin + "/ifc", data=buf, headers={"Origin": host, "X-Local-IFC": "1"}
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as r:
            assert r.status == status
            return json.load(r)
    except urllib.error.HTTPError as e:
        assert e.code == status


post(b"bad", 403, "https://example.org")
post(b"bad", 422)
raw = data.read_bytes()
assert urllib.request.urlopen(origin + "/Lab04.ifc").read() == raw
sample = post(raw, 200)
saved = json.loads(Path("data/bim.json").read_text())
assert sample == saved
assert sample["skipped"] == 0 and len(sample["objects"]) == 234
ahu = next(o for o in sample["objects"] if o["label"] == "AHU-01")
assert ahu["props"]["Lab.Power_kW"] == "12"
assert f.by_guid(ahu["guid"]).Name == "AHU-01"
print(
    "PASS IFC4 schema, local import, 234 meshes, AHU-01 properties and error handling"
)

"""Run against a distinct, non-reference camera image and negative cases."""

from unittest.mock import patch

import numpy as np
from localize import (
    DATA,
    REFS,
    Image,
    build_refs,
    estimate,
    load,
    metadata,
    project_pixels,
    reserve_cells,
    score_refinement,
)

refs = build_refs()
assert "test-window" not in [r[0] for r in REFS]
test = Image.open(DATA / "test-window.jpg")
assert metadata(test) is None
answer = estimate(None, load(test), refs)
print({k: v for k, v in answer.items() if k != "checks"})
q = answer["pose"]
check = np.array(answer["checks"])
assert (
    len(check) > 100 and reserve_cells(check, answer["width"], answer["height"]).all()
)
size = np.array([answer["width"], answer["height"]])
fit = answer["refinement"]
assert fit["status"] == "accepted"
assert q == fit["candidate"] and answer["k1"] == fit["k1"]
before = fit["baseline"]


def residual(pose, k):
    pixels = project_pixels(pose, check[:, 2:5], size, k)
    return np.linalg.norm(pixels - check[:, :2], axis=1)


original, corrected = residual(before, 0), residual(q, fit["k1"])
assert np.median(corrected) < 0.75 * np.median(original)
assert np.percentile(corrected, 90) < np.percentile(original, 90)
worse = before.copy()
worse[3] += 1.5
assert score_refinement(before, worse, 0, check, size) == "unchanged"
assert score_refinement(before, before, 0, check, size) == "unchanged"
assert score_refinement(before, q, fit["k1"], check[:30], size) == "insufficient"
single = check.copy()
single[:, :2] = [100, 100]
assert score_refinement(before, q, fit["k1"], single, size) == "insufficient"
unmatched = check.copy()
unmatched[:, 5] = 0
assert score_refinement(before, q, fit["k1"], unmatched, size) == "insufficient"
bad = check.copy()
bad[0, 2:5] = q[:3]
assert score_refinement(before, q, fit["k1"], bad, size) == "unstable"


# Perturb the validation observations only. The candidate must remain the
# same, while the gate must reject it in favor of the unchanged pose.
def observations(*_):
    alternate = check.copy()
    alternate[:, :2] = project_pixels(before, check[:, 2:5], size)
    return alternate.tolist()


with patch("localize.check_matches", side_effect=observations):
    rejected = estimate(None, load(test), refs)
assert rejected["refinement"]["status"] == "unchanged"
assert rejected["pose"] == before and "k1" not in rejected
assert np.allclose(rejected["refinement"]["candidate"], q)
assert rejected["refinement"]["k1"] == fit["k1"]
for ref in ("address", "observatory"):
    unchanged = estimate(None, load(Image.open(DATA / (ref + ".jpg"))), refs)
    assert unchanged["refinement"]["status"] == "unchanged"
    assert unchanged["pose"] == unchanged["refinement"]["baseline"]
    assert "k1" not in unchanged
assert 50 < check[:, 5].sum() <= len(check)
fallback = estimate(None, load(test), refs, reserve=False)
assert fallback["checks"] is None and fallback["refinement"]["status"] == "insufficient"
assert "k1" not in fallback
assert answer["reference"] == "address" and answer["inliers"] > 100
assert np.linalg.norm(np.array(q[0:3]) - np.array(REFS[0][3][:3])) < 20
assert abs(q[3] - REFS[0][3][3]) > 15
assert -25 < q[4] < -4
ground = load(Image.open(DATA / "ground.jpg"))
for m, im in [
    (None, ground),
    (None, np.zeros_like(ground)),
    ((7000, 1, 14, 34, 30), ground),
]:
    try:
        estimate(m, im, refs)
    except ValueError:
        pass
    else:
        raise AssertionError("unrelated image accepted")
approx = estimate((184, 64, 728, 342, 26), ground, refs)
assert approx["method"] == "gps" and approx["pose"][:4] == [184, 64, 728, -342]
assert "refinement" not in approx and "k1" not in approx
print(
    "PASS automatic refinement, original retained on regression, metadata fallback, held-out view, blank, unrelated, outside map"
)

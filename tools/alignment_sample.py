"""Rebuild the offline hotel registration check from a distinct CC BY view."""

import json

import cv2 as cv
import numpy as np
from localize import (
    DATA,
    Image,
    build_refs,
    estimate,
    load,
    project_pixels,
    reserve_cells,
)

refs = build_refs()
photo = load(Image.open(DATA / "test-window.jpg"))
result = estimate(None, photo, refs)
assert result["reference"] == "address"
points = np.asarray(result["checks"])
w, h = result["width"], result["height"]
assert reserve_cells(points, w, h).all()


def project(pose):
    return project_pixels(pose, points[:, 2:5], (w, h), result.get("k1", 0))


errors = np.linalg.norm(project(result["pose"]) - points[:, :2], axis=1)
for subset in [errors, errors[points[:, 5] > 0]]:
    print(
        len(subset),
        "median / P90 / RMS",
        np.median(subset),
        np.percentile(subset, 90),
        np.sqrt(np.mean(subset**2)),
    )
print({k: v for k, v in result.items() if k != "checks"})
assert cv.imwrite(
    str(DATA / "validation.jpg"), photo[:, :, ::-1], [cv.IMWRITE_JPEG_QUALITY, 93]
)
(DATA / "validation.json").write_text(
    json.dumps(result, indent=2, allow_nan=False) + "\n"
)

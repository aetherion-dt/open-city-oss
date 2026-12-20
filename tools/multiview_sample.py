"""Reproduce the two-angle, same-day hotel comparison without EXIF."""

import json

from localize import DATA, Image, build_refs, load
from multiview import analyze

frames = [
    (None, load(Image.open(DATA / name))) for name in ("address.jpg", "test-window.jpg")
]
sample = analyze(frames, build_refs())
print(sample["pairs"])
(DATA / "multiview.json").write_text(
    json.dumps(sample, indent=2, allow_nan=False) + "\n"
)

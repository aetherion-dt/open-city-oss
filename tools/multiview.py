"""Cross-check independently localized Dubai views using direct image matches."""

import base64
from itertools import combinations

import cv2 as cv
import numpy as np
from localize import estimate, features, lift, project_pixels


def transfer(source, points, destination):
    """Lift through approximate OSM surfaces, then project into another lens."""
    w, h = source["width"], source["height"]
    pose = np.asarray(source["pose"])
    d = points - [w / 2, h / 2]
    k = source.get("k1", 0) * np.sum(d * d, axis=1, keepdims=True) / pose[6] ** 2
    scale = np.ones_like(k)
    for _ in range(5):
        b = k * scale**2
        scale -= (scale * (1 + b) - 1) / (1 + 3 * b)
    world = lift(("image", w, h, pose), [w / 2, h / 2] + scale * d)
    return project_pixels(
        destination["pose"],
        world,
        (destination["width"], destination["height"]),
        destination.get("k1", 0),
    )


def crosscheck(a, b, fa, fb):
    def matches(src, dst):
        return {
            x.queryIdx: x.trainIdx
            for x, y in cv.BFMatcher().knnMatch(src, dst, k=2)
            if x.distance < min(0.55, 0.76 * y.distance)
        }

    fwd = matches(fa[1], fb[1])
    back = matches(fb[1], fa[1])
    ids = [(i, j) for i, j in fwd.items() if back.get(j) == i]
    result = dict(count=len(ids), accepted=False)
    if len(ids) < 32:
        return result
    x, y = [f[0][list(idx)] for f, idx in zip((fa, fb), zip(*ids))]

    def coverage(p, shot):
        return cv.contourArea(cv.convexHull(p.astype(np.float32))) / (
            shot["width"] * shot["height"]
        )

    area = min(coverage(x, a), coverage(y, b))
    result["coverage"] = round(area * 100, 2)
    if area < 0.03:
        return result

    def error(src, dst, p, q):
        projected = transfer(src, p, dst)
        return (
            np.linalg.norm(projected - q, axis=1)
            * 1500
            / max(dst["width"], dst["height"])
        )

    try:
        e = np.maximum(error(a, b, x, y), error(b, a, y, x))
    except ValueError:
        return result
    if not np.isfinite(e).all():
        return result
    median, p90 = np.percentile(e, [50, 90])
    fraction = np.mean(e <= 12)
    result.update(
        median=round(float(median), 3),
        p90=round(float(p90), 3),
        within=int((e <= 12).sum()),
        accepted=bool(median <= 8 and fraction >= 0.7),
    )
    return result


def analyze(frames, refs):
    if not 2 <= len(frames) <= 4:
        raise ValueError("count")
    shots = []
    desc = []
    for meta, image in frames:
        try:
            fit = estimate(meta, image, refs)
        except ValueError as exc:
            raise ValueError("location") from exc
        if fit["method"] != "visual":
            raise ValueError("location")
        shots.append(
            {
                k: fit[k]
                for k in ("pose", "width", "height", "reference", "k1")
                if k in fit
            }
        )
        desc.append(features(image))
    pairs = []
    for i, j in combinations(range(len(shots)), 2):
        a, b = shots[i], shots[j]
        # Reject near-identical viewpoints, even if a file was resized.
        distance = np.linalg.norm(np.subtract(a["pose"][:3], b["pose"][:3]))
        angle = np.linalg.norm(np.subtract(a["pose"][3:5], b["pose"][3:5]))
        if distance < 3 and angle < 3:
            raise ValueError("duplicate")
        pairs.append(dict(i=i, j=j, **crosscheck(a, b, desc[i], desc[j])))
    connected = {0}
    for _ in shots:
        for p in pairs:
            if p["accepted"] and connected.intersection({p["i"], p["j"]}):
                connected.update([p["i"], p["j"]])
    if len(connected) < len(shots):
        raise ValueError("overlap")
    return dict(shots=shots, pairs=pairs)


def jpeg(image):
    return (
        "data:image/jpeg;base64,"
        + base64.b64encode(
            cv.imencode(".jpg", image[:, :, ::-1], [cv.IMWRITE_JPEG_QUALITY, 93])[1]
        ).decode()
    )

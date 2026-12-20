"""Two calibrated landmarks, local RootSIFT retrieval and constrained camera resection."""

import json, math
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.optimize import least_squares
from PIL import Image, ImageOps
from pillow_heif import register_heif_opener

register_heif_opener()
cv.setNumThreads(4)
Image.MAX_IMAGE_PIXELS = 56000000
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
B = json.loads((DATA / "map.json").read_text())["b"]
REFS = [
    ("address", 1200, 800, json.loads((DATA / "view.json").read_text())["pose"]),
    (
        "observatory",
        1080,
        810,
        [-19.108, 458.84, 8.49, -162.28, -34.246, -0.419, 611.122],
    ),
]


def basis(q):
    a, b, c = np.deg2rad(q[3:6])
    R = np.array([np.cos(a), 0, -np.sin(a)])
    F = np.array([-np.sin(a) * np.cos(b), np.sin(b), -np.cos(a) * np.cos(b)])
    U = np.cross(R, F)
    return np.array([R * np.cos(c) + U * np.sin(c), R * np.sin(c) - U * np.cos(c), F])


def lift(ref, pts):
    # Approximate first intersection of each reference ray with extruded OSM facades or roofs.
    name, w, h, pose = ref
    q = np.array(pose)
    D = np.c_[(pts - [w / 2, h / 2]) / q[6], np.ones(len(pts))] @ basis(q)
    depth = q[1] / np.maximum(-D[:, 1], 0.001)
    depth = np.minimum(depth, 2800)
    for _, _, x, z, top, base, _, poly, *_ in B:
        if np.hypot(x - q[0], z - q[2]) < 54:
            continue
        P = np.reshape(poly, (-1, 2))
        dx, dz = x - q[0], z - q[2]
        rad = np.max(np.abs(P - [x, z]).sum(axis=1))
        if dx * basis(q)[2, 0] + dz * basis(q)[2, 2] < -rad:
            continue
        ok = (abs(dx * D[:, 2] - dz * D[:, 0]) <= rad * np.hypot(D[:, 0], D[:, 2])) & (
            depth * np.hypot(D[:, 0], D[:, 2]) >= np.hypot(dx, dz) - rad
        )
        if not ok.any():
            continue
        ii = np.where(ok)[0]
        u, v = P.T
        ex, ez = (np.roll(P, -1, axis=0) - P).T
        X, Y, Z = D[ii].T[:, :, None]
        den = X * ez - Z * ex
        den[abs(den) < 1e-9] = 1e-9
        t = ((u - q[0]) * ez - (v - q[2]) * ex) / den
        s = ((u - q[0]) * Z - (v - q[2]) * X) / den
        hit = (s >= 0) & (s < 1) & (t > 45)
        y = q[1] + Y * t
        t0 = np.min(np.where(hit & (y <= top) & (y >= base), t, np.inf), axis=1)
        roof = (top - q[1]) / np.minimum(Y, -0.00001)
        inside = np.sum(hit & (t > roof), axis=1) % 2 == 1
        depth[ii] = np.minimum(
            depth[ii],
            np.minimum(
                t0,
                np.where(
                    inside & (roof[:, 0] > 45) & (Y[:, 0] < 0), roof[:, 0], np.inf
                ),
            ),
        )
    return q[:3] + D * depth[:, None]


def features(im):
    im = cv.cvtColor(im, cv.COLOR_RGB2GRAY)
    kp, ds = cv.SIFT_create(nfeatures=6500, contrastThreshold=0.018).detectAndCompute(
        im, None
    )
    if ds is None:
        return np.empty((0, 2)), None
    return np.array([p.pt for p in kp]), np.sqrt(ds / (ds.sum(1)[:, None] + 1e-6))


def load(photo):
    im = ImageOps.exif_transpose(photo)
    im.thumbnail((1500, 1500))
    return np.asarray(im.convert("RGB"))


def build_refs():
    # Rebuild identical FLANN trees for both the loopback service and sample.
    cv.setRNGSeed(26)
    refs = []
    for ref in REFS:
        name, w, h, q = ref
        im = load(Image.open(DATA / (name + ".jpg")))
        xy, ds = features(im)
        uv = xy * w / im.shape[1]
        world = lift(ref, uv)
        matcher = cv.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=90))
        matcher.add([ds])
        matcher.train()
        refs.append((ref, uv, world, matcher))
    return refs


def metadata(img):
    try:
        e = img.getexif()
        gps = e.get_ifd(34853)
        f = float(e.get_ifd(34665).get(41989, 0))

        def coord(n):
            a, b, c = map(float, gps[n])
            return (a + b / 60 + c / 3600) * (-1 if gps[n - 1] in ["S", "W"] else 1)

        x = (coord(4) - 55.2744) * 100810
        z = (25.1972 - coord(2)) * 110776
        y = float(gps.get(6, 0))
        angle = float(gps.get(17, -1))
        if not np.isfinite([x, z, y, angle, f]).all():
            return None
        return x, y, z, angle, f
    except Exception:
        return None


def reserve_cells(points, width, height):
    """Reserve 16 of 80 fixed image cells before geometric verification."""
    col = np.clip(np.floor(points[:, 0] * 10 / width), 0, 9)
    row = np.clip(np.floor(points[:, 1] * 8 / height), 0, 7)
    return (col + 2 * row) % 5 == 0


def check_matches(ref_uv, world, observed, width, height):
    # A separate model estimates match consensus within the reserved set.
    # Keep the complete set, including descriptor mistakes, for inspection.
    if len(observed) < 16:
        return None
    matrix, mask = cv.findHomography(
        ref_uv,
        observed,
        cv.USAC_MAGSAC,
        max(width, height) * 0.006,
        maxIters=8000,
        confidence=0.999,
    )
    if matrix is None or int(mask.sum()) < 12:
        mask = np.zeros((len(observed), 1))
    return np.column_stack((observed, world, mask)).round(5).tolist()


def project_pixels(pose, world, size, k1=0.0):
    """Project into original working pixels with one radial lens coefficient."""
    rays = (world - pose[:3]) @ basis(pose).T
    if (rays[:, 2] <= 1).any():
        raise ValueError("Non-projectable correspondence")
    ideal = rays[:, :2] / rays[:, 2:]
    scale = 1 + k1 * np.sum(ideal**2, axis=1, keepdims=True)
    return np.asarray(size) / 2 + pose[6] * ideal * scale


def refine_camera(pose, anchor, world, observed, size, bounds):
    """Fit exactly one candidate using the original training inliers only."""
    if len(observed) < 48:
        return None
    start = np.asarray(pose)
    # Limit translation, rotation, zoom and radial displacement at the corner.
    step = np.array([8, 8, 8, 3, 3, 3, start[6] * 0.08])
    radial = min(0.25, 0.08 * (0.92 * start[6] / (np.linalg.norm(size) / 2)) ** 2)
    lower = np.r_[np.maximum(bounds[0], start - step), -radial]
    upper = np.r_[np.minimum(bounds[1], start + step), radial]
    scale = max(size) / 1500

    def residual(a):
        pixels = project_pixels(a[:7], world, size, a[7])
        return np.r_[
            (pixels - observed).ravel() / scale, (a[:3] - anchor[:3]) * 5, a[7] * 45
        ]

    try:
        fit = least_squares(
            residual,
            np.r_[start, 0.0],
            bounds=(lower, upper),
            loss="soft_l1",
            f_scale=2,
            x_scale="jac",
            max_nfev=45,
        )
    except (ValueError, np.linalg.LinAlgError, FloatingPointError):
        return None
    if not fit.success or not np.isfinite(fit.x).all() or fit.active_mask.any():
        return None
    return fit.x[:7], float(fit.x[7])


def score_refinement(initial, candidate, k1, checks, size):
    """Fixed gate. Never tune a candidate or remove a point using these errors."""
    checks = np.asarray(checks)
    xy, world = checks[:, :2], checks[:, 2:5]
    mask = checks[:, 5] > 0
    cells = np.floor(xy[mask] / size * [10, 8]).astype(int)
    counts = np.unique(cells, axis=0, return_counts=True)[1]
    if len(xy) < 32 or mask.sum() < max(24, len(xy) / 2) or (counts >= 4).sum() < 3:
        return "insufficient"

    def errors(pose, radial):
        return np.linalg.norm(project_pixels(pose, world, size, radial) - xy, axis=1)

    try:
        before, after = errors(initial, 0), errors(candidate, k1)
    except ValueError:
        return "unstable"
    if not np.isfinite([before, after]).all():
        return "unstable"
    for a, b in [(before, after), (before[mask], after[mask])]:
        median, p90 = np.percentile(a, [50, 90])
        new, tail = np.percentile(b, [50, 90])
        if median - new < max(0.1, 0.05 * median) or tail > p90 or b @ b > a @ a:
            return "unchanged"
    return "accepted"


def calibrate(result, training):
    checks = result["checks"]
    result["refinement"] = {"status": "insufficient"}
    if not checks or len(checks) < 32:
        return
    size = np.array([result["width"], result["height"]])
    initial = result["pose"]
    anchor, world, observed, bounds = training
    fit = refine_camera(initial, anchor, world, observed, size, bounds)
    if fit is None:
        result["refinement"]["status"] = (
            "unstable" if len(world) >= 48 else "insufficient"
        )
        return
    candidate, k1 = fit
    status = score_refinement(initial, candidate, k1, checks, size)
    if status in ("insufficient", "unstable"):
        result["refinement"]["status"] = status
        return
    result["refinement"] = dict(
        status=status, baseline=initial, candidate=candidate.tolist(), k1=k1
    )
    if status == "accepted":
        result["pose"] = candidate.tolist()
        result["k1"] = k1
        errors = np.linalg.norm(
            project_pixels(candidate, world, size, k1) - observed, axis=1
        )
        result["error"] = round(float(np.median(errors)), 2)


def estimate(meta, im, refs, *, reserve=True):
    H, W = im.shape[:2]
    if min(W, H) < 145:
        raise ValueError("작은 이미지입니다. 더 큰 원본을 선택해 주세요.")
    if meta and max(abs(meta[0]), abs(meta[2])) > 1420:
        raise ValueError("사진의 GPS가 두바이 다운타운 지도 범위 밖입니다.")
    pts, ds = features(im)
    if ds is None or len(ds) < 24:
        raise ValueError("선명한 건물과 호수 경계가 함께 보이는 사진이 필요합니다.")
    best = None
    withheld = None
    separate = reserve_cells(pts, W, H) if reserve else np.zeros(len(pts), dtype=bool)
    used_split = False
    for ref, uv, xyz, match in refs:
        name, w, h, q = ref
        if meta and math.hypot(meta[0] - q[0], meta[2] - q[2]) > 190:
            continue
        train, check = {}, {}
        for a, b in match.knnMatch(ds, k=2):
            keep = check if separate[a.queryIdx] else train
            if (
                a.distance < 0.784 * b.distance
                and a.distance < 0.55
                and (a.trainIdx not in keep or a.distance < keep[a.trainIdx].distance)
            ):
                keep[a.trainIdx] = a
        # Repeated features may point at one reference keypoint. Prefer the
        # training match and never use that reference index in both sets.
        keep = train
        if check:
            used_split = True
        if len(keep) < 14:
            continue
        r = np.array(list(keep))
        p = pts[[a.queryIdx for a in keep.values()]]
        M, mask = cv.findHomography(
            uv[r], p, cv.USAC_MAGSAC, max(W, H) * 0.006, maxIters=8000, confidence=0.999
        )
        if M is None:
            continue
        good = mask.ravel() > 0
        r, p = r[good], p[good]
        area = (
            cv.contourArea(cv.convexHull(p.astype(np.float32))) / (W * H)
            if len(p) > 3
            else 0
        )
        if len(p) < 12 or area < 0.034 or good.mean() < 0.075:
            continue
        if len(r) > 850:
            ids = np.linspace(0, len(r) - 1, 850).astype(int)
            p = p[ids]
            r = r[ids]
        P = xyz[r]
        center = [W / 2, H / 2]
        init = np.array(q, float)
        init[-1] *= W / w

        # Recenter for zoomed or rotated shots, using inverse homography rays.
        def back(p):
            xy = cv.perspectiveTransform(
                np.float64([p]).reshape(1, -1, 2), np.linalg.inv(M)
            ).reshape(-1, 2)
            d = np.c_[(xy - [w / 2, h / 2]) / q[6], np.ones(len(xy))] @ basis(q)
            return d / np.linalg.norm(d, axis=1)[:, None]

        d, k = back([center, [W * 0.6, H / 2]])
        init[3] += ((np.rad2deg(np.arctan2(-d[0], -d[2])) - q[3] + 180) % 360) - 180
        init[4] = np.clip(np.rad2deg(np.arcsin(d[1])), -84, 72)
        init[6] = np.clip(
            0.1 * W / np.maximum(1e-5, np.tan(np.arccos(np.clip(d @ k, -1, 1)))),
            0.25 * max(W, H),
            4.9 * max(W, H),
        )
        if abs(init[3] - q[3]) > 80:
            continue
        base = init.copy()
        base[3] = q[3]
        if meta:
            init[0] = np.clip(meta[0], base[0] - 60, base[0] + 60)
            init[2] = np.clip(meta[2], base[2] - 60, base[2] + 60)
            if abs(meta[1] - base[1]) < 85:
                init[1] = meta[1]

        def residual(a):
            screen = (P - a[:3]) @ basis(a).T
            points = screen[:, :2] / np.maximum(1, screen[:, 2:]) * a[6] + center
            return np.r_[
                (points - p).ravel(),
                (a[:3] - init[:3])
                * np.sqrt(len(p))
                * np.array([0.31, 0.25, 0.31])
                * (1 + ((a[:3] - init[:3]) / [25, 32, 25]) ** 2),
            ]

        bounds = (
            np.r_[base[:3] - [70, 100, 70], base[3] - 82, -86, -55, 0.22 * max(W, H)],
            np.r_[base[:3] + [70, 100, 70], base[3] + 82, 75, 55, 5 * max(W, H)],
        )
        fit = least_squares(
            residual, init, loss="soft_l1", f_scale=4, x_scale="jac", bounds=bounds
        )
        sol = fit.x
        errors = np.linalg.norm(residual(sol)[:-3].reshape(-1, 2), axis=1)
        hits = errors < 0.009 * max(W, H)
        if (
            hits.sum() < 12
            or hits.mean() < 0.68
            or np.median(errors) > 0.006 * max(W, H)
        ):
            continue
        if best is None or hits.sum() > best["inliers"]:
            held = [i for i in check if i not in train]
            training = (init, P[hits], p[hits], bounds)
            withheld = (uv[held], xyz[held], pts[[check[i].queryIdx for i in held]])
            best = dict(
                pose=sol.tolist(),
                method="visual",
                reference=name,
                inliers=int(hits.sum()),
                error=round(float(np.median(errors[hits])), 2),
                coverage=round(area * 100, 1),
                width=W,
                height=H,
            )
    if best:
        if withheld is not None:
            best["checks"] = check_matches(*withheld, W, H)
        calibrate(best, training)
        return best
    # Sparse matches can still support a pose without a separate check.
    if used_split:
        return estimate(meta, im, refs, reserve=False)
    if meta and 0 <= meta[3] < 360:
        x, y, z, heading, f35 = meta
        if not 3 <= y <= 850:
            y = next(
                (
                    b[4] * 0.6
                    for b in sorted(B, key=lambda b: math.hypot(b[2] - x, b[3] - z))
                    if math.hypot(b[2] - x, b[3] - z) < 50 and b[4] > 40
                ),
                12,
            )
        f = math.hypot(W, H) * (f35 if 10 <= f35 <= 150 else 26) / 43.27
        pitch, roll, votes = verticals(im, f)
        return dict(
            pose=[x, y, z, -heading, pitch, roll, f],
            method="gps",
            lines=votes,
            width=W,
            height=H,
        )
    raise ValueError(
        "사진을 지도와 연결할 단서가 부족합니다. 분수와 주변 건물이 함께 보이거나 GPS와 촬영 방향이 저장된 원본을 올려 주세요."
    )


def verticals(im, f):
    h, w = im.shape[:2]
    lines = cv.createLineSegmentDetector().detect(cv.cvtColor(im, cv.COLOR_RGB2GRAY))[0]
    if lines is None:
        return 0.0, 0.0, 0
    x, y, u, v = lines.reshape(-1, 4).T
    keep = (abs(y - v) > 0.043 * h) & (abs(x - u) < 0.62 * abs(y - v))
    if keep.sum() < 8:
        return 0.0, 0.0, 0
    x, y, u, v = [p[keep] for p in (x, y, u, v)]
    slope = (x - u) / (y - v)

    def err(a):
        pitch, roll = np.deg2rad(a)
        return (
            (x - w / 2) * np.sin(pitch)
            - f * np.sin(roll) * np.cos(pitch)
            - slope * ((y - h / 2) * np.sin(pitch) + f * np.cos(pitch) * np.cos(roll))
        ) / f

    res = least_squares(
        err, [0.0, 0.0], loss="cauchy", f_scale=0.02, bounds=([-72, -25], [72, 25])
    )
    n = int((abs(res.fun) < 0.035).sum())
    return (*res.x, n) if n >= 8 else (0.0, 0.0, 0)


if __name__ == "__main__":
    import sys

    refs = build_refs()
    for n in sys.argv[1:]:
        try:
            img = Image.open(n)
            print(n, estimate(metadata(img), load(img), refs))
        except Exception as e:
            print(n, repr(e))

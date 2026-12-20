import numpy as np, json
from scipy.optimize import least_squares


def project(q, p):
    x, y, z, theta, pitch, roll, f = q
    si, co = (
        np.sin(np.deg2rad([theta, pitch, roll])),
        np.cos(np.deg2rad([theta, pitch, roll])),
    )
    right = np.array([co[0], 0, -si[0]])
    forward = np.array([-si[0] * co[1], si[1], -co[0] * co[1]])
    up = np.cross(right, forward)
    rel = np.array(p) - [x, y, z]
    a, b = rel @ right, rel @ up
    return np.stack((a * co[2] + b * si[2], a * si[2] - b * co[2]), axis=-1) * f / (
        rel @ forward
    )[..., None] + [600, 400]


xyz = [
    [3.95, 0, 254.64],
    [77.57, 0, 229.42],
    [151.8, 0, 158.63],
    [208.26, 0, 147.62],
    [263.32, 0, 170.2],
]
uv = [[601, 356], [702, 426], [944, 511], [1046, 596], [1090, 721]]
# A soft prior on the northwest facade avoids fitting the camera inside the hotel.
q0 = [440, 190, 335, 78, -27, 0, 1040]


def err(q):
    return np.r_[
        (project(q, xyz) - uv).flatten(),
        (q[0] - 439) / 2,
        (q[2] - 334) / 2,
        (q[0] + q[2] - 773),
        q[5],
        (q[6] - 1030) / 50,
    ]


q = least_squares(err, q0).x
residuals = np.linalg.norm(project(q, xyz) - uv, axis=1)
print(
    "Camera, projected landmarks, residuals (1200 x 800)", q, project(q, xyz), residuals
)
print("RMSE", np.sqrt((residuals**2).mean()))
json.dump(
    dict(pose=q.tolist(), xyz=xyz, uv=uv, errors=residuals.tolist()),
    open("data/view.json", "w"),
    indent=2,
)

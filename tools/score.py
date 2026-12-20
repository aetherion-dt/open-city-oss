"""An original 20-second instrumental score. No samples."""

import numpy as np, wave

rate = 48000
n = 20 * rate
t = np.arange(n) / rate
mix = np.zeros((n, 2))
rng = np.random.default_rng(83)


def layer(start, y, pan=0.5):
    a = int(rate * start)
    b = min(n, a + len(y))
    if a < n:
        mix[a:b] += y[: b - a, None] * np.sqrt(np.array([1 - pan, pan]))[None, :]


def note(start, k, dur, vol, style, pan=0.5):
    x = np.arange(round(dur * rate)) / rate
    w = 2 * np.pi * x * 440 * 2 ** ((k - 69) / 12)
    if style == "pad":
        y = (
            np.sin(w * 1.001)
            + np.sin(0.999 * w)
            + 0.36 * np.sin(w * 2)
            + 0.13 * np.sin(w * 3)
        ) * 0.5
        y *= np.minimum(1, x / 0.78) * np.minimum(1, (dur - x) / 1.25)
    if style == "pluck":
        y = (
            np.sin(w + 0.49 * np.sin(2.004 * w) * np.exp(-4 * x))
            + 0.5 * np.sin(2 * w) * np.exp(-3 * x)
            + 0.22 * np.sin(3.012 * w) * np.exp(-7 * x)
        )
        y *= np.minimum(1, x / 0.007) * np.exp(-2.8 * x)
    if style == "sub":
        y = np.sin(w) * np.minimum(1, x / 0.028) * np.exp(-1.6 * x)
    layer(start, y * vol, pan)
    if style == "pluck":
        for i in range(1, 6):
            layer(start + i * 0.364, y * vol * 0.38**i, 1 - pan if i % 2 else pan)


for t0, d, b, ch in [
    (0, 5, 38, [50, 57, 60, 64, 65]),
    (5, 4.5, 34, [46, 53, 57, 62, 65]),
    (9.5, 4.5, 36, [48, 55, 58, 62, 64]),
    (14, 6, 38, [50, 57, 62, 65, 76]),
]:
    for i, k in enumerate(ch):
        note(t0, k, d + 1.28, 0.083, "pad", 0.19 + i * 0.15)
    for i in range(int(d * 2 - 1)):
        note(t0 + i * 0.5, b, 1.9, 0.22 if i % 4 == 0 else 0.085, "sub")
        if t0 > 0 or i >= 4:
            x = np.arange(int(rate * 0.42)) / rate
            layer(
                t0 + i * 0.5,
                np.sin(2 * np.pi * (47 * x + 1.5 * (1 - np.exp(-46 * x))))
                * 0.215
                * np.exp(-10 * x),
            )
            q = rng.normal(size=6000)
            layer(
                t0 + i * 0.5 + 0.25,
                np.diff(q) * np.exp(-np.arange(5999) / 770) * 0.012,
                0.7 if i % 2 else 0.3,
            )
for i, k in enumerate(
    [
        74,
        0,
        81,
        0,
        77,
        76,
        72,
        69,
        65,
        69,
        74,
        77,
        81,
        82,
        81,
        77,
        74,
        69,
        72,
        76,
        79,
        0,
        84,
        82,
        79,
        76,
        72,
        64,
        74,
        81,
        77,
        0,
        76,
        72,
        69,
        0,
        74,
    ]
):
    if k:
        note(
            i * 0.5,
            k,
            2.35,
            0.073 if i % 2 == 0 else 0.051,
            "pluck",
            0.35 + 0.27 * np.sin(i),
        )
for t0 in [2.15, 5, 9.5, 14, 18.2]:
    x = np.arange(rate * 2) / rate
    q = np.convolve(rng.normal(size=len(x)), np.ones(17) / 17, mode="same")
    layer(t0 - 1.28, q * 0.12 * np.exp(-5 * (x - 1.2) ** 2))
mix *= np.minimum(1, t / 0.24)[:, None] * np.minimum(1, (20 - t) / 1.65)[:, None]
mix = np.tanh(mix * 1.5)
with wave.open(".cache/score.wav", "w") as w:
    w.setparams((2, 2, rate, 0, "NONE", "NONE"))
    w.writeframes((mix * 29000).astype("<i2").tobytes())

from PIL import Image, ImageFont, ImageDraw
from fontTools.ttLib import TTFont
from pathlib import Path

Path("output").mkdir(exist_ok=True)
import subprocess, functools, math


@functools.lru_cache(None)
def font(sz, face="inter"):
    name = f".cache/{face}.ttf"
    if not Path(name).exists():
        f = TTFont(
            f"node_modules/@fontsource/{face}/files/{face}-latin-500-normal.woff2"
        )
        f.flavor = None
        f.save(name)
    return ImageFont.truetype(name, sz)


def row(d, y, s, sz, sp, opacity=1, face="inter", tint=(255, 251, 242)):
    f = font(sz, face)
    ws = [f.getlength(c) for c in s]
    x = 450 - (sum(ws) + sp * (len(s) - 1)) * 0.5
    for w, c in zip(ws, s):
        d.text(
            (x, y),
            c,
            font=f,
            fill=(*tint, round(opacity * 255)),
            anchor="ls",
            stroke_width=1,
            stroke_fill=(0, 0, 0, round(opacity * 68)),
        )
        x += w + sp


p = subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "900x1600",
        "-r",
        "24",
        "-i",
        "pipe:0",
        "-i",
        ".cache/score.wav",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "output/Downtown-Dubai.mp4",
    ],
    stdin=subprocess.PIPE,
)
sh = Image.new("RGBA", (900, 1600))
d = ImageDraw.Draw(sh)
for y in range(1600):
    a = max((y - 1070) / 530, (240 - y) / 480, 0)
    if a:
        d.line((0, y, 900, y), fill=(0, 9, 24, int(209 * a**1.3)))
for i in range(480):
    t = i / 24
    frame = Image.open(f".cache/frames/{i:04}.jpg").convert("RGBA")
    frame.alpha_composite(sh)
    overlay = Image.new("RGBA", frame.size)
    d = ImageDraw.Draw(overlay)
    row(d, 103, "AETHERION    /    URBAN ATLAS", 20, 4.1, 0.92)
    row(
        d,
        1517,
        "© OpenStreetMap contributors   ·   ODbL   /   3D concept",
        16,
        0.68,
        0.86,
    )
    d.line((75, 1464, 825, 1464), fill=(200, 210, 230, 86), width=2)
    d.line((75, 1464, 75 + 750 * t / 20, 1464), fill=(152, 245, 236, 245), width=3)
    for a, b, caption, head in [
        (0, 5, "01     /     FROM AN OPEN MAP", "DUBAI"),
        (5, 9.5, "02     /     BURJ KHALIFA", "828 metres"),
        (9.5, 14, "03     /     THE DUBAI FOUNTAIN", "Blue hour"),
        (14, 20, "04     /     DOWNTOWN DUBAI", "Nightfall"),
    ]:
        if a <= t < b:
            k = min(1, (t - a + 0.08) * 3.2, (b - t) * 2.8)
            row(d, 1242, caption, 20, 3.8, k, tint=(187, 249, 238))
            row(
                d,
                1366 + 16 * (1 - k),
                head,
                98,
                3 if a == 0 else -0.8,
                k,
                "bodoni-moda",
            )
    frame.alpha_composite(overlay)
    p.stdin.write(frame.convert("RGB").tobytes())
p.stdin.close()
assert p.wait() == 0

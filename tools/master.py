"""Build a transparent typesetting layer. FFmpeg composites it over the rendered timeline."""

from pathlib import Path
from PIL import Image, ImageFont, ImageDraw
from fontTools.ttLib import TTFont
import functools, sys, subprocess

calibrated = sys.argv[2:3] == ["calibrated"]
mode = sys.argv[1]
assert mode in ("wide", "tall")
tall = mode == "tall"
W, H = (1080, 1920) if tall else (1920, 1080)
Path("output").mkdir(exist_ok=True)
source = "Dubai, view from The Hotel Address – 7777777kz, cropped and projected. CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz.jpg | Map © OpenStreetMap contributors ODbL https://www.openstreetmap.org/copyright"
if calibrated or sys.argv[2:3] == ["test"]:
    source = source.replace("7777777kz.jpg", "7777777kz_(1).jpg")
frames = ("calibrated-" if calibrated else "") + mode
version = "V43-calibrated" if calibrated else "V43"
cmd = [
    "ffmpeg",
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    "24",
    "-i",
    f".cache/{frames}/%04d.jpg",
    "-f",
    "rawvideo",
    "-pixel_format",
    "rgba",
    "-s",
    f"{W}x{H}",
    "-framerate",
    "24",
    "-i",
    "pipe:0",
    "-i",
    ".cache/score.wav",
    "-filter_complex",
    "[0:v][1:v]overlay=shortest=1:format=auto,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]",
    "-map",
    "[out]",
    "-map",
    "2:a",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "18",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    "-metadata",
    f"title=Aetherion • Dubai from a Window {version}",
    "-metadata",
    "comment=" + source,
    f"output/Dubai-{version}-{mode}.mp4",
]


@functools.lru_cache(None)
def font(sz, face):
    name = f".cache/{face}.ttf"
    if not Path(name).exists():
        f = TTFont(
            f"node_modules/@fontsource/{face}/files/{face}-latin-500-normal.woff2"
        )
        f.flavor = None
        f.save(name)
    return ImageFont.truetype(name, sz)


@functools.lru_cache(None)
def label(s, sz, sp, face):
    f = font(sz, face)
    ws = [f.getlength(ch) for ch in s]
    a = Image.new("RGBA", (round(sum(ws) + sp * (len(s) - 1)) + 14, sz * 2))
    d = ImageDraw.Draw(a)
    x = 7
    for ch, w in zip(s, ws):
        d.text(
            (x, sz * 1.4),
            ch,
            font=f,
            fill=(249, 249, 240),
            anchor="ls",
            stroke_width=1,
            stroke_fill=(0, 0, 0, 65),
        )
        x += w + sp
    return a


def text(s, y, sz, sp=0, alpha=1.0, face="inter"):
    a = label(s, sz, sp, face)
    if alpha < 1:
        a = a.copy()
        a.putalpha(a.getchannel("A").point(lambda p: int(p * alpha)))
    canvas.alpha_composite(a, ((W - a.width) // 2, round(y - sz * 1.4)))


shade = Image.new("RGBA", (W, H))
d = ImageDraw.Draw(shade)
for y in range(H):
    k = max(0, 1 - y / 190, 1 - (H - y) / (408 if tall else 209))
    d.line((0, y, W, y), fill=(1, 8, 18, int(k**1.6 * 152)))
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
for i in range(480):
    t = i / 24
    canvas = shade.copy()
    text(
        "AETHERION    /    URBAN ATLAS",
        104 if tall else 60,
        20 if tall else 17,
        4.3,
        0.93 * min(1, max(0, 7.4 - t)),
    )
    text(
        "© OpenStreetMap contributors  ·  ODbL  /  3D visualization",
        H - (54 if tall else 28),
        17 if tall else 15,
        0.6,
        0.85,
    )
    if t < 6.7:
        text(
            "Photo © 7777777kz  ·  CC BY 3.0  /  cropped & projected",
            H - (87 if tall else 54),
            17 if tall else 15,
            0.6,
            min(0.95, (6.7 - t) * 2),
        )
    if t < 2.45:
        k = min(1, (2.45 - t) * 1.8)
        text(
            "DUBAI",
            H - (294 if tall else 145),
            111 if tall else 75,
            8,
            k,
            "bodoni-moda",
        )
        text(
            "A VIEW FROM THE ADDRESS   /   2010",
            H - (231 if tall else 102),
            21 if tall else 16,
            3.2,
            k,
        )
    if 4.35 < t < 7.7:
        text(
            "FROM PHOTOGRAPH TO 3D",
            H - (237 if tall else 103),
            23 if tall else 19,
            4.0,
            min(1, (t - 4.35) * 2, (7.7 - t) * 2),
        )
    if t > 17.05:
        text(
            "BURJ KHALIFA     /     828 M",
            H - (197 if tall else 82),
            20 if tall else 17,
            3.6,
            min(1, (t - 17.05) * 1.6),
        )
    p.stdin.write(canvas.tobytes())
p.stdin.close()
assert p.wait() == 0

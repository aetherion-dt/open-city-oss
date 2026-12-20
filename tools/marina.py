"""Render the packaged Marina Bay tour offline with the local synth score."""

import argparse
import base64
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("format", choices=["wide", "tall"])
options = parser.parse_args()
wide = options.format == "wide"
width, height = (1920, 1080) if wide else (1080, 1920)
folder = Path(".cache") / ("v23-marina-" + options.format)
folder.mkdir(parents=True, exist_ok=True)
target = Path("output") / ("Marina-Bay-V23-" + options.format + ".mp4")
target.parent.mkdir(exist_ok=True)
score = Path(".cache/score.wav")
if not score.is_file():
    raise SystemExit("Run python tools/score.py first")

# Capture the WebGL canvas on the frame where the timeline is evaluated.
capture = """async t=>{
  const input=document.getElementById('takeTime')
  input.value=t
  input.dispatchEvent(new Event('input'))
  return new Promise(resolve=>requestAnimationFrame(()=>{
    const view=document.getElementById('view')
    const canvas=document.createElement('canvas')
    canvas.width=innerWidth
    canvas.height=innerHeight
    const g=canvas.getContext('2d')
    g.imageSmoothingQuality="high"
    g.drawImage(view,0,0,innerWidth,innerHeight)
    const x=innerWidth*.048
    g.shadowColor='#00132c'
    g.shadowBlur=8
    g.fillStyle='#ffffff'
    g.font='bold 23px sans-serif'
    g.letterSpacing='4px'
    g.fillText('AETHERION   /   OPEN CITY',x,innerHeight*.073)
    g.letterSpacing='0px'
    g.font='19px sans-serif'
    g.fillText('Marina Bay, Singapore    ·    Photo to Digital Twin',x,innerHeight*.073+32)
    g.font='17px sans-serif'
    g.fillText('Photo  ToNameOrNotToName  ·  CC0     /     Map © OpenStreetMap contributors  ·  ODbL',x,innerHeight-63)
    g.fillText('openstreetmap.org/copyright     /     OpenFreeMap  ·  © OpenMapTiles',x,innerHeight-38)
    resolve(canvas.toDataURL('image/jpeg',.966).split(',')[1])
  }))
}"""
with sync_playwright() as p:
    exe = os.getenv("CHROMIUM_SHELL") or str(
        next(
            (Path.home() / "Library/Caches/ms-playwright").glob(
                "chromium_headless_shell-*/*/chrome-headless-shell"
            )
        )
    )
    browser = p.chromium.launch(executable_path=exe, args=["--use-angle=metal"])
    page = browser.new_page(
        viewport=dict(width=width, height=height), reduced_motion="reduce"
    )
    # Supersample the scene and downsample before adding native-size text.
    page.add_init_script("localStorage.setItem('open-city.quality','2')")
    page.goto(Path("index.html").resolve().as_uri() + "#lab/7/12/sin/photo")
    page.wait_for_selector("#takeTime")
    page.wait_for_timeout(500)
    for frame in range(432):
        jpg = base64.b64decode(page.evaluate(capture, frame / 24))
        if len(jpg) < 50000:
            raise ValueError(f"Unexpected frame {frame}")
        (folder / f"{frame:04}.jpg").write_bytes(jpg)
        if frame % 60 == 0:
            print(options.format, frame, flush=True)
    browser.close()
subprocess.run(
    [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-framerate",
        "24",
        "-i",
        str(folder / "%04d.jpg"),
        "-i",
        str(score),
        "-t",
        "18",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-af",
        "afade=t=out:st=16.3:d=1.7",
        "-c:v",
        "libx264",
        "-crf",
        "16",
        "-preset",
        "fast",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-metadata",
        "comment=Marina-bay-sands-wikipedia.jpg, ToNameOrNotToName (CC0), Wikimedia Commons. Map © OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
        str(target),
    ],
    check=True,
)
print(target)

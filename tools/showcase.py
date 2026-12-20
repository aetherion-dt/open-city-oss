"""Render the three-city trailer offline with the local synth score."""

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
folder = Path(".cache") / ("v23-showcase-" + options.format)
folder.mkdir(parents=True, exist_ok=True)
target = Path("output") / ("Open-City-V23-Film-" + options.format + ".mp4")
target.parent.mkdir(exist_ok=True)
score = Path(".cache/score.wav")
if not score.is_file():
    raise SystemExit("Run python tools/score.py first")

# Capture the WebGL canvas on the frame where the timeline is evaluated.
capture = """async ([t,place,part])=>{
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
    const x=innerWidth*.06, y=innerHeight*.12
    const veil=g.createLinearGradient(0,0,0,innerHeight)
    veil.addColorStop(0,'#01132a77')
    veil.addColorStop(.24,'#01132a00')
    veil.addColorStop(.7,'#00152a00')
    veil.addColorStop(1,'#01132aaf')
    g.fillStyle=veil
    g.fillRect(0,0,innerWidth,innerHeight)
    g.shadowColor='#00132c'
    g.shadowBlur=10
    g.fillStyle='#ffffff'
    g.font='bold 22px sans-serif'
    g.letterSpacing='5px'
    g.fillText('AETHERION',x,y-14)
    g.letterSpacing='0px'
    g.font='500 54px "OC Bodoni"'
    if(part<3)g.fillText(place,x,y+53)
    else{
      g.globalAlpha=Math.min(1,(t-13.5)/1.2)
      g.font='500 124px "OC Bodoni"'
      g.fillText('Open',x,y+128)
      g.fillStyle='#a4ffe4'
      g.font='italic 500 124px "OC Bodoni"'
      g.fillText('City',x+g.measureText('Open').width+26,y+128)
      g.font='26px sans-serif'
      g.letterSpacing='3px'
      g.fillStyle='#ffffff'
      g.fillText('city.atrn.ai',x,y+200)
      g.globalAlpha=1
    }
    g.letterSpacing='0px'
    g.font='18px sans-serif'
    g.fillText('Map © OpenStreetMap contributors · ODbL · openstreetmap.org/copyright',x,innerHeight-76)
    g.fillText('OpenFreeMap · © OpenMapTiles · Mapzen / USGS · Photo ToNameOrNotToName (CC0)',x,innerHeight-48)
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
    frame = 0
    for part, (route, place, a, b, count) in enumerate(
        [
            ("12/sin/photo", "Singapore", 0, 9.5, 228),
            ("22/sf/relief", "San Francisco", 3.5, 9, 78),
            ("12/sel/flight", "Seoul", 10.7, 16.4, 78),
            ("12/sin/photo", "Singapore", 13.5, 17.95, 96),
        ]
    ):
        page.goto(Path("index.html").resolve().as_uri() + "#lab/7/" + route)
        page.wait_for_selector("#takeTime")
        page.evaluate(
            """async()=>{await document.fonts.load('500 54px "OC Bodoni"');await document.fonts.load('italic 500 124px "OC Bodoni"')}"""
        )
        page.wait_for_timeout(500)
        for i in range(count):
            jpg = base64.b64decode(
                page.evaluate(capture, [a + (b - a) * i / count, place, part])
            )
            if len(jpg) < 50000:
                raise ValueError(f"Unexpected frame {frame}")
            (folder / f"{frame:04}.jpg").write_bytes(jpg)
            if i % 48 == 0:
                print(place, frame, flush=True)
            frame += 1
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
        "20",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-af",
        "afade=t=out:st=18.3:d=1.7",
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

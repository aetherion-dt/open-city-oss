# Offline renderer. Serves only the in-memory frame job on loopback.
import pathlib, threading, json, subprocess, http.server, sys, os, time
from pathlib import Path

out = Path(".cache/frames")
out.mkdir(exist_ok=True, parents=True)
exe = os.environ.get("CHROMIUM_SHELL") or next(
    (Path.home() / "Library/Caches/ms-playwright").glob(
        "chromium_headless_shell-*/*/chrome-headless-shell"
    )
)
calibrated = sys.argv[2:3] == ["calibrated"]
mode = sys.argv[1] if len(sys.argv) > 1 else "preview"
shots = [[f"p{i}", 1, i, 0.1] for i in range(6)] + [
    ["night", 1, 0, -1],
    ["day", 1, 0, 1],
]
windowFilm = mode in ["wide", "tall", "proof", "portrait", "pass", "vertical"]
if windowFilm:
    out = Path(".cache") / (("calibrated-" if calibrated else "") + mode)
    out.mkdir(exist_ok=True, parents=True)
    w, h = (1920, 1080) if mode in ["wide", "proof", "pass"] else (1080, 1920)
    if mode in ["pass", "vertical"]:
        w, h = w // 2, h // 2
        shots = [[f"{i:02}", 11.9 + i * .16, -1, 0] for i in range(12)]
    elif mode in ["proof", "portrait"]:
        w, h = w // 2, h // 2
        shots = [
            [f"{i:02}", t, -1, 0]
            for i, t in enumerate(
                [0, 2.55, 3, 4.85, 6.5, 8, 9.5, 11, 12.5, 14, 16, 19.95]
            )
        ]
    else:
        shots = [[f"{i:04}", i / 24, -1, 0] for i in range(480)]
elif mode == "preview":
    w, h = 1152, 720
elif mode == "poster":
    w, h = 2560, 1600
    shots = shots[:1] + shots[-2:]
elif mode == "clip":
    w, h = 900, 1600
    shots = [[f"{i:04}", i / 24, -1, 0] for i in range(480)]
else:
    w, h = 450, 800
    shots = [
        [f"v{i}", i, -1, 0] for i in [1, 3, 4.9, 5, 7, 9.4, 9.6, 12, 13.9, 14, 16, 19.9]
    ]
chosen = None
if calibrated or sys.argv[2:3] == ["test"]:
    from localize import estimate, load, build_refs, Image, DATA, cv
    import base64

    image = load(Image.open(DATA / "test-window.jpg"))
    chosen = estimate(None, image, build_refs())
    if calibrated and chosen["refinement"]["status"] != "accepted":
        raise ValueError("No validated camera refinement for this input")
    print({k:v for k,v in chosen.items() if k!="checks"}, flush=True)
    chosen["image"] = (
        "data:image/jpeg;base64,"
        + base64.b64encode(
            cv.imencode(".jpg", image[:, :, ::-1], [cv.IMWRITE_JPEG_QUALITY, 96])[1]
        ).decode()
    )
html = (
    Path("index.html")
    .read_text()
    .replace(
        "<head>",
        f"<head><script>window.chosen={json.dumps(chosen)};window.windowFilm={int(windowFilm)};window.shutter={int(mode in ('wide','tall'))};window.renderSize=[{w},{h}];window.renderList={json.dumps(shots)};</script>",
    )
)
end = threading.Event()


class Job(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path != "/export.html":
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=UTF-8")
        self.end_headers()
        self.wfile.write(html.encode())

    def do_POST(self):
        if self.path == "/done":
            end.set()
        else:
            name = self.path.split("/")[-1]
            if not name.replace(".", "").isalnum():
                return self.send_error(404)
            (out / (name + ".jpg")).write_bytes(
                self.rfile.read(int(self.headers["Content-Length"]))
            )
        self.send_response(200)
        self.end_headers()


server = http.server.HTTPServer(("127.0.0.1", 0), Job)
threading.Thread(target=server.serve_forever, daemon=True).start()
p = subprocess.Popen(
    [
        str(exe),
        "--use-angle=metal",
        "--enable-logging=stderr",
        "--no-first-run",
        "--disable-background-timer-throttling",
        f"http://127.0.0.1:{server.server_address[1]}/export.html",
    ],
    stderr=open(".cache/" + mode + ".log", "w"),
)
try:
    if not end.wait(720 if mode in ["clip", "tall", "wide"] else 45):
        raise TimeoutError("See .cache logs")
    print("rendered", len(shots))
finally:
    p.terminate()

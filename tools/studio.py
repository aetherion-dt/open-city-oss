"""Same-origin, loopback-only photo and IFC analysis."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io, sys, json, base64, warnings, subprocess, threading

from multiview import analyze, jpeg
from localize import Image, load, metadata, estimate, build_refs, ROOT, DATA, cv

photo_slot = threading.BoundedSemaphore(1)
ifc_slot = threading.BoundedSemaphore(1)
warnings.simplefilter("error", Image.DecompressionBombWarning)


class Studio(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, status, kind, data):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; font-src data:; img-src data: blob: 'self' https://tile.openstreetmap.org; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self' https://api.met.no https://tiles.openfreemap.org https://overpass-api.de https://s3.amazonaws.com/elevation-tiles-prod/; frame-ancestors 'none'",
        )
        self.end_headers()
        self.wfile.write(data)

    def reply(self, status, d):
        self.send(status, "application/json", json.dumps(d, allow_nan=False).encode())

    def valid(self):
        return self.headers.get("Host") == addr

    def do_GET(self):
        if not self.valid():
            return self.reply(403, {})
        if self.path.partition("?")[0] in ["/", "/index.html"]:
            return self.send(
                200, "text/html; charset=utf-8", (ROOT / "index.html").read_bytes()
            )
        if self.path == "/Lab04.ifc":
            return self.send(
                200, "application/octet-stream", (DATA / "Lab04.ifc").read_bytes()
            )
        if self.path == "/studio":
            return self.reply(200, dict(local=True))
        if self.path == "/test.jpg":
            return self.send(200, "image/jpeg", (DATA / "test-window.jpg").read_bytes())
        if self.path == "/sample.jpg":
            return self.send(200, "image/jpeg", (DATA / "observatory.jpg").read_bytes())
        return self.reply(404, {})

    def do_POST(self):
        if self.path == "/ifc":
            if (
                not self.valid()
                or self.headers.get("Origin") != "http://" + addr
                or self.headers.get("X-Local-IFC") != "1"
            ):
                return self.reply(403, {})
            try:
                n = int(self.headers.get("Content-Length", 0))
                if not 0 < n <= 12000000:
                    return self.reply(413, dict(error="12 MB 이하 IFC를 선택하세요."))
                if not ifc_slot.acquire(blocking=False):
                    return self.reply(
                        429,
                        dict(
                            error="다른 IFC를 변환 중입니다. 잠시 후 다시 시도하세요."
                        ),
                    )
                try:
                    proc = subprocess.run(
                        [sys.executable, str(ROOT / "tools/bim.py")],
                        input=self.rfile.read(n),
                        capture_output=True,
                        timeout=38,
                        cwd=ROOT,
                    )
                finally:
                    ifc_slot.release()
                if proc.returncode:
                    raise ValueError()
                payload = json.loads(proc.stdout)
                return self.reply(200, payload)
            except (ValueError, subprocess.TimeoutExpired):
                return self.reply(
                    422,
                    dict(
                        error="IFC를 변환하지 못했습니다. 형상, 부재 수와 파일 형식을 확인하세요."
                    ),
                )
        if (
            not self.valid()
            or self.path not in ("/pose", "/views")
            or self.headers.get("Origin") != "http://" + addr
            or self.headers.get("X-Local-Photo") != "1"
        ):
            return self.reply(403, {})
        if not photo_slot.acquire(blocking=False):
            return self.reply(
                429,
                dict(
                    error="busy"
                    if self.path == "/views"
                    else "다른 사진을 분석하고 있습니다."
                ),
            )
        try:
            self.photo_request()
        finally:
            photo_slot.release()

    def photo_request(self):
        multi = self.path == "/views"
        try:
            n = int(self.headers.get("Content-Length", 0))
            if multi:
                header = self.headers.get("X-Photo-Sizes", "")
                if len(header) > 40:
                    return self.reply(400, dict(error="count"))
                sizes = [int(x) for x in header.split(",")]
                if not (
                    2 <= len(sizes) <= 4
                    and sum(sizes) == n
                    and 0 < n <= 48000000
                    and all(0 < v <= 24000000 for v in sizes)
                ):
                    return self.reply(413, dict(error="size"))
            elif not 0 < n <= 24000000:
                return self.reply(413, dict(error="24MB 이하 사진을 선택해 주세요."))
            frames = []
            for length in sizes if multi else [n]:
                with Image.open(
                    io.BytesIO(self.rfile.read(length)),
                    formats=["JPEG", "PNG", "WEBP", "HEIF", "AVIF"],
                ) as img:
                    if img.width * img.height > 56000000:
                        return self.reply(
                            413,
                            dict(
                                error="size"
                                if multi
                                else "56MP 이하의 사진이 필요합니다."
                            ),
                        )
                    meta = metadata(img)
                    pixels = load(img)
                frames.append((meta, pixels))
            if multi:
                try:
                    group = analyze(frames, refs)
                except ValueError as exc:
                    return self.reply(
                        422,
                        dict(
                            error=str(exc)
                            if str(exc) in ("duplicate", "overlap", "location")
                            else "invalid"
                        ),
                    )
                for view, (_, frame) in zip(group["shots"], frames):
                    view["image"] = jpeg(frame)
                return self.reply(200, group)
            try:
                result = estimate(meta, pixels, refs)
            except ValueError as e:
                return self.reply(422, dict(error=str(e)))
            # No tags or filename in the image supplied to WebGL.
            result["image"] = (
                "data:image/jpeg;base64,"
                + base64.b64encode(
                    cv.imencode(
                        ".jpg", pixels[:, :, ::-1], [cv.IMWRITE_JPEG_QUALITY, 96]
                    )[1]
                ).decode()
            )
        except Exception:
            return self.reply(
                400,
                dict(
                    error="invalid"
                    if multi
                    else "사진을 읽지 못했습니다. JPG, PNG, WebP 또는 HEIC 원본을 사용하세요."
                ),
            )
        self.reply(200, result)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8358
    addr = f"127.0.0.1:{port}"
    refs = build_refs()
    print("Aetherion local studio http://" + addr, flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Studio).serve_forever()

#!/usr/bin/env python3
"""Local HTTP server for the T&Z Building Design static site."""
import http.server
import mimetypes
import os
import re
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
DEFAULT_PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8090

mimetypes.add_type("image/avif", ".avif")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("font/otf", ".otf")
mimetypes.add_type("font/ttf", ".ttf")
mimetypes.add_type("font/woff2", ".woff2")


class SiteHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _resolve_file(self):
        rel = urllib.parse.unquote(self.path.split("?", 1)[0].split("#", 1)[0]).lstrip("/")
        candidate = os.path.normpath(os.path.join(ROOT, rel))
        if not candidate.startswith(ROOT):
            return None
        if os.path.isdir(candidate):
            candidate = os.path.join(candidate, "index.html")
        if os.path.isfile(candidate):
            return candidate
        # Fallback for responsive gallery variants (-p-500, -p-800, etc.)
        m = re.sub(r"-p-\d+(\.\w+)$", r"\1", candidate)
        if m != candidate and os.path.isfile(m):
            return m
        return None

    def _serve(self, send_body=True):
        file_path = self._resolve_file()
        if not file_path:
            body = b"Not Found"
            self.send_response(404)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Connection", "close")
            self.end_headers()
            if send_body:
                self.wfile.write(body)
            return

        size = os.path.getsize(file_path)
        ctype = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
        range_header = self.headers.get("Range")

        try:
            if range_header:
                m = re.match(r"bytes=(\d+)-(\d*)", range_header)
                if m:
                    start = int(m.group(1))
                    end = int(m.group(2)) if m.group(2) else size - 1
                    end = min(end, size - 1)
                    if start <= end < size:
                        length = end - start + 1
                        self.send_response(206)
                        self.send_header("Content-Type", ctype)
                        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                        self.send_header("Content-Length", str(length))
                        self.send_header("Accept-Ranges", "bytes")
                        self.end_headers()
                        if send_body:
                            with open(file_path, "rb") as f:
                                f.seek(start)
                                self.wfile.write(f.read(length))
                        return

            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(size))
            self.send_header("Accept-Ranges", "bytes")
            self.end_headers()
            if send_body:
                with open(file_path, "rb") as f:
                    while True:
                        chunk = f.read(65536)
                        if not chunk:
                            break
                        self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        self._serve(send_body=True)

    def do_HEAD(self):
        self._serve(send_body=False)


class ThreadingServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    port = DEFAULT_PORT
    httpd = None
    for candidate_port in range(port, port + 20):
        try:
            httpd = ThreadingServer(("127.0.0.1", candidate_port), SiteHandler)
            port = candidate_port
            break
        except OSError:
            continue
    if httpd is None:
        raise RuntimeError("Could not bind a free port")

    with httpd:
        print(f"Serving T&Z Building Design at http://127.0.0.1:{port}", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass

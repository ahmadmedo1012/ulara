#!/usr/bin/env python3
"""Serve a single synthetic fixture on IPv4 loopback; no user or product data."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import re
import sys

work = Path(sys.argv[1])
token = sys.argv[2]
if not re.fullmatch(r"[0-9a-f]{32}", token):
    raise ValueError("invalid synthetic token")


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_GET(self):
        if self.client_address[0] != "127.0.0.1" or self.path != "/synthetic/" + token:
            self.send_error(404)
            return
        blob = json.dumps({"token": token, "mode": "synthetic-loopback-only"}).encode("ascii")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(blob)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(blob)
        (work / "host-saw-fixture-request").write_text("127.0.0.1\n")


with HTTPServer(("127.0.0.1", 0), Fixture) as server:
    temp = work / "port.tmp"
    temp.write_text(str(server.server_port) + "\n")
    temp.replace(work / "port")
    server.serve_forever(poll_interval=0.2)

"""Loopback HTTP and temporary Git fixtures for the live deploy-smoke gate."""

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

SCRIPTS = Path(__file__).resolve().parent


def spec(paths, revision=None):
    result = {"openapi": "3.1.0", "info": {"title": "Fixture", "version": "1"}, "paths": paths}
    if revision is not None:
        result["x-ulara-build-revision"] = revision
    return result


PATHS = {"/health": {"get": {"responses": {"200": {"description": "OK"}}}}}


class LiveOpenAPITest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name)
        self.git("init", "--quiet")
        self.git("config", "user.email", "fixture@example.invalid")
        self.git("config", "user.name", "OpenAPI fixture")
        scripts = self.repo / "scripts"
        scripts.mkdir()
        for name in ("check-live-openapi.sh", "deploy-input-diff.sh", "compare-live-openapi.py"):
            shutil.copyfile(SCRIPTS / name, scripts / name)
        self.write("docs/api/openapi.json", json.dumps(spec(PATHS)))
        self.live = self.commit("deployed")
        self.expected = self.live
        self.seen = []

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.repo, text=True).strip()

    def write(self, name, value):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(value, encoding="utf-8")

    def commit(self, message):
        self.git("add", ".")
        self.git("commit", "--quiet", "-m", message)
        return self.git("rev-parse", "HEAD")

    @contextmanager
    def server(self, asset_status, asset_type, asset_body, later_build_id):
        live, seen = self.live, self.seen

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def do_GET(self):
                seen.append(self.path)
                if self.path in ("/api/v1/status", "/api/v1/health"):
                    old_or_new = later_build_id if len(seen) > 3 and later_build_id else live[:12]
                    status, content_type = 200, "application/json; charset=utf-8"
                    body = json.dumps({"data": {"ok": True, "buildId": old_or_new}})
                elif self.path == f"/assets/openapi-{live}.json":
                    status, content_type, body = asset_status, asset_type, asset_body
                else:
                    status, content_type, body = 404, "text/plain", "not found"
                encoded = body.encode()
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(encoded)))
                self.end_headers()
                self.wfile.write(encoded)

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = Thread(target=server.serve_forever)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/api/v1"
            finally:
                server.shutdown()
                thread.join()

    def run_smoke(self, status=200, mime="application/json", body=None, later_build_id=None):
        if body is None:
            body = json.dumps(spec(PATHS, self.live))
        with self.server(status, mime, body, later_build_id) as base:
            return subprocess.run(
                ["bash", "scripts/check-live-openapi.sh", base, self.expected],
                cwd=self.repo, text=True, capture_output=True, check=False, timeout=15,
            )

    def assert_failed(self, result, detail):
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(detail, result.stderr)
        self.assertNotIn("PASS:", result.stdout)

    def test_exact_revision_and_matching_operations_pass(self):
        result = self.run_smoke(mime="application/vnd.oai.openapi+json; charset=utf-8")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f"Verified expected live commit {self.live}", result.stdout)
        self.assertIn("PASS:", result.stdout)
        self.assertEqual(self.seen, ["/api/v1/status", "/api/v1/health", f"/assets/openapi-{self.live}.json",
                                     "/api/v1/status", "/api/v1/health"])

    def test_http_200_spa_html_fails_with_endpoint_and_type(self):
        result = self.run_smoke(mime="text/html", body="<html>SPA</html>")
        self.assert_failed(result, f"/assets/openapi-{self.live}.json status=200 type=text/html")

    def test_http_401_json_fails_with_endpoint_and_status(self):
        result = self.run_smoke(status=401, body='{"error":{"code":"UNAUTHENTICATED"}}')
        self.assert_failed(result, f"/assets/openapi-{self.live}.json status=401 type=application/json")

    def test_http_200_json_error_is_not_a_spec(self):
        result = self.run_smoke(body='{"error":{"code":"UNAUTHENTICATED"}}')
        self.assert_failed(result, "JSON is not an OpenAPI document")

    def test_malformed_json_fails(self):
        result = self.run_smoke(body='{"openapi":')
        self.assert_failed(result, "not UTF-8 JSON")

    def test_unavailable_spec_fails(self):
        result = self.run_smoke(status=404, mime="text/plain", body="not found")
        self.assert_failed(result, "status=404 type=text/plain")

    def test_missing_operation_fails(self):
        result = self.run_smoke(body=json.dumps(spec({}, self.live)))
        self.assert_failed(result, "GET '/health'")

    def test_revision_marker_mismatch_fails(self):
        result = self.run_smoke(body=json.dumps(spec(PATHS, "a" * 40)))
        self.assert_failed(result, "release contract revision does not match")

    def test_deployment_changed_during_fetch_fails(self):
        result = self.run_smoke(later_build_id="a" * 12)
        self.assert_failed(result, "verified live revision changed")

    def test_only_non_shipping_change_can_compare_older_live_commit(self):
        self.write("docs/note.md", "docs-only")
        self.expected = self.commit("docs only")
        result = self.run_smoke()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f"comparing live commit {self.live}; checked-out reference is {self.expected}", result.stdout)
        self.assertIn("PASS:", result.stdout)

    def test_contract_snapshot_and_lock_are_shipping_inputs_but_contract_tests_are_not(self):
        for filename, status in (
            ("backend/contracts/openapi-response-snapshot.json", 1),
            ("backend/contracts/openapi-response-snapshot.lock.json", 1),
            ("backend/tests/contract/api-contract.test.ts", 0),
        ):
            with self.subTest(filename=filename):
                self.write(filename, "fixture")
                change = self.commit(filename)
                result = subprocess.run(["bash", "scripts/deploy-input-diff.sh", self.live, change],
                                        cwd=self.repo, check=False, capture_output=True)
                self.assertEqual(result.returncode, status, result.stderr)
                self.live = change

    def test_shipping_change_cannot_compare_previous_live_commit(self):
        self.write("backend/scripts/generate-openapi.ts", "changed release input")
        self.expected = self.commit("ship")
        result = self.run_smoke()
        self.assert_failed(result, "differs from expected shipping commit")
        self.assertEqual(self.seen, ["/api/v1/status", "/api/v1/health"])


if __name__ == "__main__":
    unittest.main()

"""Offline contract outcomes for the Deploy Smoke OpenAPI comparator."""

import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

COMPARATOR = Path(__file__).resolve().with_name("compare-live-openapi.py")

OPERATION = {"responses": {"200": {"description": "OK"}}}

def spec(paths):
    return {"openapi": "3.1.0", "info": {"title": "Test API", "version": "1.0.0"}, "paths": paths}


class CompareOpenAPITest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.reference, self.root, self.api = [root / name for name in ("committed", "root", "api")]
        self.put(self.reference, spec({"/health": {"get": OPERATION}, "/items": {"get": OPERATION, "post": OPERATION}}))

    def put(self, path, document):
        path.write_text(json.dumps(document), encoding="utf-8")

    def compare(self):
        return subprocess.run(
            [sys.executable, str(COMPARATOR), str(self.reference), str(self.root), str(self.api)],
            capture_output=True, text=True, check=False,
        )

    def test_matching_contract_with_addition_passes(self):
        self.put(self.root, spec({
            "/health": {"get": OPERATION}, "/items": {"get": OPERATION, "post": OPERATION, "parameters": []},
            "/new": {"get": OPERATION},
        }))
        result = self.compare()
        self.assertEqual(0, result.returncode)
        self.assertIn("PASS:", result.stdout)

    def test_html_can_fall_back_to_valid_api_spec(self):
        self.root.write_text("<html>SPA fallback</html>", encoding="utf-8")
        self.api.write_bytes(self.reference.read_bytes())
        result = self.compare()
        self.assertEqual(0, result.returncode)
        self.assertIn("PASS:", result.stdout)

    def test_html_and_json_error_fail_closed(self):
        self.root.write_text("<html>SPA fallback</html>", encoding="utf-8")
        self.put(self.api, {"error": {"code": "UNAUTHENTICATED"}})
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn(f"Live spec file {self.root}: not UTF-8 JSON", result.stderr)
        self.assertIn(f"Live spec file {self.api}: JSON is not an OpenAPI document", result.stderr)
        self.assertIn("no usable live OpenAPI spec", result.stderr)
        self.assertNotIn("PASS:", result.stdout)

    def test_missing_downloads_fail_closed(self):
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn(f"Live spec file {self.root}: unavailable", result.stderr)
        self.assertIn("no usable live OpenAPI spec", result.stderr)

    def test_malformed_json_fails_closed(self):
        self.root.write_text('{"openapi":', encoding="utf-8")
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn(f"Live spec file {self.root}: not UTF-8 JSON", result.stderr)
        self.assertIn("no usable live OpenAPI spec", result.stderr)

    def test_paths_without_version_cannot_pose_as_valid_spec(self):
        self.put(self.root, {"paths": spec({})["paths"]})
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("version marker", result.stderr)

    def test_version_present_but_missing_info_is_malformed(self):
        self.put(self.root, {"openapi": "3.1.0", "paths": {}})
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("info.title and info.version", result.stderr)

    def test_valid_spec_missing_method_fails(self):
        self.put(self.root, spec({"/health": {"get": OPERATION}, "/items": {"get": OPERATION}}))
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("POST '/items'", result.stderr)
        self.assertNotIn("skipped", result.stdout)

    def test_valid_empty_paths_fails_against_nonempty_contract(self):
        self.put(self.root, spec({}))
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("GET '/health'", result.stderr)

    def test_recognizable_malformed_live_spec_fails(self):
        self.put(self.root, spec([]))
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("OpenAPI comparison could not complete", result.stderr)

    def test_all_methods_present_but_no_operation_has_responses_fails(self):
        self.put(self.root, spec({"/health": {"get": {}}, "/items": {"get": {}, "post": {}}}))
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("invalid OpenAPI response map", result.stderr)
        self.assertNotIn("PASS:", result.stdout)

    def test_wrong_type_or_empty_response_map_fails(self):
        for responses in ([], {}, {"200": []}):
            with self.subTest(responses=responses):
                self.put(self.root, spec({"/health": {"get": {"responses": responses}}}))
                result = self.compare()
                self.assertNotEqual(0, result.returncode)
                self.assertIn("invalid OpenAPI response map", result.stderr)
                self.assertNotIn("PASS:", result.stdout)

    def test_broken_committed_spec_fails_even_without_live_downloads(self):
        self.reference.write_text("not json", encoding="utf-8")
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("OpenAPI comparison could not complete", result.stderr)

    def test_unexpected_read_failure_is_not_a_skip(self):
        self.root.mkdir()
        result = self.compare()
        self.assertNotEqual(0, result.returncode)
        self.assertIn("OpenAPI comparison could not complete", result.stderr)


if __name__ == "__main__":
    unittest.main()

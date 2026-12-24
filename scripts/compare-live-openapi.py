#!/usr/bin/env python3
"""Compare already-downloaded OpenAPI specs. This tool never fetches a URL."""

import argparse
import json
import re
import sys
from pathlib import Path

HTTP_METHODS = {"get", "put", "post", "delete", "options", "head", "patch", "trace"}


def operations(spec):
    # Check the document envelope, then compare operation presence. This
    # is not a full OpenAPI schema validator.
    if not isinstance(spec, dict):
        raise ValueError("expected an OpenAPI document object")
    version = spec.get("openapi")
    openapi3 = isinstance(version, str) and re.fullmatch(r"3\.[0-9]+\.[0-9]+", version) and "swagger" not in spec
    swagger2 = spec.get("swagger") == "2.0" and "openapi" not in spec
    if not (openapi3 or swagger2):
        raise ValueError("expected an OpenAPI 3.x or Swagger 2.0 version marker")
    info = spec.get("info")
    if not isinstance(info, dict) or not all(
        isinstance(info.get(key), str) and info[key].strip() for key in ("title", "version")
    ):
        raise ValueError("expected nonempty OpenAPI info.title and info.version")
    if not isinstance(spec.get("paths"), dict):
        raise ValueError("expected an OpenAPI paths object")
    result = set()
    for path, item in spec["paths"].items():
        if path.startswith("x-"):
            continue
        if not path.startswith("/") or not isinstance(item, dict):
            raise ValueError("invalid OpenAPI path item")
        for method in HTTP_METHODS.intersection(item):
            operation = item[method]
            responses = operation.get("responses") if isinstance(operation, dict) else None
            # Presence of a method key alone does not establish an operation.
            # Require a nonempty response map, without trying to validate
            # schemas, response codes, or the rest of the OpenAPI document.
            if not isinstance(responses, dict) or not responses or not all(
                isinstance(response, dict) for response in responses.values()
            ):
                raise ValueError(f"invalid OpenAPI response map for {method.upper()} {path!r}")
            result.add((method, path))
    return result


def find_live(paths, expected_revision):
    for path in paths:
        try:
            spec = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            print(f"Live spec file {path}: unavailable", file=sys.stderr)
            continue
        except (UnicodeError, json.JSONDecodeError):
            print(f"Live spec file {path}: not UTF-8 JSON", file=sys.stderr)
            continue
        if isinstance(spec, dict) and {"paths", "openapi", "swagger"}.intersection(spec):
            try:
                if expected_revision is not None and spec.get("x-ulara-build-revision") != expected_revision:
                    raise ValueError("release contract revision does not match the verified live deployment")
                return operations(spec)
            except ValueError as exc:
                raise ValueError(f"live spec file {path}: {exc}") from exc
        print(f"Live spec file {path}: JSON is not an OpenAPI document", file=sys.stderr)
    raise ValueError("no usable live OpenAPI spec; the required comparison did not run")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--expect-revision", help="require the artifact to declare this verified commit")
    parser.add_argument("committed", type=Path)
    parser.add_argument("live", nargs="+", type=Path)
    args = parser.parse_args()
    try:
        expected = operations(json.loads(args.committed.read_text(encoding="utf-8")))
        if not expected:
            raise ValueError("committed contract has no operations")
        live = find_live(args.live, args.expect_revision)
    except (OSError, UnicodeError, ValueError) as exc:
        print(f"FAIL: OpenAPI comparison could not complete: {exc}", file=sys.stderr)
        return 1

    missing = sorted(expected - live)
    print(f"Live operations: {len(live)}; committed operations: {len(expected)}")
    if missing:
        print("FAIL: committed operations missing from the live spec:", file=sys.stderr)
        for method, path in missing:
            print(f"  {method.upper()} {path!r}", file=sys.stderr)
        return 1

    print("PASS: every committed operation exists in the live spec.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

# OpenAPI response snapshot

The API contract test and OpenAPI generator share `openapi-response-snapshot.json`. The repository source-filter rules keep this file and its lock and exclude backend tests. Release generation requires `--response-snapshot` and checks the input bytes and the exact operation keys where a response overlay was emitted. The normal `npm run api:openapi` docs command still works independently of the release lock.

When recording an intentional contract change in a local test database, review the changed snapshot and regenerated `docs/api/openapi.json` together. Update the lock's `sha256` from `sha256sum backend/contracts/openapi-response-snapshot.json` and its covered operation keys from the reviewed document's `x-generator.snapshotCoveredRoutes`. Verify release generation with the compiled backend offline before shipping. Do not record snapshots from production.

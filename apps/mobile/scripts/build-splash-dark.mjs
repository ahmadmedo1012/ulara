#!/usr/bin/env node
// Compatibility entry point; the canonical generator owns the geometry and palette.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const generator = fileURLToPath(new URL("../../../scripts/brand/build-app-icons.mjs", import.meta.url));
const result = spawnSync(process.execPath, [generator, "--png", "--splash-dark", ...process.argv.slice(2)], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

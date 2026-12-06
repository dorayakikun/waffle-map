#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function discoverChecks(topLevelNames, nestedNames) {
  const top = topLevelNames.filter((name) => /^check-.*\.mjs$/.test(name)).sort();
  const nested = nestedNames.filter((name) => name.endsWith(".mjs")).sort();
  return [
    ...top.map((name) => `scripts/${name}`),
    ...nested.map((name) => `scripts/checks/${name}`),
  ];
}

function selfTest() {
  const found = discoverChecks(
    ["check-docs-sync.mjs", "mutator.mjs", "run-checks.mjs", "notes.txt"],
    ["check-theme-sync.mjs", "README.md"],
  );
  const expected = ["scripts/check-docs-sync.mjs", "scripts/checks/check-theme-sync.mjs"];
  if (found.join("\n") !== expected.join("\n")) {
    console.error(
      "Check discovery self-test did not pick up scripts/checks without a hand-written list. Add the file under scripts/checks/ and leave package.json, CI, and the stop hook alone.",
    );
    console.error(found.join("\n"));
    process.exit(1);
  }
}

function namesIn(dir) {
  try {
    return readdirSync(dir);
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

selfTest();

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = dirname(scriptDir);
const relative = discoverChecks(namesIn(scriptDir), namesIn(join(scriptDir, "checks")));
if (relative.length === 0) {
  console.error(
    "No workspace checks found. Add scripts/check-*.mjs or a file under scripts/checks/. npm run check:all runs both.",
  );
  process.exit(1);
}

let failed = false;
for (const rel of relative) {
  const result = spawnSync(process.execPath, [join(root, rel)], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  const output = `${result.stdout || ""}${result.stderr || ""}`;
  if (output) process.stdout.write(output.endsWith("\n") ? output : `${output}\n`);
  if (result.status !== 0) {
    failed = true;
    console.error(`Workspace check failed: ${rel}`);
  }
}

if (failed) process.exit(1);
console.log(`Workspace checks passed (${relative.length} files).`);

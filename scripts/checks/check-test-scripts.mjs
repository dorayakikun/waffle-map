#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();

export function findWatchTraps(scripts) {
  const errors = [];
  for (const [name, script] of Object.entries(scripts ?? {})) {
    if (name === "test") continue;
    for (const part of String(script).split("&&")) {
      const command = part.trim();
      const invokesWatchTest =
        /^npm run test(?:\s|$)/.test(command) || /^npm test(?:\s|$)/.test(command);
      if (!invokesWatchTest) continue;
      if (/\s--\s+--run\b/.test(command) || /\s--run\b/.test(command)) continue;
      errors.push(
        `"${name}" runs \`${command}\`, which is Vitest watch mode and does not exit. Use \`vitest run\` so later commands in the script can start. \`test:all\` hung this way until ccbb196.`,
      );
    }
  }
  return errors;
}

function selfTest() {
  const historical = findWatchTraps({
    test: "vitest",
    "test:all": "npm run test && npm run test:e2e",
  });
  if (
    historical.length !== 1 ||
    !historical[0].includes("test:all") ||
    !historical[0].includes("npm run test")
  ) {
    console.error("Test-script self-test did not report the pre-ccbb196 test:all watch trap.");
    console.error(historical.join("\n"));
    process.exit(1);
  }
  const fixed = findWatchTraps({
    test: "vitest",
    "test:all": "vitest run && npm run test:e2e",
  });
  if (fixed.length > 0) {
    console.error("Test-script self-test flagged the fixed test:all script.");
    console.error(fixed.join("\n"));
    process.exit(1);
  }
}

selfTest();

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const errors = findWatchTraps(pkg.scripts);
if (errors.length > 0) {
  console.error("Test script check failed. A script chains the watch-mode test command:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("Test script check passed.");

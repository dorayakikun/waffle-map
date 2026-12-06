#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const vitestBin = resolve(root, "node_modules/.bin/vitest");

export function missingPropertyFiles(allFiles, listedFiles) {
  const listed = new Set(listedFiles);
  return allFiles.filter((file) => !listed.has(file));
}

function selfTest() {
  const missed = missingPropertyFiles(
    [
      "src/domain/__tests__/roundPoint.property.test.ts",
      "src/utils/__tests__/meshcodeUrl.property.test.ts",
    ],
    ["src/domain/__tests__/roundPoint.property.test.ts"],
  );
  if (!missed.includes("src/utils/__tests__/meshcodeUrl.property.test.ts")) {
    console.error(
      "Property-test self-test did not report meshcodeUrl.property.test.ts when the domain-only glob from #566 is used.",
    );
    process.exit(1);
  }
  if (
    missingPropertyFiles(
      ["src/utils/__tests__/meshcodeUrl.property.test.ts"],
      ["src/utils/__tests__/meshcodeUrl.property.test.ts"],
    ).length > 0
  ) {
    console.error("Property-test self-test flagged a file that was listed.");
    process.exit(1);
  }
}

function propertyTestFiles() {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => file.endsWith(".property.test.ts"));
}

function listedByScript(script) {
  const tokens = script.trim().split(/\s+/);
  if (tokens[0] !== "vitest") {
    throw new Error(
      'package.json script "test:property" must start with vitest so it can be checked against every *.property.test.ts file.',
    );
  }
  const args = tokens.slice(1).filter((token) => token !== "run" && token !== "--run");
  const command = `"${vitestBin}" list --run ${args.join(" ")}`;
  const result = spawnSync("sh", ["-c", command], { cwd: root, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      `Could not list tests for "test:property" (${script}):\n${result.stderr || result.stdout}`,
    );
  }
  const listed = new Set();
  for (const match of `${result.stdout}\n${result.stderr}`.matchAll(/(\S+\.property\.test\.ts)/g)) {
    listed.add(match[1].replace(/^\.\//, ""));
  }
  return [...listed];
}

selfTest();

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const script = pkg.scripts?.["test:property"];
if (!script) {
  console.error('package.json is missing script "test:property".');
  process.exit(1);
}

const allFiles = propertyTestFiles();
let listed;
try {
  listed = listedByScript(script);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

const missed = missingPropertyFiles(allFiles, listed);
if (missed.length > 0) {
  console.error(
    "npm run test:property does not run every *.property.test.ts file. The script was pinned to src/domain/__tests__/*.property.test.ts in #566; property tests added outside that directory (meshcodeUrl.property.test.ts in #574) are skipped. Point test:property at every *.property.test.ts file, for example: vitest run property.test.ts",
  );
  for (const file of missed) console.error(`  - ${file}`);
  process.exit(1);
}

console.log(`Property test check passed (${allFiles.length} files).`);

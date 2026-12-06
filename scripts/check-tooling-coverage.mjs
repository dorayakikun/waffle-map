#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();

export function globToRegExp(pattern) {
  let source = "";
  for (let i = 0; i < pattern.length; i++) {
    if (pattern.startsWith("**/", i)) {
      source += "(?:.*/)?";
      i += 2;
      continue;
    }
    if (pattern.startsWith("**", i)) {
      source += ".*";
      i += 1;
      continue;
    }
    const char = pattern[i];
    if (char === "*") source += "[^/]*";
    else if (char === "?") source += "[^/]";
    else source += char.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`);
}

export function matchesBiome(file, patterns) {
  let included = false;
  for (const pattern of patterns) {
    const negate = pattern.startsWith("!");
    const body = negate ? pattern.slice(1) : pattern;
    const asFile = globToRegExp(body);
    const asDir = globToRegExp(`${body.replace(/\/$/, "")}/**`);
    if (!asFile.test(file) && !asDir.test(file)) continue;
    included = !negate;
  }
  return included;
}

export function matchesTsconfig(file, include) {
  return include.some((entry) => {
    const normalized = entry.replace(/\/$/, "");
    return file === normalized || file.startsWith(`${normalized}/`);
  });
}

function selfTest() {
  const srcOnly = ["**/src/**/*.ts", "**/src/**/*.tsx"];
  if (matchesBiome("vite.config.ts", srcOnly) || matchesBiome("scripts/mutator.mjs", srcOnly)) {
    console.error(
      "Tooling self-test treated a file outside src/ as linted by the old biome include.",
    );
    process.exit(1);
  }
  if (!matchesBiome("src/index.tsx", srcOnly)) {
    console.error("Tooling self-test did not match src/index.tsx against the old biome include.");
    process.exit(1);
  }
  if (matchesTsconfig("netlify/functions/og.ts", ["src"])) {
    console.error(
      "Tooling self-test treated netlify/functions/og.ts as typechecked by include: [src].",
    );
    process.exit(1);
  }
  if (!matchesTsconfig("src/index.tsx", ["src"])) {
    console.error("Tooling self-test did not match src/index.tsx against include: [src].");
    process.exit(1);
  }
  const widened = ["**/*.ts", "**/*.tsx", "**/*.mjs", "!**/node_modules", "!**/dist"];
  if (!matchesBiome("vite.config.ts", widened) || !matchesBiome("scripts/mutator.mjs", widened)) {
    console.error(
      "Tooling self-test did not match vite.config.ts and scripts under **/*.{ts,mjs}.",
    );
    process.exit(1);
  }
  if (matchesBiome("node_modules/typescript/lib/typescript.d.ts", widened)) {
    console.error("Tooling self-test failed to exclude node_modules.");
    process.exit(1);
  }
}

function tracked(extensions) {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => extensions.some((extension) => file.endsWith(extension)));
}

selfTest();

const biome = JSON.parse(readFileSync(resolve(root, "biome.json"), "utf8"));
const tsconfig = JSON.parse(readFileSync(resolve(root, "tsconfig.json"), "utf8"));
const biomePatterns = biome.files?.includes ?? [];
const tsInclude = tsconfig.include ?? [];
const errors = [];

for (const file of tracked([".ts", ".tsx", ".mjs"])) {
  if (!matchesBiome(file, biomePatterns)) {
    errors.push(
      `biome.json does not lint ${file}. Tooling stopped at src/, so vite.config.ts, vitest.config.ts, netlify, e2e, and scripts drifted (tab indentation in the Vite configs). Add "**/*.ts", "**/*.tsx", and "**/*.mjs" to files.includes.`,
    );
  }
}

for (const file of tracked([".ts", ".tsx"])) {
  if (!matchesTsconfig(file, tsInclude)) {
    errors.push(
      `tsconfig.json include does not typecheck ${file}. npm run typecheck only saw "src", so Netlify functions and config TypeScript were unchecked. Add the file's directory (or the file) to include.`,
    );
  }
}

if (errors.length > 0) {
  console.error("Tooling coverage check failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("Tooling coverage check passed.");

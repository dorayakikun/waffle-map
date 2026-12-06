#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();

const LINKS = [
  {
    constant: "MESH_COLORS.grid",
    pattern: /grid:\s*"(#[0-9a-fA-F]{6})"/,
    token: "--wm-secondary-500",
  },
  {
    constant: "MESH_COLORS.userInput",
    pattern: /userInput:\s*"(#[0-9a-fA-F]{6})"/,
    token: "--wm-primary-600",
  },
  {
    constant: "MESH_COLORS.debug.outline",
    pattern: /outline:\s*"(#[0-9a-fA-F]{6})"/,
    token: "--wm-primary-500",
  },
];

function tokenValue(css, name) {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  return match ? match[1].toLowerCase() : null;
}

function hexToRgb(hex) {
  const value = hex.slice(1);
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

export function compareTheme(css, constants) {
  const errors = [];
  for (const link of LINKS) {
    const token = tokenValue(css, link.token);
    const constant = constants.match(link.pattern);
    if (!token) {
      errors.push(
        `${link.token} is missing from src/theme/tokens.css. ${link.constant} in src/theme/constants.ts must use that hex because Leaflet cannot read CSS variables.`,
      );
      continue;
    }
    if (!constant) {
      errors.push(
        `${link.constant} is missing from src/theme/constants.ts. Set it to ${link.token} (${token}) from src/theme/tokens.css. Leaflet cannot read CSS variables, so update both together.`,
      );
      continue;
    }
    if (constant[1].toLowerCase() !== token) {
      errors.push(
        `${link.constant} is ${constant[1]} but src/theme/tokens.css ${link.token} is ${token}. Leaflet cannot read CSS variables, so src/theme/constants.ts must use the same hex. Update both together.`,
      );
    }
  }

  const primary = tokenValue(css, "--wm-primary-500");
  const background = constants.match(
    /background:\s*"rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)"/,
  );
  if (!primary) {
    errors.push(
      "--wm-primary-500 is missing from src/theme/tokens.css. MESH_COLORS.debug.background must be that color at alpha 0.2.",
    );
  } else if (!background) {
    errors.push(
      "MESH_COLORS.debug.background is missing from src/theme/constants.ts. Set it to rgba() of --wm-primary-500 at alpha 0.2. Leaflet cannot read CSS variables, so update both together.",
    );
  } else {
    const [red, green, blue] = hexToRgb(primary);
    const alpha = Number(background[4]);
    if (
      Number(background[1]) !== red ||
      Number(background[2]) !== green ||
      Number(background[3]) !== blue ||
      alpha !== 0.2
    ) {
      errors.push(
        `MESH_COLORS.debug.background is rgba(${background[1]}, ${background[2]}, ${background[3]}, ${background[4]}) but src/theme/tokens.css --wm-primary-500 is ${primary}. Use rgba(${red}, ${green}, ${blue}, 0.2). Leaflet cannot read CSS variables, so update both together.`,
      );
    }
  }
  return errors;
}

function selfTest() {
  const css = `:root {
    --wm-primary-500: #6366f1;
    --wm-primary-600: #4f46e5;
    --wm-secondary-500: #a855f7;
  }`;
  const drifted = `export const MESH_COLORS = {
    grid: "#000000",
    userInput: "#4F46E5",
    debug: { background: "rgba(99, 102, 241, 0.2)", outline: "#6366F1" },
  }`;
  const errors = compareTheme(css, drifted);
  if (!errors.some((error) => error.includes("MESH_COLORS.grid") && error.includes("#000000"))) {
    console.error("Theme sync self-test did not report a drifted MESH_COLORS.grid hex.");
    console.error(errors.join("\n"));
    process.exit(1);
  }
  const aligned = drifted.replace("#000000", "#A855F7");
  const clean = compareTheme(css, aligned);
  if (clean.length > 0) {
    console.error("Theme sync self-test flagged aligned colors:");
    console.error(clean.join("\n"));
    process.exit(1);
  }
}

selfTest();

const css = readFileSync(resolve(root, "src/theme/tokens.css"), "utf8");
const constants = readFileSync(resolve(root, "src/theme/constants.ts"), "utf8");
const errors = compareTheme(css, constants);
if (errors.length > 0) {
  console.error(
    "Theme sync check failed. Leaflet color constants drifted from src/theme/tokens.css:",
  );
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("Theme sync check passed.");

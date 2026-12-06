#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseSync } from "oxc-parser";

const root = process.cwd();

const ROOT_STMT = new Set([
  "ExpressionStatement",
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "SwitchStatement",
  "TryStatement",
  "ThrowStatement",
  "DebuggerStatement",
  "LabeledStatement",
  "BlockStatement",
]);

function isTestPath(file) {
  return (
    file.includes("/__tests__/") ||
    file.endsWith(".test.ts") ||
    file.endsWith(".test.tsx") ||
    file.endsWith(".spec.ts") ||
    file.endsWith(".spec.tsx")
  );
}

function resolveImport(fromFile, spec, files) {
  if (!spec.startsWith(".")) return null;
  const base = resolve(dirname(resolve(root, fromFile)), spec);
  const rel = base.startsWith(root) ? base.slice(root.length + 1) : base;
  const trimmed = rel.replace(/\/$/, "");
  const candidates = [
    trimmed,
    trimmed.replace(/\.tsx?$/, ""),
    `${trimmed}.ts`,
    `${trimmed}.tsx`,
    `${trimmed}/index.ts`,
    `${trimmed}/index.tsx`,
  ];
  for (const candidate of candidates) {
    if (files.has(candidate)) return candidate;
  }
  return null;
}

function lineNumberAt(source, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (source.charCodeAt(i) === 10) line++;
  }
  return line;
}

function isNonReference(node, parent) {
  if (!parent) return false;
  if (parent.type === "MemberExpression" && parent.property === node && parent.computed !== true) {
    return true;
  }
  if (
    parent.type === "Property" &&
    parent.key === node &&
    parent.computed !== true &&
    parent.shorthand !== true
  ) {
    return true;
  }
  if (parent.type === "MethodDefinition" && parent.key === node && parent.computed !== true) {
    return true;
  }
  if (parent.type === "PropertyDefinition" && parent.key === node && parent.computed !== true) {
    return true;
  }
  return false;
}

function bindingForChild(node, key, inBinding) {
  if (key === "typeAnnotation" || key === "returnType") return false;
  if (node.type === "TSTypeParameter" && (key === "constraint" || key === "default")) return false;
  if (node.type === "VariableDeclarator" && key === "id") return true;
  if (
    (node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression" ||
      node.type === "TSDeclareFunction") &&
    (key === "params" || key === "id" || key === "typeParameters")
  ) {
    return true;
  }
  if (node.type === "ClassDeclaration" && (key === "id" || key === "typeParameters")) return true;
  if (
    (node.type === "TSTypeAliasDeclaration" ||
      node.type === "TSInterfaceDeclaration" ||
      node.type === "TSEnumDeclaration") &&
    (key === "id" || key === "typeParameters")
  ) {
    return true;
  }
  if (node.type === "CatchClause" && key === "param") return true;
  if (node.type === "AssignmentPattern" && key === "left") return true;
  if (node.type === "AssignmentPattern" && key === "right") return false;
  if (node.type === "RestElement") return true;
  if (node.type === "ObjectPattern" || node.type === "ArrayPattern") return true;
  if (node.type === "ImportDeclaration" || node.type === "ExportSpecifier") return true;
  if (node.type === "TSTypeParameter" || node.type === "TSTypeParameterDeclaration") return true;
  if (node.type === "TSParameterProperty") return true;
  if (inBinding && node.type === "Property" && (key === "key" || key === "value")) return true;
  return inBinding;
}

function walk(node, parent, inBinding, visit) {
  if (!node || typeof node !== "object" || !node.type) return;
  visit(node, parent, inBinding);
  for (const key of Object.keys(node)) {
    if (key === "type" || key === "start" || key === "end") continue;
    const value = node[key];
    const childBinding = bindingForChild(node, key, inBinding);
    if (Array.isArray(value)) {
      for (const child of value) walk(child, node, childBinding, visit);
    } else if (value && typeof value === "object" && value.type) {
      walk(value, node, childBinding, visit);
    }
  }
}

function patternNames(id, out) {
  if (!id) return;
  if (id.type === "Identifier") out.push(id.name);
  else if (id.type === "AssignmentPattern") patternNames(id.left, out);
  else if (id.type === "RestElement") patternNames(id.argument, out);
  else if (id.type === "ObjectPattern") {
    for (const prop of id.properties) {
      if (prop.type === "RestElement") patternNames(prop.argument, out);
      else if (prop.type === "Property") patternNames(prop.value, out);
    }
  } else if (id.type === "ArrayPattern") {
    for (const el of id.elements) patternNames(el, out);
  }
}

function declarationNames(decl) {
  const names = [];
  if (!decl) return names;
  if (
    decl.type === "FunctionDeclaration" ||
    decl.type === "ClassDeclaration" ||
    decl.type === "TSTypeAliasDeclaration" ||
    decl.type === "TSInterfaceDeclaration" ||
    decl.type === "TSEnumDeclaration" ||
    decl.type === "TSDeclareFunction"
  ) {
    if (decl.id) names.push(decl.id.name);
    return names;
  }
  if (decl.type === "VariableDeclaration") {
    for (const d of decl.declarations) patternNames(d.id, names);
  }
  return names;
}

function dynamicImports(source) {
  const found = [];
  const re =
    /import\(\s*(?:\/\*[\s\S]*?\*\/\s*)?["']([^"']+)["']\s*\)\s*\.then\(\s*\(\s*([A-Za-z_$][\w$]*)\s*\)\s*=>\s*[\s\S]*?\2\.([A-Za-z_$][\w$]*)/g;
  for (const match of source.matchAll(re)) {
    found.push({ spec: match[1], name: match[3] });
  }
  return found;
}

export function findUnusedExports(sources) {
  const files = new Set(sources.keys());
  const programs = new Map();
  for (const [file, code] of sources) {
    programs.set(file, parseSync(file, code));
  }

  const external = new Set();
  const reexports = [];

  for (const [file, code] of sources) {
    if (isTestPath(file)) continue;
    const program = programs.get(file).program;
    for (const stmt of program.body) {
      if (stmt.type === "ImportDeclaration") {
        const from = resolveImport(file, stmt.source.value, files);
        if (!from || isTestPath(from)) continue;
        for (const spec of stmt.specifiers) {
          if (spec.type === "ImportSpecifier") external.add(`${from}#${spec.imported.name}`);
          else if (spec.type === "ImportDefaultSpecifier") external.add(`${from}#default`);
          else if (spec.type === "ImportNamespaceSpecifier") external.add(`${from}#*`);
        }
      }
      if (stmt.type === "ExportNamedDeclaration" && stmt.source && stmt.specifiers) {
        const from = resolveImport(file, stmt.source.value, files);
        for (const spec of stmt.specifiers) {
          reexports.push({
            file,
            exported: spec.exported.name,
            from,
            local: spec.local.name,
            start: spec.start ?? stmt.start,
          });
        }
      }
      if (stmt.type === "ExportAllDeclaration" && stmt.source) {
        const from = resolveImport(file, stmt.source.value, files);
        if (from) external.add(`${from}#*`);
      }
    }
    for (const dyn of dynamicImports(code)) {
      const from = resolveImport(file, dyn.spec, files);
      if (from) external.add(`${from}#${dyn.name}`);
    }
  }

  for (const key of [...external]) {
    if (!key.endsWith("#*")) continue;
    const file = key.slice(0, -2);
    const program = programs.get(file)?.program;
    if (!program) continue;
    for (const stmt of program.body) {
      if (stmt.type === "ExportNamedDeclaration" && stmt.declaration) {
        for (const name of declarationNames(stmt.declaration)) external.add(`${file}#${name}`);
      }
      if (stmt.type === "ExportDefaultDeclaration") external.add(`${file}#default`);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const rex of reexports) {
      if (!rex.from) continue;
      if (!external.has(`${rex.file}#${rex.exported}`)) continue;
      const src = `${rex.from}#${rex.local}`;
      if (!external.has(src)) {
        external.add(src);
        changed = true;
      }
    }
  }

  const unused = [];

  for (const [file, code] of sources) {
    if (isTestPath(file) || !file.startsWith("src/")) continue;
    const program = programs.get(file).program;
    const statements = program.body;
    const declStmts = new Map();

    function addDecl(name, index) {
      const list = declStmts.get(name) ?? [];
      list.push(index);
      declStmts.set(name, list);
    }

    statements.forEach((stmt, index) => {
      if (stmt.type === "FunctionDeclaration" || stmt.type === "ClassDeclaration") {
        for (const name of declarationNames(stmt)) addDecl(name, index);
      } else if (
        stmt.type === "TSTypeAliasDeclaration" ||
        stmt.type === "TSInterfaceDeclaration" ||
        stmt.type === "TSEnumDeclaration"
      ) {
        for (const name of declarationNames(stmt)) addDecl(name, index);
      } else if (stmt.type === "VariableDeclaration") {
        for (const name of declarationNames(stmt)) addDecl(name, index);
      } else if (stmt.type === "ExportNamedDeclaration" && stmt.declaration) {
        for (const name of declarationNames(stmt.declaration)) addDecl(name, index);
      } else if (stmt.type === "ExportDefaultDeclaration") {
        addDecl("default", index);
        const inner = stmt.declaration;
        if (
          (inner.type === "FunctionDeclaration" || inner.type === "ClassDeclaration") &&
          inner.id
        ) {
          addDecl(inner.id.name, index);
        }
      } else if (stmt.type === "ExportNamedDeclaration" && !stmt.source) {
        for (const spec of stmt.specifiers) addDecl(spec.local.name, index);
      }
    });

    const edges = [];
    statements.forEach((stmt, index) => {
      walk(stmt, null, false, (node, parent, inBinding) => {
        const isIdent = node.type === "Identifier" || node.type === "JSXIdentifier";
        if (!isIdent || inBinding || isNonReference(node, parent)) return;
        if (!declStmts.has(node.name)) return;
        edges.push({ from: index, name: node.name });
      });
    });

    const live = new Set();
    for (const [name, indexes] of declStmts) {
      if (external.has(`${file}#${name}`)) {
        for (const index of indexes) live.add(index);
      }
    }
    statements.forEach((stmt, index) => {
      if (ROOT_STMT.has(stmt.type)) live.add(index);
    });

    let grew = true;
    while (grew) {
      grew = false;
      for (const edge of edges) {
        if (!live.has(edge.from)) continue;
        for (const index of declStmts.get(edge.name) ?? []) {
          if (!live.has(index)) {
            live.add(index);
            grew = true;
          }
        }
      }
    }

    const reported = new Set();
    for (const [name, indexes] of declStmts) {
      if (name === "default") continue;
      if (!external.has(`${file}#${name}`) && indexes.every((index) => !live.has(index))) {
        const exported =
          external.has(`${file}#${name}`) ||
          statements.some((stmt) => {
            if (stmt.type === "ExportNamedDeclaration" && stmt.declaration) {
              return declarationNames(stmt.declaration).includes(name);
            }
            if (stmt.type === "ExportNamedDeclaration" && !stmt.source) {
              return stmt.specifiers.some(
                (spec) => spec.exported.name === name || spec.local.name === name,
              );
            }
            if (stmt.type === "ExportDefaultDeclaration") {
              const inner = stmt.declaration;
              return (
                (inner.type === "FunctionDeclaration" || inner.type === "ClassDeclaration") &&
                inner.id?.name === name
              );
            }
            if (
              stmt.type === "FunctionDeclaration" ||
              stmt.type === "ClassDeclaration" ||
              stmt.type === "VariableDeclaration" ||
              stmt.type === "TSTypeAliasDeclaration"
            ) {
              return false;
            }
            return false;
          });
        if (!exported) continue;
        const start = statements[indexes[0]].start ?? 0;
        const key = `${file}:${name}`;
        if (reported.has(key)) continue;
        reported.add(key);
        unused.push({
          file,
          name,
          line: lineNumberAt(code, start),
        });
      }
    }

    for (const rex of reexports) {
      if (rex.file !== file) continue;
      if (external.has(`${file}#${rex.exported}`)) continue;
      const key = `${file}:${rex.exported}`;
      if (reported.has(key)) continue;
      reported.add(key);
      unused.push({
        file,
        name: rex.exported,
        line: lineNumberAt(code, rex.start),
      });
    }
  }

  unused.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.name.localeCompare(b.name),
  );
  return unused;
}

function selfTest() {
  const sources = new Map([
    [
      "src/types/branded.ts",
      "export function latitude(value: number) { return value; }\nexport type Latitude = number;\n",
    ],
    [
      "src/types/index.ts",
      'export { latitude } from "./branded";\nexport type { Latitude } from "./branded";\nexport type Datum = "WGS84" | "Tokyo";\n',
    ],
    [
      "src/stores/useStore.ts",
      'import type { Datum } from "../types";\nexport const datum: Datum = "WGS84";\n',
    ],
    ["src/index.tsx", 'import { datum } from "./stores/useStore";\nvoid datum;\n'],
    [
      "src/domain/__tests__/branded.test.ts",
      'import { latitude } from "../branded";\nvoid latitude;\n',
    ],
  ]);
  const unused = findUnusedExports(sources);
  const names = unused.map((item) => `${item.file} ${item.name}`);
  const missed = [
    "src/types/branded.ts latitude",
    "src/types/branded.ts Latitude",
    "src/types/index.ts latitude",
    "src/types/index.ts Latitude",
  ].filter((item) => !names.includes(item));
  if (missed.length > 0) {
    console.error(
      `Unused-export self-test did not report the reconstructed branded-type weed: ${missed.join(", ")}`,
    );
    console.error(`Reported: ${names.join(", ") || "(nothing)"}`);
    process.exit(1);
  }
  const falsePositive = names.filter((item) => item.includes("Datum") || item.endsWith(" datum"));
  if (falsePositive.length > 0) {
    console.error(`Unused-export self-test flagged a used export: ${falsePositive.join(", ")}`);
    process.exit(1);
  }
}

function loadRepoSources() {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"));
  const sources = new Map();
  for (const file of files) {
    const full = resolve(root, file);
    if (!existsSync(full)) continue;
    sources.set(file, readFileSync(full, "utf8"));
  }
  return sources;
}

selfTest();

const unused = findUnusedExports(loadRepoSources());
if (unused.length > 0) {
  console.error(
    "Unused export check failed. These exports are not referenced by production code. Delete them, or call them from production code. Imports from tests do not count:",
  );
  for (const item of unused) {
    console.error(`  - ${item.file}:${item.line} ${item.name}`);
  }
  process.exit(1);
}

console.log("Unused export check passed.");

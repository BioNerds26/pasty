// tests/featureDeclarations.test.mjs
// node --test tests/featureDeclarations.test.mjs
//
// The rule that makes the switch a rule rather than a habit: a feature exists because a file in
// src/features/defs/ declares it, that file is picked up without anyone editing a list, and a
// feature that asks for a switch it never declared is caught here instead of in production.
//
// This is the build-time half of the fail-closed rule. The runtime half is in
// tests/featureFlags.test.mjs: an undeclared feature is off even if the table says everyone.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = path.join(ROOT, "src");
const DEFS = path.join(SRC, "features", "defs");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const defFiles = fs.readdirSync(DEFS).filter((name) => !name.startsWith("."));

test("every declaration file is valid, and nothing is in the folder that is not one", async () => {
  assert.ok(defFiles.length > 0, "the folder holds the features this build has");
  for (const name of defFiles) {
    assert.match(name, /\.js$/, `${name}: a declaration is a .js file`);
    const module = await import(new URL(`../src/features/defs/${name}`, import.meta.url));
    const declarations = Object.values(module).filter((v) => v && (v.__feature || v.__invalid));
    assert.ok(declarations.length > 0, `${name}: exports nothing that defineFeature() built`);
    for (const declaration of declarations) {
      assert.equal(declaration.__invalid, undefined, `${name}: ${declaration.__invalid}`);
      assert.equal(declaration.__feature, true, `${name}: is a declaration`);
      assert.match(declaration.key, /^[a-z][a-z0-9_]*$/, `${name}: the key is a flag key`);
      assert.ok(declaration.name.trim(), `${name}: has the name the teacher reads`);
      assert.ok(declaration.description.trim(), `${name}: says what the feature is`);
      assert.equal(declaration.state, "admins", `${name}: a feature starts on for you only`);
    }
  }
});

test("no two declarations share a key", async () => {
  const seen = new Map();
  for (const name of defFiles) {
    const module = await import(new URL(`../src/features/defs/${name}`, import.meta.url));
    for (const value of Object.values(module)) {
      if (!value?.__feature) continue;
      assert.equal(seen.get(value.key), undefined, `${value.key} is declared twice (${seen.get(value.key)} and ${name})`);
      seen.set(value.key, name);
    }
  }
});

test("a screen asking for a switch names a feature that is declared", async () => {
  const declared = new Set();
  for (const name of defFiles) {
    const module = await import(new URL(`../src/features/defs/${name}`, import.meta.url));
    for (const value of Object.values(module)) if (value?.__feature) declared.add(value.key);
  }

  const offenders = [];
  for (const file of walk(SRC)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/useFeature\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) {
      if (!declared.has(match[1])) offenders.push(`${path.relative(ROOT, file)}: useFeature("${match[1]}")`);
    }
  }
  assert.deepEqual(offenders, [], "these ask for a switch no declaration provides, so they would be off");
});

test("there is no second list of features to keep in step", () => {
  const offenders = [];
  for (const file of walk(SRC)) {
    const source = fs.readFileSync(file, "utf8");
    if (source.includes("FEATURE_DEFAULTS")) offenders.push(path.relative(ROOT, file));
  }
  assert.deepEqual(offenders, [], "features are declared in src/features/defs/, not in a list someone has to update");
});

test("the loader picks up every file in the folder without being edited", () => {
  const index = fs.readFileSync(path.join(SRC, "features", "index.js"), "utf8");
  assert.match(index, /import\.meta\.glob\(\s*["']\.\/defs\/\*\.js["']/, "the glob is what makes a new file a new switch");
  assert.doesNotMatch(index, /from\s+["']\.\/defs\//, "no hand-written import list to forget");
});

// tests/wrongSharedStem.test.mjs
// node --test tests/wrongSharedStem.test.mjs
//
// The guard lives in Python, beside check_row in scripts/check_visual_refs.py, because the row
// writer that calls it is Python. This runs that file's own tests so `npm test` covers the guard
// as well as the app: whatever imports next is refused at the door whether or not anyone knows
// where the importer lives.

import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("wrong_shared_stem refuses a row whose stem belongs to another question", (t) => {
  if (spawnSync("python3", ["-V"], { encoding: "utf8" }).error) {
    t.skip("python3 is not on this machine, so the row-writer guard cannot be run here");
    return;
  }
  const run = spawnSync("python3", [path.join(root, "scripts/test_check_visual_refs.py")], {
    encoding: "utf8",
    cwd: root,
  });
  assert.equal(run.status, 0, `${run.stdout || ""}${run.stderr || ""}`);
});

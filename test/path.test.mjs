import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
test("revision lookup is independent of PATH (Sonar S4036)", (t) => {
  const id = `path-${process.pid}`;
  t.after(() => rmSync(`runs/${id}`, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, ["src/cli.mjs", "demo", id], {
    env: { ...process.env, PATH: "" },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});

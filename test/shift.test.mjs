import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { jobs } from "../src/policies.mjs";

test("SIGKILL after scout: next process resumes without calling scout twice", (t) => {
  const id = `test-${process.pid}`;
  const folder = `runs/${id}`;
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const run = (...args) =>
    spawnSync(process.execPath, ["src/cli.mjs", "demo", id, ...args], {
      encoding: "utf8",
      timeout: 30000,
    });
  const killed = run("--crash");
  assert.equal(killed.signal, "SIGKILL", killed.stderr);
  assert.doesNotMatch(killed.stderr, /JOURNAL_ABSENT/);
  const restarted = run();
  assert.doesNotMatch(restarted.stderr, /JOURNAL_ABSENT/);
  assert.equal(restarted.status, 0, restarted.stderr);
  const read = (name) => readFileSync(`${folder}/${name}`, "utf8");
  const report = JSON.parse(read("report.json"));
  assert.equal(report.results.length, jobs.length);
  assert.equal(
    report.results.find((row) => row.key === "circuit-breaker").status,
    "caught",
  );
  assert.ok(report.results.some((x) => x.status === "verified"));
  assert.equal(read("events.jsonl").split('"event":"scout"').length, 2);
  assert.match(read("events.jsonl"), /resume/);
  assert.match(read("morning.html"), /Witness Shift/);
  assert.match(read("events.jsonl"), /"decision":"hold"/);
  assert.equal(run().status, 0);
  assert.equal(JSON.parse(read("report.json")).results.length, jobs.length);
});

import test from "node:test";
import assert from "node:assert/strict";
import { bundle } from "../src/review.mjs";
import { jobs } from "../src/policies.mjs";
const revision = "a".repeat(40);
const row = {
  key: jobs[0].id,
  status: "verified",
  example: { inputs: [90, 10, 2], expected: true },
};
const report = { mode: "live", revision, results: [row] };
const gate = { gate: "OK", analysisRevision: revision };
test("only a passing gate on this exact revision releases test data", () => {
  for (const status of ["ERROR", "STALE", "NONE"])
    assert.equal(bundle(report, { ...gate, gate: status }), null);
  assert.equal(bundle(report, { ...gate, analysisRevision: "other" }), null);
  assert.equal(bundle({ ...report, mode: "demo" }, gate), null);
  assert.equal(
    bundle(
      {
        ...report,
        results: [{ ...row, example: { ...row.example, expected: false } }],
      },
      gate,
    ),
    null,
  );
  const patch = bundle(report, gate);
  assert.match(patch, /new file mode 100644/);
  assert.match(patch, /cpu-saturation/);
  assert.ok(!patch.includes("src/"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { scout, witness, sonar } from "../src/agents.mjs";
import { jobs } from "../src/policies.mjs";
test("scout rejects unknown IDs and restores omitted jobs", async () => {
  const order = await scout(jobs, { gate: "NONE" }, async () => ({
    ids: ["bogus", jobs[2].id, jobs[2].id],
  }));
  assert.equal(order[0], jobs[2].id);
  assert.deepEqual(new Set(order), new Set(jobs.map((j) => j.id)));
  assert.equal(order.length, jobs.length);
});
test("witness never receives the answer key", async () => {
  const sample = { inputs: [90, 20, 3], expected: true };
  assert.deepEqual(
    await witness(jobs[0], async (prompt) => {
      assert.ok(!prompt.includes(JSON.stringify(jobs[0].boundary)));
      return sample;
    }),
    sample,
  );
});
test("Sonar fails closed on network error", async () => {
  assert.notEqual(
    (
      await sonar("abc", async () => {
        throw Error("offline");
      })
    ).gate,
    "OK",
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { jobs, evaluate, verify } from "../src/policies.mjs";

test("jobs contains at least 18 distinct policy mutations", () => {
  assert.ok(Array.isArray(jobs));
  assert.ok(jobs.length >= 18);

  const ids = new Set();
  const mutations = new Set();

  for (const job of jobs) {
    for (const key of ["id", "policy", "mutation", "contract"]) {
      assert.equal(typeof job[key], "string", key);
      assert.ok(job[key].trim().length > 0, key);
    }

    assert.ok(!ids.has(job.id), `Duplicate id: ${job.id}`);
    ids.add(job.id);

    const signature = JSON.stringify([job.policy, job.mutation]);
    assert.ok(!mutations.has(signature), `Duplicate mutation: ${job.id}`);
    mutations.add(signature);

    assert.ok(Array.isArray(job.baseline), job.id);
    assert.ok(job.baseline.length > 0, job.id);
    assert.ok(Array.isArray(job.boundary), job.id);
    assert.ok(job.boundary.length > 0, job.id);
    assert.ok(job.boundary.every(Number.isFinite), job.id);
  }
});

test("all baseline examples pass the original policies", () => {
  for (const job of jobs) {
    for (const example of job.baseline) {
      assert.deepEqual(Object.keys(example).sort(), ["expected", "inputs"]);
      assert.ok(Array.isArray(example.inputs), job.id);
      assert.equal(example.inputs.length, job.boundary.length, job.id);
      assert.ok(example.inputs.every(Number.isFinite), job.id);
      assert.equal(typeof example.expected, "boolean", job.id);
      assert.equal(evaluate(job, example.inputs), example.expected, job.id);
      assert.equal(
        evaluate(job, example.inputs, false),
        example.expected,
        job.id,
      );
      assert.equal(
        typeof evaluate(job, example.inputs, true),
        "boolean",
        job.id,
      );
    }
  }
});

test("baselines catch some mutants and leave at least 12 survivors", () => {
  let caught = 0;
  let survivors = 0;

  for (const job of jobs) {
    const killed = job.baseline.some(
      ({ inputs, expected }) => evaluate(job, inputs, true) !== expected,
    );

    if (killed) {
      caught++;
    } else {
      survivors++;
    }
  }

  assert.ok(caught > 0, "Expected at least one baseline-caught mutant");
  assert.ok(
    survivors >= 12,
    `Expected at least 12 survivors, got ${survivors}`,
  );
  assert.equal(caught + survivors, jobs.length);
});

test("every boundary distinguishes the original from its mutant", () => {
  for (const job of jobs) {
    const inputs = [...job.boundary];
    const original = evaluate(job, inputs);
    const mutant = evaluate(job, inputs, true);

    assert.equal(typeof original, "boolean", job.id);
    assert.equal(typeof mutant, "boolean", job.id);
    assert.notEqual(original, mutant, job.id);
    assert.equal(verify(job, { inputs, expected: original }), true, job.id);
    assert.equal(verify(job, { inputs, expected: mutant }), false, job.id);
  }
});

test("verify accepts baseline examples only when they kill the mutant", () => {
  for (const job of jobs) {
    for (const { inputs, expected } of job.baseline) {
      const killsMutant = evaluate(job, inputs, true) !== expected;

      assert.equal(verify(job, { inputs, expected }), killsMutant, job.id);
      assert.equal(verify(job, { inputs, expected: !expected }), false, job.id);
    }
  }
});

test("verify rejects malformed examples without throwing", () => {
  for (const job of jobs) {
    const inputs = [...job.boundary];
    const expected = evaluate(job, inputs);

    const invalid = [
      undefined,
      null,
      false,
      0,
      "",
      [],
      {},
      inputs,
      { inputs },
      { expected },
      { inputs, expected, extra: true },
      { inputs, expected, extra: undefined },
      { inputs: null, expected },
      { inputs: undefined, expected },
      { inputs: "0", expected },
      { inputs: {}, expected },
      { inputs: [], expected },
      { inputs: inputs.slice(1), expected },
      { inputs: [...inputs, 0], expected },
      { inputs, expected: null },
      { inputs, expected: undefined },
      { inputs, expected: Number(expected) },
      { inputs, expected: String(expected) },
      { inputs, expected: [] },
      { inputs, expected: {} },
      Object.create({ inputs, expected }),
    ];

    for (let i = 0; i < inputs.length; i++) {
      for (const value of [
        NaN,
        Infinity,
        -Infinity,
        null,
        undefined,
        true,
        false,
        String(inputs[i]),
        {},
        [],
      ]) {
        const malformed = [...inputs];
        malformed[i] = value;
        invalid.push({ inputs: malformed, expected });
      }

      const sparse = [...inputs];
      delete sparse[i];
      invalid.push({ inputs: sparse, expected });
    }

    for (const [index, example] of invalid.entries()) {
      assert.equal(
        verify(job, example),
        false,
        `${job.id}: malformed example ${index}`,
      );
    }
  }
});

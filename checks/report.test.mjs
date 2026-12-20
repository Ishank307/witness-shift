import test from "node:test";
import assert from "node:assert/strict";
import { render } from "../src/report.mjs";
const base = {
  id: "am",
  mode: "demo",
  revision: "abc123",
  gate: "NONE",
  results: [],
};
test("empty shift is not a success", () => {
  assert.match(render(base), /No results yet/);
});
test("renders evidence without trusting agent strings", () => {
  const html = render({
    ...base,
    results: [
      {
        policy: "retry",
        mutation: ">= to >",
        status: "verified",
        reason: "<script>alert(1)</script>",
        example: { attempt: 2 },
      },
    ],
  });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /attempt/);
  assert.match(html, /1 new test to inspect/);
  assert.match(html, /NONE/);
});

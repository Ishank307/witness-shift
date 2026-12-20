import test from "node:test";
import assert from "node:assert/strict";
import { sonar } from "../src/agents.mjs";

function fakeSonar(revision) {
  const analysisId = "analysis-123";
  const gateRequests = [];

  async function request(url) {
    const { pathname, searchParams } = new URL(url);
    let body;

    switch (pathname) {
      case "/api/project_analyses/search":
        body = { analyses: [{ key: analysisId, revision }] };
        break;
      case "/api/qualitygates/project_status":
        gateRequests.push(searchParams.get("analysisId"));
        body = { projectStatus: { status: "OK" } };
        break;
      case "/api/measures/component":
        body = {
          component: {
            measures: [{ metric: "coverage", value: "87.5" }],
          },
        };
        break;
      default:
        throw new Error(`Unexpected request: ${url}`);
    }

    return { ok: true, json: async () => body };
  }

  return { request, gateRequests, analysisId };
}

test("Sonar marks a passing gate for another commit as STALE", async () => {
  const { request, gateRequests, analysisId } = fakeSonar("old-commit");

  const result = await sonar("current-commit", request);

  assert.deepEqual(gateRequests, [analysisId]);
  assert.deepEqual(result, {
    gate: "STALE",
    coverage: 87.5,
    analysisRevision: "old-commit",
  });
});

test("Sonar accepts the gate queried by matching analysis ID", async () => {
  const { request, gateRequests, analysisId } = fakeSonar("current-commit");

  const result = await sonar("current-commit", request);

  assert.deepEqual(gateRequests, [analysisId]);
  assert.deepEqual(result, {
    gate: "OK",
    coverage: 87.5,
    analysisRevision: "current-commit",
  });
});
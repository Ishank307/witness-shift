import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

async function tirion(prompt) {
  const { stdout } = await exec("tirion", [
    "--deny-tool",
    "*",
    "--no-memory-auto-save",
    "--timeout",
    "100",
    "--prompt",
    prompt,
  ]);
  return JSON.parse(stdout);
}

export async function scout(jobs, signals, ask = tirion) {
  const candidates = jobs.map(
    ({ id, policy, contract, mutation, baseline }) => ({
      id,
      policy,
      contract,
      mutation,
      baseline,
    }),
  );
  const result = await ask(
    "Rank these policy mutations by descending risk of escaping baseline tests " +
      "and operational impact. Consider the quality signals and equality boundaries. " +
      'Return only JSON {"ids":["..."]}, listing each job ID exactly once.\n' +
      JSON.stringify({ signals, jobs: candidates }),
  );

  const remaining = new Set(jobs.map((job) => job.id));
  const ranked = Array.isArray(result?.ids) ? result.ids : [];
  return [...ranked.filter((id) => remaining.delete(id)), ...remaining];
}

export async function witness(job, ask = tirion) {
  const { policy, contract, mutation } = job;
  const { inputs, expected } = await ask(
    "Generate one test that distinguishes the original contract from its mutation. " +
      "Choose finite numeric inputs in argument order that make their results differ. " +
      "Set expected to the original contract result, not the mutated result. " +
      "Return only JSON with an inputs array and a boolean expected field.\n" +
      JSON.stringify({ policy, contract, mutation }),
  );
  return { inputs, expected };
}

export async function sonar(revision, request = fetch) {
  const project = "Ishank307_witness-shift";
  const branch = "main";
  let analysisRevision = null;

  async function get(endpoint, params) {
    const url = `https://sonarcloud.io/api/${endpoint}?${new URLSearchParams(params)}`;
    const response = await request(url, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`SonarCloud HTTP ${response.status}`);
    return response.json();
  }

  try {
    const { analyses } = await get("project_analyses/search", {
      project,
      branch,
      ps: 1,
    });
    const analysis = analyses?.[0];
    analysisRevision = analysis?.revision ?? null;
    if (!analysis?.key || !analysisRevision) {
      return { gate: "NONE", coverage: null, analysisRevision };
    }

    const [{ projectStatus }, { component }] = await Promise.all([
      get("qualitygates/project_status", { analysisId: analysis.key }),
      get("measures/component", {
        component: project,
        branch,
        metricKeys: "coverage",
      }),
    ]);

    const value = component?.measures?.find(
      (m) => m.metric === "coverage",
    )?.value;
    const coverage =
      value != null && Number.isFinite(Number(value)) ? Number(value) : null;
    const gate =
      analysisRevision !== revision
        ? "STALE"
        : (projectStatus?.status ?? "NONE");

    return { gate, coverage, analysisRevision };
  } catch {
    const gate =
      analysisRevision && analysisRevision !== revision ? "STALE" : "NONE";
    return { gate, coverage: null, analysisRevision };
  }
}

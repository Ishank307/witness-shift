import { jobs, verify } from "./policies.mjs";

export function bundle(report, signals) {
  try {
    const { mode, revision, results } = report;
    if (
      (mode !== "live" && mode !== "shift") ||
      typeof revision !== "string" ||
      !/^[0-9a-f]{40}$/.test(revision) ||
      signals?.gate !== "OK" ||
      signals.analysisRevision !== revision ||
      !Array.isArray(results)
    ) {
      return null;
    }

    const cases = [];
    for (const row of results) {
      if (row.status !== "verified") continue;

      const { key, example } = row;
      const job = jobs.find((job) => job.id === key);
      if (!job || !verify(job, example)) return null;

      cases.push({
        key,
        example: {
          inputs: [...example.inputs],
          expected: example.expected,
        },
      });
    }

    if (cases.length === 0) return null;

    const path = `test/cases/${revision}.json`;
    const lines = JSON.stringify(cases, null, 2).split("\n");

    return [
      `diff --git a/${path} b/${path}`,
      "new file mode 100644",
      "--- /dev/null",
      `+++ b/${path}`,
      `@@ -0,0 +1,${lines.length} @@`,
      ...lines.map((line) => `+${line}`),
      "",
    ].join("\n");
  } catch {
    return null;
  }
}

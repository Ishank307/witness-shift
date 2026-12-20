import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { jobs, evaluate, verify } from "./policies.mjs";
import { scout, witness, sonar } from "./agents.mjs";
import { workflow } from "./omega.mjs";
import { bundle } from "./review.mjs";
import { render } from "./report.mjs";

const [mode, id = `shift-${Date.now()}`, flag] = process.argv.slice(2);
if (
  !["demo", "shift", "live", "replay"].includes(mode) ||
  !/^[a-zA-Z0-9_-]{1,64}$/.test(id)
) {
  throw Error(
    "Usage: node src/cli.mjs demo|live|shift|replay RUN_ID [--crash]",
  );
}
const folder = `runs/${id}`;
mkdirSync(folder, { recursive: true });
const now = () => new Date().toISOString();
const read = (file) => JSON.parse(readFileSync(`${folder}/${file}`, "utf8"));
function save(file, value) {
  const dest = `${folder}/${file}`;
  writeFileSync(
    dest + ".tmp",
    typeof value === "string" ? value : JSON.stringify(value, null, 2),
    { flush: true },
  );
  renameSync(dest + ".tmp", dest);
}
function log(event, data = {}) {
  const line = JSON.stringify({ at: now(), event, ...data });
  appendFileSync(`${folder}/events.jsonl`, line + "\n", { flush: true });
  console.log(line);
}
function replay() {
  const cases = read("cases.json");
  if (!cases.length) throw Error("No cases");
  for (const { key, example } of cases) {
    const job = jobs.find((j) => j.id === key);
    if (!job || !verify(job, example))
      throw Error(`Regression proof failed: ${key}`);
    console.log(
      key,
      "original:",
      example.expected,
      "mutant:",
      !example.expected,
    );
  }
}
if (mode === "replay") {
  replay();
  process.exit(0);
}
const revision = execFileSync("/usr/bin/git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
function applyReviewedCases() {
  const dir = "test/cases";
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    for (const { key, example } of JSON.parse(
      readFileSync(`${dir}/${file}`, "utf8"),
    )) {
      const job = jobs.find((item) => item.id === key);
      if (!job || !verify(job, example))
        throw Error(`Invalid reviewed case: ${key}`);
      job.baseline.push(example);
    }
  }
}
applyReviewedCases();
const restart = existsSync(`${folder}/state.json`);
const state = restart
  ? read("state.json")
  : { id, mode, revision, startedAt: now(), results: [], gate: "OFFLINE" };
if (state.mode !== mode || state.revision !== revision)
  throw Error("Mode or revision changed; use a new run ID");
const persist = () => save("state.json", state);
function publish() {
  const { startedAt, results, gate } = state;
  const report = {
    id,
    mode,
    revision,
    startedAt,
    updatedAt: now(),
    results,
    gate,
  };
  save("report.json", report);
  save("morning.html", render(report));
  save(
    "cases.json",
    results
      .filter((r) => r.status === "verified")
      .map(({ key, example }) => ({ key, example })),
  );
}
async function signals() {
  if (mode === "demo") return { gate: "OFFLINE" };
  const data = await sonar(revision);
  state.gate = data.gate;
  log("sonar", data);
  return data;
}
async function rank() {
  if (!state.order) {
    const data = await signals();
    state.order =
      mode === "demo" ? jobs.map((j) => j.id) : await scout(jobs, data);
    persist();
    log("scout", { order: state.order });
  }
  return { count: state.order.length };
}
function challenge(job) {
  if (job.baseline.some((x) => evaluate(job, x.inputs) !== x.expected))
    throw Error("Original baseline failed");
  const caught = job.baseline.find((x) => verify(job, x));
  return caught
    ? {
        status: "caught",
        example: caught,
        reason: "The existing suite already distinguishes this change.",
      }
    : null;
}
async function propose(job) {
  const existing = challenge(job);
  if (existing) return existing;
  try {
    const example =
      mode === "demo"
        ? { inputs: job.boundary, expected: evaluate(job, job.boundary) }
        : await witness(job);
    if (verify(job, example))
      return {
        status: "verified",
        example,
        reason: `Original returned ${example.expected}. Mutant returned ${!example.expected} on the same inputs.`,
      };
    return {
      status: "review",
      reason: "Candidate did not distinguish both versions. No case exported.",
    };
  } catch {
    return {
      status: "review",
      reason:
        "Tirion failed or returned unreadable JSON. Check sign-in and retry separately.",
    };
  }
}
async function examine(index) {
  const key = state.order[index];
  const job = jobs.find((j) => j.id === key);
  if (!state.results[index]) {
    await signals();
    log("challenge", { key });
    const result = await propose(job);
    const { policy, mutation, contract } = job;
    state.results.push({ key, policy, mutation, contract, ...result });
    persist();
    log("verdict", { key, ...result });
  }
  publish();
  return { key, status: state.results[index].status };
}
function checkpoint(saved) {
  state.saved = saved;
  persist();
  const next = saved.checkpoint.nextNodeIds;
  log("checkpoint", { step: saved.checkpoint.superstep, next });
  if (mode === "demo" && flag === "--crash" && next.includes("witness"))
    process.kill(process.pid, "SIGKILL");
}
async function execute() {
  if (state.done) {
    publish();
    console.log("Already complete");
    return;
  }
  log(restart ? "resume" : "start", {
    id,
    mode,
    revision,
    next: state.saved?.checkpoint.nextNodeIds,
  });
  const total = mode === "live" ? 1 : jobs.length;
  const interval = mode === "shift" ? Math.ceil(22_200_000 / (total - 1)) : 0;
  for (let i = state.index ?? 0; i < total; i++) {
    const wait = Date.parse(state.startedAt) + i * interval - Date.now();
    if (wait > 0) {
      log("scheduled", { index: i, wait });
      await sleep(wait);
    }
    const stages = {};
    if (i === 0) stages.scout = rank;
    stages.witness = () => examine(i);
    stages.review = () => ({
      decision: state.gate === "OK" ? "human-review" : "hold",
      gate: state.gate,
    });
    if (state.saved?.checkpoint.phase !== "succeeded") {
      await workflow({
        id: `mutation-${i}`,
        folder,
        stages,
        saved: state.saved,
        save: checkpoint,
      });
    }
    state.index = i + 1;
    delete state.saved;
    persist();
  }
  const finalSignals = await signals();
  publish();
  const patch = bundle(state, finalSignals);
  if (patch) save("review.patch", patch);
  log("release", {
    gate: state.gate,
    decision: patch ? "human-review" : "hold",
  });
  state.done = true;
  persist();
  log("complete", {
    count: state.results.length,
    report: `${folder}/morning.html`,
  });
}
await execute();

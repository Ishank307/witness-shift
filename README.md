# ◒ Witness Shift

[![Regression proof](https://github.com/Ishank307/witness-shift/actions/workflows/proof.yml/badge.svg)](https://github.com/Ishank307/witness-shift/actions/workflows/proof.yml) [![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=Ishank307_witness-shift&metric=alert_status)](https://sonarcloud.io/summary/overall?id=Ishank307_witness-shift&branch=main)

**Would your tests notice if a circuit breaker opened one request too late?**

Witness Shift tests the tests behind SRE decisions. Overnight, it changes one comparison at a time in memory, asks Tirion to write a test for each change that slipped past the baseline, and runs that test against both versions. In the morning you get evidence and, only on a matching green SonarQube analysis, a test-only patch.

[Six-hour run log](runs/submission/events.jsonl) · [Morning report](runs/submission/morning.html) · [Review patch](runs/submission/review.patch) · [Demo video (1:13)](docs/Witness-Shift-demo.mp4) · [Build notes](docs/build.md) · [SonarQube](https://sonarcloud.io/summary/overall?id=Ishank307_witness-shift&branch=main)

**Overnight result:** One unattended run, 6 hours 10 minutes, 24 distinct mutations. The baseline caught 5; Tirion produced 19 additional tests that passed against the original policy and failed against its mutant. SonarQube passed on the exact tested commit. The patch is for human review; nothing was merged.

```sh
npm run replay -- submission   # Replay all 19 cases from the published run
```

## One case, end to end

Scout ranked the circuit breaker first. The rule was “at least 50% failures, at least 20 calls and at least 3 consecutive failures.” The suite missed a change from `>= 50` to `> 50`. Witness proposed this test through Tirion:

| Failure rate | Calls | Consecutive failures | Expected | Original | Mutant |
|---:|---:|---:|---|---|---|
| 50% | 20 | 3 | open | open | closed |

The [verified case](test/cases/e3cf595d2d18cb361beb434c02374cd6248dea47.json) is now part of the baseline. On the next run the same mutant is caught **without another generation call**. This is a blind spot in the tests, not evidence of an outage.

![Offline report showing 19 new cases and five mutations already caught](docs/handoff.png)

## Try it without a model

Use Linux, `/usr/bin/git`, Node.js 22.18+ and npm. Run from the repository root.

```sh
git clone https://github.com/Ishank307/witness-shift.git
cd witness-shift
npm ci --ignore-scripts
npm test
npm run demo -- morning
npm run replay -- morning
```

Open `runs/morning/morning.html`. The **offline** demo uses known boundary inputs, not AI. It runs the real Omega workflow, verifier and renderer. Its gate is `OFFLINE` and it cannot release a patch.

### Kill the process, keep the work

Use a fresh run ID. The first command intentionally kills its own Node process with SIGKILL after the Scout checkpoint. Run the second in the same checkout.

```sh
node src/cli.mjs demo unplug --crash
node src/cli.mjs demo unplug
node src/cli.mjs replay unplug
```

Check `runs/unplug/events.jsonl`: one `scout`, a `resume` pointing to `witness`, then 24 verdicts. [CI performs this test](test/shift.test.mjs) in separate processes. Omega journals tool results and the CLI atomically replaces the checkpoint. An interrupted, uncommitted model call may run again; a saved verdict is reused. Use **one process per run ID** and keep its checkout unchanged.

## Run the AI crew

Install the [Tirion CLI](https://github.com/tirioncode/tirion) on your trusted PATH. Sign in interactively with `tirion auth login --setup`. Choose a model you are authorized to use. No provider key belongs in this repository. SonarQube Cloud is read through its public API; this project targets `Ishank307_witness-shift` on `main`.

```sh
npm run live -- smoke       # one ranked job, real Tirion + Sonar
npm run shift -- night-01   # 24 jobs across 6 hours 10 minutes
npm run replay -- night-01  # recheck every exported witness locally
```

Rerun the same command and ID to resume. For unattended Linux use, `flock -n .git/witness.lock node src/cli.mjs shift night-01` prevents overlapping launches through that lock. Use a trusted, clean checkout; keep the machine awake. Calls consume your model allowance. The shift schedules distinct jobs across the window, not six hours of continuous inference. It checks Sonar at each job and again at release. A different main revision means `STALE`; unavailable coverage stays unknown.

```mermaid
flowchart LR
  S[Sonar analysis] --> A[Scout · rank risk]
  A --> B[Mutate one boundary]
  B -->|survived| C[Witness · Tirion JSON]
  B -->|caught| R[Morning ledger]
  C --> D{Pass original and fail mutant?}
  D -->|no| R
  D -->|yes| E{Matching green gate?}
  E -->|yes| P[Test patch for review]
  E -->|no| R
```

**What runs where.** [Omega](src/omega.mjs) coordinates checkpointed tool steps. [Scout and Witness](src/agents.mjs) are distinct Tirion prompts invoked by those steps, not native Omega model providers. The model gets no tools. No generated source is evaluated. [Verifier](src/policies.mjs) accepts only finite numeric vectors and boolean expectations. The [release check](src/review.mjs) replays the evidence before emitting JSON test data. Nothing pushes, opens a PR or merges automatically.

### Morning review

| File in `runs/<id>/` | Purpose |
|---|---|
| `morning.html` | Offline dashboard; expand a row to inspect evidence |
| `events.jsonl` | UTC timestamps, checkpoints, decisions and gate observations |
| `state.json` and tool journals | Private recovery state; keep local |
| `report.json` / `cases.json` | Structured handoff / replayable tests |
| `review.patch` | Only for a matching green live analysis with verified cases |

Review the patch before applying it on a separate branch. `git apply --check runs/night-01/review.patch` checks applicability; `git apply runs/night-01/review.patch` adds the data. Run `npm test` and require fresh CI and Sonar on the changed revision. The original gate does **not** certify uncommitted changes.

### Scope

This is a focused comparison-mutation engine for [24 executable policy definitions](src/policies.mjs), not an arbitrary repository scanner. Add a trusted `policy(...)` entry with ordered numeric rules, independent passing and failing baselines, and units. The first comparison is the mutation site. The engine does not infer business intent or validate real-world input ranges. Review proposed examples before adopting them.

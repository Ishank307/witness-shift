# Building Witness Shift · Night Shift

The work started on December 20, 2026 UTC. Tirion 0.5.0.983 planned the pipeline and generated policy tests, the evaluator, the Omega wrapper, Scout and Witness, the Sonar adapter, release patch builder and additional tests. Hermes orchestrated those sessions, integrated the CLI and dashboard, tested, corrected and committed the results. Tirion output was captured with `--output-last-message` and reviewed before installation because direct edits failed an account-directory permission check. No raw auth files or private model transcripts are published.

## What broke, and what changed

- Tirion: a workspace mutation lease rejected group-writable account directories. Headless code output kept the build inside the checkout without loosening protection. A clearer diagnostic distinguishing workspace HOME from the OS account data root would help.
- Sonar: [S4036 fix](https://github.com/Ishank307/witness-shift/commit/c0a5fe8) uses an absolute Git binary after a failing empty-PATH test. [S6505 fix](https://github.com/Ishank307/witness-shift/commit/20b7b34) runs Node directly instead of npm lifecycle commands in CI.
- Omega: [cookbook 39](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) informed the checkpoint design. The installed runner reports `succeeded`, not `completed`. Its warning about missing tool journals led to a per-mutation file journal, now checked during recovery tests. A single documented recipe combining checkpoint, tool journal and real subprocess termination would help.
- The first live smoke run saw a stale analysis. The next [green smoke run](../runs/proof/events.jsonl) matched the commit, generated an applicable patch and produced a regression test we adopted. It is a **short run**, not six-hour proof.

## Recording checklist (under three minutes)

1. Show the circuit breaker threshold, surviving change and Tirion building a regression test.
2. Run `npm run live -- camera` with a fresh ID and show Scout, Witness and the exact Sonar revision.
3. Run the two unplug commands from the README. Show the saved next step, SIGKILL, resume and single Scout entry.
4. Open the completed overnight ledger. Show first/last timestamps, any failures, the patch decision and the green main gate. End with the human review step.

Submit the public repo, Sonar link, completed shift log, video and personal sponsor feedback. Never include credentials in a recording.

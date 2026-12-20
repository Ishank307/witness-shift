# Witness Shift

**Would your tests notice if a retry budget allowed one extra attempt?** A coverage report can tell you the line ran. Witness Shift is designed to tell you whether anyone checked the answer.

Night Shift · WeMakeDevs · December 2026 | **Status: dependency bootstrap, not yet runnable**

## The experiment

Suppose a service must stop retrying when `attempts >= limit`. The current tests cover zero attempts and an exhausted budget, but not the exact limit. Changing `>=` to `>` might leave the suite green. That is a surviving *mutant*: a deliberate edit that exposes a blind spot, not a claim that production is broken.

The proposed overnight crew:

1. **Scout** reads SonarQube coverage and ranks missed conditions in trusted modules. It rejects a red baseline and records the source revision.
2. **Challenger** tries one boundary change in a disposable copy. If existing tests catch it, no new test is needed.
3. **Witness** asks Tirion for a focused regression case. A verifier checks that the new case passes on the original and fails on the mutant for the expected assertion. A timeout or syntax error is not a catch.
4. **Reviewer** prepares a test-only patch with the before/after evidence. Unverified SonarQube results stay pending. No automatic merges.

The morning handoff should answer three questions: **What slipped through? Which test proves it? What still needs a human?**

## Reproduce the bootstrap

Use Node.js 22.18+ and npm. From the checkout:

```sh
npm ci --ignore-scripts
npm ls --depth=0
node --input-type=module -e "import { AgentWorkflowRunner } from '@future-agi/omega-core'; console.log(AgentWorkflowRunner.name)"
```

These commands verify dependencies only. Never commit credentials, model sessions or raw private run data.

## Evidence required before release

- [ ] Tirion build session and runnable Omega workflow
- [ ] Kill a worker mid-job and resume without redoing completed work
- [ ] Timestamped unattended shift of at least six hours and a reviewable morning report
- [ ] Public SonarQube Cloud gate on the submitted main revision
- [ ] Three-minute-or-shorter demo and sponsor feedback

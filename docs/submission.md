# Night Shift submission

- **Project name:** Witness Shift
- **One line:** AI agents that find the bugs your tests would miss, then prove the new tests catch them.
- **Description:** Over 6 hours 10 minutes, Omega coordinated 24 deliberate boundary mutations of operational policies. Existing tests caught 5. Tirion produced 19 new cases that passed on the original and failed on the mutant. An exact-revision SonarQube gate allowed a test-only patch for human review. The crash drill kills the actual process and verifies that Scout does not rerun.
- **Evidence:** [Unattended run log](../runs/submission/events.jsonl), [morning report](../runs/submission/morning.html), [demo video](Witness-Shift-demo.mp4), [SonarQube Cloud](https://sonarcloud.io/summary/overall?id=Ishank307_witness-shift&branch=main).
- **Feedback:** Start from the specific observations in [build notes](build.md). Review and submit through the event portal; don't claim direct-edit support worked on this host.

## Optional social drafts

**X**

> Green CI missed a circuit breaker that wouldn’t open at exactly 50%. For #NightShift, I built Witness Shift: 24 mutations overnight, 19 verified new tests, and a real SIGKILL recovery. @SonarSource @FutureAGI_ @WeMakeDevs https://github.com/Ishank307/witness-shift

**LinkedIn**

> My tests were green. One character still changed whether a circuit breaker would open.
>
> I built Witness Shift for Night Shift. Omega coordinated a six-hour run while Tirion proposed tests for changes the existing suite missed. The result: 24 boundary mutations evaluated, 19 new tests verified against both versions, and one test-only patch after SonarQube passed on the exact tested revision. Nothing merged automatically.
>
> The part I’m most proud of: killing the worker with SIGKILL and restarting it without repeating Scout.
>
> https://github.com/Ishank307/witness-shift

Tag **Sonar**, **Future AGI** and **WeMakeDevs** with LinkedIn’s mention picker. If entering the social bonus, publish both drafts after reviewing them and include both post URLs in the submission.

# Rule specs

What must hold, as short rules. Each rule has a stable ID, a status (`holds`, `planned` or `question`) and a pin to
the test that fails when the rule breaks. A narrative doc, a README or a skill cites a rule by its ID instead of
restating it, so a rule is changed in one place.

How to write, change and review them: the `rule-specs` skill, `.claude/skills/rule-specs/SKILL.md`. Check them with
`node .claude/skills/rule-specs/scripts/check-specs.mjs`.

| Spec | Prefix | Covers |
|---|---|---|
| [rebalance.md](rebalance.md) | RB | Re-balancing one calendar: the request, the study time, the room, the rhythm, the order of aims, the time of day, the stored change, the options and the service |
| [desktop-app.md](desktop-app.md) | MAC | The Mac menu-bar app over the shared stopwatch: the contract, the presses, the connection, the lists and the timer |

Specs not written yet, in the order the work is likely to need them:

- the shared stopwatch's own rules, now in the tests of `packages/plan-domain/src/focus/`;
- placement beyond re-balance: the free slot, New course, catch-up and slide;
- time off.

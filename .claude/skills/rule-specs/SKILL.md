---
name: rule-specs
description: Short rule-based specifications for learning-curve in docs/specs/. Each spec is a list of one-sentence rules, and every rule has a stable ID, a status and a pin to the test that holds it. Use this skill to pin down how a feature must behave, when a ruling, feature or fix changes what a spec says, and before changing code a spec covers. Also use it to review specs and skills for contradictions, duplicates and drift.
---

# Rule specs

A rule spec says what must hold, in rules short enough to check one at a time. It is the single place where the current rules live. The other kinds of document link to its rule IDs instead of repeating the rules:

| Kind of document | What it holds | Example |
|---|---|---|
| Rule spec | the current rules | `docs/specs/` |
| Narrative doc | why the rules are what they are, and how the code meets them | `docs/rebalancing.md` |
| Design spec | a decision, recorded on its date and never updated | `docs/superpowers/specs/` |
| Skill leaf | intent, open items and lessons | `.claude/skills/planner-scheduling/` |

The list of specs and their prefixes is `docs/specs/README.md`.

## Shape of a spec

```
# <Area> rules

Reviewed: YYYY-MM-DD at <sha>. Prefix: XX. Why and how: `<narrative doc>`. Intent and open items: `<skill leaf>`.

One paragraph: what it covers, and which spec or doc covers what it leaves out.

## Terms

- **term**: its one definition. Rules use the term exactly, never a synonym.

## <Group>

- **XX-short-slug** (holds) One sentence a test can check.
  Pin: `path/to/a.test.ts` "the test's title, or a line of the file"
  Why: one line, only where someone might undo the rule.
  Yields to: XX-other-rule
- **XX-another** (planned) What is agreed and not built yet.
  Open: where the work is tracked, such as a leaf's Open item or a design
- **XX-third** (question) What only the owner can settle, with today's behaviour.
  Options: (a) what happens today; (b) the other reading
```

A rule has one of three statuses:

- **holds**: built, with at least one pin that fails when the rule breaks.
- **planned**: agreed and not yet built.
- **question**: open until the owner answers. No code may depend on it.

## Writing a rule

- **One rule says one behaviour.**
  - Usually that takes one sentence. Use a short list when the behaviour is itself an order or a set, such as the order of aims.
  - Write it in the present tense, observable from outside, such as "A session lands only on a study day".
  - Write it so a reader can tell, for any case, whether it holds. "Fast", "where possible" and "should try" fail that test. Name the number, the order or the case instead.
- **Use the spec's terms, and only them.**
  - A second word for a thing the spec already names lets two rules drift apart unnoticed.
  - When a rule needs a new concept, add a term.
- **An ID is a prefix and a slug,** such as `RB-no-crunch`.
  - It never changes, and tests, docs and commits cite it.
  - When a rule's meaning changes, write a new rule under a new ID. Then delete the old rule and every reference to it; the checker lists the references.
- **Pin with a test whose title states the rule.**
  - A line of code is a weaker pin. Use it only for what no test can reach yet, such as a colour choice in a view.
  - If a rule has neither, write the test, or mark the rule `planned`.
- **Say which rule wins** wherever two rules can pull against each other. Put `Yields to:` on the rule that gives way, or write the exception into its sentence.
- **Keep a spec to about 40 rules.** Past that, split it by group into files named `<area>-<group>.md` that share the prefix, and list each file in the index.
- **Keep the why to one line.** The narrative doc has the full reasoning, and git has the history.

## Steps

1. **Read the rules the task touches,** and their pins.
2. **Before changing behaviour a rule covers,** decide whether the change is the owner's ruling.
   - If it is, change the rule first, then the code, then the pin.
   - If it is not, the code keeps to the rule. A rule that looks wrong becomes a `question`, not a quiet edit.
3. **Bring the spec up to date after the work.**
   - New behaviour gets new rules with pins.
   - A built `planned` rule becomes `holds`, with its pin.
   - An answered `question` becomes a rule. Its `Why:` line gives the owner's words and the date.
4. **Run `node .claude/skills/rule-specs/scripts/check-specs.mjs`.** The step is done when the script passes and every rule the task touched has the status it now deserves.
5. **Leave it better,** as described below.

## Leave it better

Each time you read a spec or a skill for work, fix at least one defect you saw in it. Do it in the same commit, using the light pass in [review.md](review.md).

Specs and skills get better through these small fixes. Without them they gather contradictions, because writing a line feels safe and deleting one feels risky. When the checker reports drift, or a file passes its size, or after a harvest of past sessions, run the full pass in [review.md](review.md).

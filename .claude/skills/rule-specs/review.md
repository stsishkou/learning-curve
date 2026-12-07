# Reviewing specs and skills

This review covers the rule specs in `docs/specs/` and the skills in `.claude/skills/`. Its aim is fewer contradictions, fewer copies of one meaning, and nothing stale.

## Defects

- **Contradiction:** two statements that cannot both hold for some case, with neither saying which wins. This is the defect that costs most: an agent follows whichever statement it read last.
- **Duplicate:** one meaning written in two places, which will drift apart.
  - Keep the meaning in the spec rule, and link to its ID everywhere else.
  - In a skill, keep it in one leaf, and point to that leaf from the others.
- **Drift:** text that no longer matches the code. Signs:
  - a pin that fails;
  - a path that no longer exists;
  - commits since the `Reviewed` stamp that touch what the file describes.
- **Vague:** a rule no test could check, or a skill line that changes nothing an agent would do.
- **Orphan:**
  - a `holds` rule without a pin;
  - a `planned` rule whose open item has closed;
  - a `question` the owner has answered;
  - an open item that is already built.
- **Sediment:** history kept in place, such as "was", "used to" or struck-through text. Git keeps history, so delete it.

## When two sources disagree

Decide by this order, then correct the losing source in the same commit:

1. **The owner's latest ruling,** dated, in their words: in a leaf's Intent or in the conversation.
2. **A passing test,** which shows what the code does on purpose.
3. **The spec rule.**
4. **The narrative docs and READMEs.** A design spec in `docs/superpowers/specs/` is a record of its date: leave it unchanged and move its later state into the spec.
5. **A skill leaf's Now lines.**

When the owner's ruling and the code disagree, the rule takes the owner's words with status `planned` and an open item. The code changes in a task of its own, not during a review. When nothing settles the disagreement, write a `question` rule that states both readings and ask the owner.

## Light pass: every time you read a spec or skill for work

Fix at least one defect you noticed. If you can't fix it, record it as a `question` rule or an open item. Do this in the same commit as the work.

## Full pass

Run it when a checker reports drift, when a file passes its size, after a harvest of past sessions, or when asked.

1. **Run both checkers** and fix every FAIL:
   - `node .claude/skills/rule-specs/scripts/check-specs.mjs`
   - `node .claude/skills/planner-scheduling/scripts/check-skill.mjs`
   Read every commit listed under drift.
2. **Terms.** List what each spec defines. Find the words that leaves, READMEs and docs use for the same things. Replace synonyms with the defined term, or add the term.
3. **Pairs.** Take the rules that constrain the same subject, such as a day, a slot or a press, within one spec and across specs. For each pair, find a case where both apply. Where they disagree, resolve it one of three ways:
   - add `Yields to:`;
   - merge the two rules into one;
   - write a `question` rule.
4. **Statuses.**
   - Each `planned` rule matches an open item.
   - Each `question` rule is still unanswered. Check the newest harvest of sessions.
   - Each built thing that has no rule gets a rule.
5. **Copies.** Where a README, doc or leaf restates a rule, replace the restatement with the rule's ID.
6. **Skills.**
   - A description names the cases that should trigger the skill, once each.
   - A pointer says when to follow it.
   - Delete lines an agent would follow anyway.
   - Split a file past its size.
7. **Done** when all of these are true:
   - both checkers pass;
   - every contradicting pair found is resolved or is a `question` rule;
   - every copy cites one ID;
   - the `Reviewed` stamps name today.

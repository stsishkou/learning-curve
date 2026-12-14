# Session loop rules

Reviewed: 2026-12-14 at 802d18a. Prefix: LOOP. Why and how: `docs/session-loop-research.md`. Intent and open items:
`docs/superpowers/specs/2026-12-14-v2-session-loop-design.md`.

These rules cover what a session says before it starts (its brief), how a session gets a goal (an agent's draft the
person answers, New course), where the person really studies and when it goes best, and the results that stand apart
from what waits for an answer. The note after a session is in `session-notes.md` (NOTE-after-finish); the study
windows themselves are in `rebalance-room.md`.

## Terms

- **brief**: what a session's stored text says before it starts: its goal, its free lines, its part and module
  length, its module link and its course link.
- **goal**: the text of a session's `Done:` line.
- **draft**: a goal written for a session and not kept yet, `PlanEvent.goalDraft`.
- **measured sitting**: a done session, not skipped, whose time the stopwatch measured, with its real start (`began`).
- **real hours**: the windows of the day the measured sittings were really worked in.
- **band**: one of three parts of the day by real start: before 12:00, 12:00–18:00, from 18:00 through the night.
- **result**: last week's numbers or a finished module's, shown as what happened, not as a question.

## The brief

- **LOOP-brief-one-parser** (planned) The card, Focus, Now/Next and the module reviews read a session's text through
  one parser, `sessionBrief`.
  Open: the design, Goals 1
- **LOOP-brief-lines** (planned) The brief takes `Course:` and `Module:` links, the goal, the part and module length of
  the generated line or else the title's counter, and every other line as a free line; a module link equal to the
  course link is no module link.
  Open: the design, Domain
- **LOOP-brief-collapses** (planned) A brief with no goal, free line, draft or part shows only its links, and nothing
  without links.
  Open: the design, the brief
- **LOOP-brief-focus** (planned) Focus shows the brief under the session's title, with Open module before Open course.
  Open: the design, the brief
- **LOOP-brief-card** (planned) The card shows the brief above the description, which folds under Описание while the
  brief shows a goal, a free line or a draft; its button opens the module when there is one.
  Open: the design, the brief
- **LOOP-brief-now** (planned) Now/Next shows the goal of the session it shows, in at most two lines.
  Open: the design, the brief

## Goals and drafts

- **LOOP-goal-draft** (planned) `goal.draft` gives each named session a draft and leaves its description as it is.
  Open: the design, Domain
- **LOOP-goal-decide** (planned) `goal.decide` writes each kept draft, as the person left it, as the session's `Done:`
  line in place of the one there, takes each dropped draft off, all in one step, and refuses a session without a draft.
  Open: the design, Domain
- **LOOP-goal-person-only** (planned) MCP `apply_update` and `POST /api/plan-update` refuse an update holding
  `goal.decide`, and `event.patch` refuses `goalDraft`.
  Open: the design, Agents
- **LOOP-goal-guide** (planned) The guide counts each course's sessions without a goal and tells an agent to send
  drafts, never to keep one.
  Open: the design, Domain
- **LOOP-goal-drafts-waiting** (planned) While drafts wait, Ждут ответа says how many, and its dialog lists them by
  course, each editable and checked to keep, and sends one `goal.decide`.
  Open: the design, Goal drafts
- **LOOP-goal-brief-draft** (planned) The brief of a session with a draft shows it with Keep, Edit and Drop to a
  person who can edit.
  Open: the design, the brief
- **LOOP-new-course-goal** (planned) New course asks for a goal and a link per module, kept by module title, and
  writes them into every session of the module as its `Done:` and `Module:` lines.
  Open: the design, New course

## Where you really study

- **LOOP-hours-measured** (planned) Where you study reads only measured sittings.
  Open: the design, Domain
- **LOOP-hours-outside** (planned) A measured sitting is outside when its real start is in no study window of its
  study day.
  Open: the design, Domain
- **LOOP-hours-real** (planned) The real hours are the measured sittings on the half-hour grid, a start before 05:00
  counted with the night before, merged across gaps under an hour; each needs two sittings, at most three are kept,
  and there are none below 6 measured sittings.
  Open: the design, Domain
- **LOOP-hours-offer** (planned) When the real hours differ from the study time, Settings offers them on the plan's
  study days; the offer fills the editor and Save stores one `plan.studyTime`.
  Open: the design, Settings
- **LOOP-hours-price** (planned) The offer says that no session moves, how many open sessions start outside the real
  hours, and when a week of them holds less than the budget.
  Open: the design, Settings
- **LOOP-hours-progress** (planned) Progress shows the measured sittings by real time against the study windows, with
  how many started outside.
  Open: the design, Progress

## «Лучшие часы»

- **LOOP-best-shown-only** (planned) No placer reads the bands.
  Why: the owner, 2026-12-14 (D8): "«Лучшие часы» are only shown until about 60 measured sessions."
  Open: the design, Goals 6
- **LOOP-best-bands** (planned) Each band gives its measured sittings, its ratio shrunk toward the course's pace,
  paused minutes per hour worked and the share left unfinished.
  Open: the design, Domain
- **LOOP-best-named** (planned) A band is named only from 60 measured sittings, when its 95 % interval against the
  others, Bonferroni over three, excludes ×1 and its shrunk gap is at least ×1.15; before that the card says it is not
  clear yet, with the count of about 60.
  Open: the design, Domain

## Results apart

- **LOOP-results-apart** (planned) Last week's result and a finished module's take one line above Ждут ответа and are
  not counted in it.
  Why: the motivation research, M2: "Ждут ответа holds what needs an answer."
  Open: the design, Results
- **LOOP-results-week** (planned) The week's result gives last week's done of planned hours and module goals met,
  with Итоги as an option, and closing it marks that week seen in this browser.
  Open: the design, Results
- **LOOP-results-module** (planned) A finished module's result leads with its sessions and hours, keeps Plan the
  reviews as its action, and closing it declines them.
  Open: the design, Results

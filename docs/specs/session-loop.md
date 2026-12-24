# Session loop rules

Reviewed: 2026-12-24 at f75a1408. Prefix: LOOP. Why and how: `docs/session-loop-research.md`. Intent and open items:
`docs/superpowers/specs/2026-12-14-v2-session-loop-design.md`.

These rules cover what a session says before it starts (its brief), how a session gets a goal (an agent's draft the
person answers, New course), how the tick dialog marks it done with its time, where the person really studies and when
it goes best, the attention row with the results that stand apart in it, and the room the planner keeps for the
calendar and the day card. The question after a session is in `session-notes.md` (NOTE-debrief-one); the study windows
themselves are in `rebalance-room.md`; the attention row on a phone is PH-notice-touch in `phone.md`.

## Terms

- **brief**: what a session's stored text says before it starts: its goal, its free lines, its part and module
  length, its module link and its course link.
- **prep**: the brief with the owner's last note of the course and at most three of their own questions, which Focus,
  Today's card and the session's card show before the session starts and `get_brief` gives a chat.
- **goal**: the text of a session's `Done:` line.
- **draft**: a goal written for a session and not kept yet, `PlanEvent.goalDraft`.
- **measured sitting**: a done session, not skipped, whose time the stopwatch measured, with its real start (`began`).
- **break**: a sitting's paused minutes when they total more than 30; the stopwatch keeps only the total.
- **real hours**: the windows of the day the measured sittings were really worked in.
- **band**: one of three parts of the day by real start: before 12:00, 12:00–18:00, from 18:00 through the night.
- **result**: last week's numbers or a finished module's, shown as what happened, not as a question.
- **attention row**: the one line above the calendar's bar that holds whatever asks, warns or reports: Ждут ответа
  and Итоги.
- **tick dialog**: «Отметить выполненными», which marks one or several sessions done and asks the time each took; it
  opens from a session's tick or «Выполнено» in the day card, from the overdue notice and from the agenda.

## The brief

- **LOOP-brief-one-parser** (holds) The card, Focus, Now/Next and the module reviews read a session's text through
  one parser, `sessionBrief`.
  Pin: `packages/plan-domain/src/insights/reviews.ts` "const { courseUrl, moduleUrl } = sessionBrief(last)"
  Pin: `modules/planner/src/shared/ui/SessionBrief.tsx` "const brief = sessionBrief(event)"
- **LOOP-brief-lines** (holds) The brief takes `Course:` and `Module:` links, the goal, the part and module length of
  the generated line or else the title's counter, and every other line as a free line; a module link equal to the
  course link is no module link.
  Pin: `packages/plan-domain/src/core/brief.test.ts` "a brief takes the course and module links, the goal and the free lines in order"
  Pin: `packages/plan-domain/src/core/brief.test.ts` "a module link equal to the course link is no module link, and its trailing words are a free line"
  Pin: `packages/plan-domain/src/core/brief.test.ts` "without a generated line the part comes from the title's counter"
- **LOOP-brief-collapses** (holds) A brief with no goal, free line, draft or part shows only its links, and nothing
  without links.
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const Collapsed"
- **LOOP-brief-focus** (holds) Focus shows the brief under the session's title, with Open module before Open course.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const BriefUnderTheTitle"
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const Full"
- **LOOP-brief-card** (holds) The card shows the brief above the description, which folds under Описание while the
  brief shows a goal, a free line or a draft; its button opens the module when there is one.
  Pin: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx` "export const BriefFoldsTheDescription"
- **LOOP-brief-now** (holds) Now/Next shows the goal of the session it shows, in at most two lines.
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const TheSessionShowsItsGoal"

## The prep

- **LOOP-prep-parts** (holds) Before a session starts, its prep shows its module and course links, its goal and free lines,
  the owner's last note of the course and up to three questions, each part leaving when it has nothing to say.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a brief brings the module’s last note and three questions, and the answer to its debrief lands in the note"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TodayBriefsThenAsksOnce"
- **LOOP-prep-last-note** (holds) The last note is the newest note of the session's calendar written by a session before it,
  the session's module first, shown as its Next, else its Key notes, else its Done, else its text, in at most five
  lines; the session's own note is never it.
  Pin: `packages/plan-domain/src/notes/brief.test.ts` "the last note is the module’s own before a newer one, its Next before its other sections, and never the session’s own"
- **LOOP-prep-three** (holds) The prep shows at most three questions, oldest first; it holds no count, badge or list of the rest,
  takes no time from the plan, and passing it by costs nothing.
  Pin: `packages/plan-service/src/services/notes.test.ts` "a brief brings the module’s last note and three questions, and the answer to its debrief lands in the note"
  Why: the owner, 22 Dec 2026: reviews are budgeted calendar sessions, never a queue (LOOP-recall-review). A question
  past the third does not wait for another place: it shows again only where its own rule brings it back.
- **LOOP-prep-bare** (holds) A session whose text holds only a link has a prep of that one line; one with nothing has none, and no
  frame stands empty.
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const Collapsed"
- **LOOP-prep-start** (holds) On Today the next or current session's prep stands above its Start and Mark done buttons.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TodayBriefsThenAsksOnce"
- **LOOP-prep-agent** (holds) MCP `get_brief` answers a session's prep and the question its end asks, the next open session's when
  none is named, from the same functions as the screens; it writes nothing.
  Pin: `apps/mcp/src/server.test.ts` "get_brief answers the brief of a session and the question its end asks, and writes nothing"

## Questions that come back

- **LOOP-recall-review** (holds) The brief of a module's review lists the open questions of the module's notes written
  before it, oldest first, at most three (LOOP-prep-three), in the card and in Focus; a review nobody opened loses
  none, they show in the next.
  Pin: `packages/plan-domain/src/notes/recall.test.ts` "a question in a note shows in the module’s next review, rests after got it, returns after again, and retires after the last review"
  Why: spacing is the calendar's own 1, 3 and 7 day reviews; the owner, 22 Dec 2026: reviews are budgeted calendar
  sessions, never a queue (`docs/product-gaps-research.md` §4, B8; ruling 2026-12-24).
- **LOOP-recall-hidden** (holds) A question shows first and its answer stays hidden until Show the answer is pressed;
  Got it and Again come with the answer, and a question without one offers them at once.
  Pin: `modules/planner/src/widgets/session-notes/ui/SessionNotes.stories.tsx` "export const QuestionsComeBack: Story"
  Why: trying to recall before re-reading is the practice that works (`docs/rival-reviews-research.md` §4).
- **LOOP-recall-verdict** (holds) Got it lets a question rest in that session and show again in a later review, and
  after the module's last review retires it; Again keeps it for the next.
  Pin: `packages/plan-domain/src/notes/recall.test.ts` "a question in a note shows in the module’s next review, rests after got it, returns after again, and retires after the last review"
- **LOOP-recall-once-after** (holds) A question still open when the module's reviews are over, or when it has none, shows
  once in the first session of the course after the last review or the note's last edit, and then rests.
  Pin: `packages/plan-domain/src/notes/recall.test.ts` "a question in a note shows in the module’s next review, rests after got it, returns after again, and retires after the last review"
- **LOOP-recall-nowhere-else** (holds) No count, badge, list or reminder of questions exists outside the brief of the
  session they return in: nothing grows when a day is skipped.
  Pin: `packages/plan-domain/src/notes/recall.ts` "export function recallFor(plan: Plan, notes: ReadonlyMap<string, SessionNote>, uid: string): RecallItem[]"
  Why: the owner, 22 Dec 2026: no inbox, no due count, no debt; a flashcard queue becomes a debt
  (`docs/rival-reviews-research.md` §5).

## Goals and drafts

- **LOOP-goal-draft** (holds) `goal.draft` gives each named session a draft and leaves its description as it is.
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "a drafted goal waits on the session and leaves its description as it is"
- **LOOP-goal-draft-split** (holds) A split leaves a session's draft on the part that keeps its uid; the other parts
  carry none.
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "a split leaves the draft on the part that keeps the uid: the new parts wait for no answer"
  Why: a draft waits for one answer; copied into every part, one goal was asked about once per part (final review
  of v2, 15 Dec).
- **LOOP-goal-decide** (holds) `goal.decide` writes each kept draft, as the person left it, as the session's `Done:`
  line in place of the one there, takes each dropped draft off, all in one step, and refuses a session without a draft.
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "a kept draft becomes the Done line, a dropped one goes, both in one change"
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "an answer is refused for a session without a draft, and a draft for an event that is not a session"
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "undo takes an answer back to the drafts it answered"
- **LOOP-goal-person-only** (holds) MCP `apply_update` and `POST /api/plan-update` refuse an update holding
  `goal.decide`, and `event.patch` refuses `goalDraft`; a change type is looked up as the table's own key only.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "a goal is drafted by an update and kept only by the person: an update with goal.decide is refused"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "a change type that names a property of every object is unknown, not a crash"
  Pin: `apps/mcp/src/server.test.ts` "apply_update takes drafted goals and refuses to keep one: keeping is the person's answer"
  Pin: `packages/plan-domain/src/core/goal-drafts.test.ts` "a patch never writes a draft, and a goal is one line of at most 300 characters"
  Why: the owner, 15 Dec, on the v2 calls, this one named ("go ahead"): agents can't keep goals.
- **LOOP-goal-patch-refused** (holds) MCP `preview_update` and `apply_update`, `POST /api/plan-update` and the AI
  chat tab refuse any change whose effect adds, changes or removes a `Done:` line of a session already in the plan,
  judged by applying the update change by change, and every `event.patch` with `patch: null`, whose reset to the
  base the plan they read cannot show; both point to `goal.draft`. The person's own edits, the description of an
  event the update adds and a repeat of a series, which is not a session, stay as given.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "an update that writes a session's goal into its description is refused and points to goal.draft"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "an agent's reset of a goal the person kept is refused, by patch: null or by the plan's own text"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "an update is judged by what it does to the goals: a split, a removal and a repeat of a series pass"
  Pin: `apps/mcp/src/server.test.ts` "preview_update and apply_update refuse a goal written into a description: the goal is drafted"
  Pin: `apps/mcp/src/server.test.ts` "preview_update and apply_update refuse a reset that would drop the goal the person kept"
  Pin: `modules/planner/src/features/open-plan-file/ui/PlanFileReader.stories.tsx` "export const AiChatGoalIsDrafted"
  Why: an agent could write its own draft into the description in the same update, and a reset could drop a kept
  goal (review, 15 Dec); the owner, 15 Dec, on the v2 calls ("go ahead"): any agent change to a `Done:` line is refused.
- **LOOP-goal-guide** (holds) The guide counts each course's sessions without a goal and tells an agent to send
  drafts, never to keep one.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the guide counts the open sessions of each course without a goal, and those with a draft waiting"
- **LOOP-goal-drafts-waiting** (holds) While drafts wait, Ждут ответа says how many, and its dialog lists them by
  course, each editable and checked to keep, and sends one `goal.decide`; each draft's field wraps and grows with
  its text, so a phone shows it whole, and a line break in it becomes a space.
  Pin: `modules/planner/src/features/goals/drafts/ui/GoalDraftsDialog.stories.tsx` "export const KeepEditedDropUnchecked"
  Pin: `modules/planner/src/features/goals/drafts/ui/GoalDraftsDialog.stories.tsx` "export const Bar"
  Pin: `modules/planner/src/features/goals/drafts/ui/GoalDraftsDialog.stories.tsx` "export const PhoneShowsTheWholeDraft"
- **LOOP-goal-brief-draft** (holds) The brief of a session with a draft shows it with Keep, Edit goal and Drop to a
  person who can edit; Cancel and Esc give the focus back to Edit goal, and a kept goal gives it to the brief.
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const DraftKeepEditDrop"
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const DraftAnswerKeepsTheFocus"
  Pin: `modules/planner/src/shared/ui/SessionBrief.stories.tsx` "export const DraftReadOnly"
- **LOOP-new-course-goal** (holds) New course asks for a goal and a link per module, kept by module title, and
  writes them into every session of the module as its `Done:` and `Module:` lines.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a module's goal and link go into every session of it, and the brief reads them back"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const ModuleGoalsGoIntoSessions"

## The tick dialog

- **LOOP-tick-planned** (holds) The tick dialog opens with each open session's planned length chosen, so
  «Выполнено» at once records the planned lengths; the chosen time pressed again is taken back, and a session left
  without a time is marked done without one and counted in the footer.
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const Default"
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const ATimeTakenBackLeavesTheSessionWithoutOne"
  Why: the owner, 2026-12-15 (R4): "The tick dialog chooses the planned length by default, so a quick tick records a
  time."
- **LOOP-tick-today** (holds) A tick on the day's list in Today opens the same tick dialog, then says «Отмечено
  выполненным» in a bar with Undo, which takes the step back, and asks the one question the end of a session asks
  (NOTE-debrief-one); it never marks a session done without a time in one silent press.
  Pin: `modules/planner/src/pages/focus/ui/FocusPage.stories.tsx` "export const ATickOnTheDayAsksTheTime"
  Why: the owner's review, 24 Dec 2026: the round tick on Today gave no dialog, no Undo and no time.
- **LOOP-tick-focus-back** (holds) When the tick dialog closes, the focus goes back to the control that opened it;
  when that control is gone, as a tick is once its session is done, to the next tick of its card, else the one
  before, else the card's **Сегодня** heading, else the nearest control after where it stood, never to the page.
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const DoneGivesTheFocusToTheNextTick"
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const DoneFromANoticeThatGoes"
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const ClosingReturnsTheFocus"
- **LOOP-tick-touch** (holds) Where the pointer is coarse, each time chip of the tick dialog is at least 44 px tall.
  Pin: `modules/planner/src/features/log-done/ui/LogDoneDialog.stories.tsx` "export const ChipsAreTouchTargets"

## Where you really study

- **LOOP-hours-measured** (holds) Where you study reads only measured sittings.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "a measured sitting is a done, unskipped session with the stopwatch start, its real end and its place"
- **LOOP-hours-outside** (holds) A measured sitting is outside when its real start is in no study window of its
  study day.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "the offer puts the real hours on the study days, counts what starts outside and the room a week holds"
- **LOOP-hours-real** (holds) The real hours are the measured sittings on the half-hour grid, a start before 05:00
  counted with the night before, merged across gaps under an hour; each needs two sittings, at most three are kept,
  and there are none below 6 measured sittings.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "the real hours of the owner: three stretches, the lone morning and evening sittings left out"
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "below six measured sittings there are no real hours, and at most the three fullest stretches are kept"
- **LOOP-hours-break** (holds) A sitting runs from its real start through its worked minutes and its paused ones up
  to 30; after a break it ends with its work, and a break is no paused time in «Лучшие часы».
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "a pause of half an hour or less stays in the sitting; a longer one is a break, and the sitting ends with its work"
  Why: a review, 2026-12-15: two breaks of 279 and 244 minutes made the owner's real hours 60 h a week.
- **LOOP-hours-offer** (holds) When the real hours differ from the study time, Settings offers them on the plan's
  study days; the offer fills the editor and Save stores one `plan.studyTime`.
  Pin: `modules/planner/src/features/plan-settings/ui/SettingsDialog.stories.tsx` "export const RealHoursFillTheEditor"
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "nothing is offered when the windows are the real hours already, or too few sittings show any"
- **LOOP-hours-price** (holds) The offer says the week's study time before and after, when the after is less than
  the budget, that no session moves or how many open sessions start outside the real hours, and warns when the real
  hours reach past midnight.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "the offer puts the real hours on the study days, counts what starts outside and the room a week holds"
  Pin: `modules/planner/src/features/plan-settings/ui/SettingsDialog.stories.tsx` "export const RealHoursFillTheEditor"
- **LOOP-hours-progress** (holds) Progress shows the measured sittings by real time against the study windows, with
  how many started outside, counting every course, hidden or not, as Settings does.
  Pin: `modules/dashboard/src/widgets/study-hours/ui/StudyHours.stories.tsx` "export const WhereYouStudy"
  Pin: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx` "export const StudyHoursCountHiddenCourses"
- **LOOP-hours-grey** (holds) Progress draws a measured sitting outside the study windows in grey (`--muted`) and
  one inside in the colour of done, and paints nothing on the card red.
  Pin: `modules/dashboard/src/widgets/study-hours/ui/StudyHours.stories.tsx` "export const OutsideStudyTimeIsGreyNotRed"
  Why: red says now, late and missed (LOOK-red-roles); a review, 2026-12-15, found the sittings outside drawn red.
- **LOOP-hours-link** (holds) Progress opens the Settings page (SEC-settings-page). A link with `?open=settings` still opens
  them over the plan, and closing them takes the parameter off, so a reload or a step back does not open them again.
  Pin: `apps/web/src/routes/dashboard.tsx` "onStudyTime={() => void navigate({ to: '/settings' })}"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SettingsFromALinkClosesForGood"

## «Лучшие часы»

- **LOOP-best-shown-only** (holds) No placer reads the bands.
  Pin: `packages/plan-domain/src/insights/study-hours.ts` "/** «Лучшие часы»: only shown, never read by a placer. */"
  Why: the owner, 2026-12-14 (D8): "«Лучшие часы» are only shown until about 60 measured sessions."
- **LOOP-best-bands** (holds) Each band gives its measured sittings, its ratio shrunk toward the course's pace,
  paused minutes per hour worked and the share left unfinished.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "«Лучшие часы» name nothing below sixty measured sittings, however clear the bands look"
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "a slow course studied in the evening does not make the evening slow: each course's own pace is taken out"
- **LOOP-best-named** (holds) A band is named as going best only from 60 measured sittings, when its 95 % interval
  against the others, Bonferroni over three, lies wholly below ×1 and its shrunk gap is at least ×1.15; a slower band is
  never named, and before 60 the card says it is not clear yet, with the count of about 60.
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "«Лучшие часы» name nothing below sixty measured sittings, however clear the bands look"
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "from sixty on a real gap is named, with its shrunk ratio against the others"
  Pin: `packages/plan-domain/src/insights/study-hours.test.ts` "from sixty on noise alone names no band"
  Pin: `modules/dashboard/src/widgets/study-hours/ui/StudyHours.stories.tsx` "export const BestHoursNamed"
  Pin: `modules/dashboard/src/widgets/study-hours/ui/StudyHours.stories.tsx` "export const WhereYouStudy"

## The attention row

- **LOOP-attention-row** (holds) Everything that asks, warns or reports folds into the attention row from one notice
  on: opened, the asks come first, then the warnings, then the results (LOOP-results-apart), and the chips of the
  missed sessions show only then. An error and the rule warning of the change just made are not folded.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const NoticesFoldIntoOneLine"
  Why: the 15 Dec review, the calendar pushed below the fold (`2026-12-15-v2-final-ux-design.md`).
- **LOOP-attention-cap** (holds) Whatever piles above the calendar's controls, opened, takes at most two fifths of the page and
  scrolls inside that, never over the controls; its cut edge fades so a card cut by it reads as "more below", not as broken.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const NoticesFoldIntoOneLine"
  Why: the audit of 24 Dec 2026 (finding 7): at 1440×900 the opened stack stood against the view switch, its last card cut with no cue.
- **LOOP-ask-plain** (holds) An ask on the attention row has plain buttons only: none is filled.
  Pin: `modules/planner/src/pages/planner/ui/SickBar.stories.tsx` "export const NeitherAnswerIsFilled"
- **LOOP-one-message** (holds) One answer to a session is one polite message: the live region of a bar on the
  attention row and of the Undo bar is its words, never its buttons; the overdue warning's count changes silently; and
  the close of the day that an answer brings is read in the Undo bar's message, not in a region of its own.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OneMessagePerTick"
  Pin: `modules/planner/src/shared/ui/UndoBar.stories.tsx` "export const OneMessageWithoutTheButtons"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayClosedSaidElsewhere"
  Why: the 15 Dec review heard one tick read three times.

## Room on the page

- **LOOP-calendar-room** (holds) From 1024 px the runway's line stands beside the plan's name and the «Календари»
  button (CL-one-button) shares the line of the bar's actions, so at 1024×768 the week starts within 240 px of the
  page's top and shows six hours or more under the app's bar.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheCalendarKeepsItsRoom"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OneBarOnTheGrid"
  Yields to: RWY-late-below
- **LOOP-day-card-height** (holds) From 1024 px, above Insights, the day card takes the whole day it holds (the
  session, its buttons, the day's rows, the close strip, a finish) up to the column less 8 rem; Insights keeps those
  8 rem and scrolls inside them.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheDayCardKeepsItsDay"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const LongDayLeavesRoomForInsights"
  Why: the 15 Dec review found Дальше cut after its first button at 1440×790.
- **LOOP-help-explains** (holds) In help mode each new surface explains itself with a Hint in ru, en and es: the
  attention row (what waits) and its results, the close strip, the finish card, the change preview and «Лучшие часы».
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheAttentionRowExplainsItself"
  Pin: `modules/planner/src/widgets/now-next/ui/NowNext.stories.tsx` "export const DayCloseExplainsItself"
  Pin: `modules/planner/src/features/results/course-finish/ui/CourseFinishCard.stories.tsx` "export const ExplainsItselfInHelpMode"
  Pin: `modules/planner/src/widgets/change-preview/ui/ChangePreview.stories.tsx` "export const ExplainsItselfInHelpMode"
  Pin: `modules/dashboard/src/widgets/study-hours/ui/StudyHours.stories.tsx` "export const BestHoursExplained"

## Results apart

- **LOOP-results-apart** (holds) Last week's result and a finished module's are counted under Итоги at the end of the
  attention row, never in Ждут ответа, which counts the asks and the warnings.
  Why: the motivation research, M2: "Ждут ответа holds what needs an answer."
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const NoticesFoldIntoOneLine"
- **LOOP-results-week** (holds) The week's result gives last week's done of planned hours and module goals met,
  with Итоги as an option, and closing it marks that week seen in this browser. The run of weeks: REW-week-line.
  Pin: `modules/planner/src/features/week-review/ui/WeekResult.stories.tsx` "export const Default"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const WeekResultClosedAsSeen"
- **LOOP-results-module** (holds) A finished module's result leads with its sessions and hours, keeps Plan the
  reviews as its action, and closing it declines them.
  Pin: `modules/planner/src/features/plan-reviews/ui/ModuleResult.stories.tsx` "export const Default"
  Pin: `modules/planner/src/features/plan-reviews/ui/ModuleResult.stories.tsx` "export const PlanAloneWithoutEveryTime"

# Intake rules

Reviewed: 2026-12-24 at f7211905. Prefix: IN. Why and how: `docs/course-intake-research.md`. Intent and open items:
`docs/superpowers/specs/2026-12-14-v2-intake-design.md` and the planner-scheduling leaf `features/event-creation.md`.

How New course fills its module list from a course's web page: which sites the server reads, how it fetches, what the
form gets, how short lessons pack into sessions and how the length factor sets their lengths. Where the sessions then
go (days, start, budget) is `planCourse`'s placement, told in the planner-scheduling leaf `features/placement/`; the
pool it comes from is `schedule.md` (SC-forecast-one-pool), and its label SC-one-pace.

## Terms

- **provider**: a site on the list in `plan-domain/src/intake/providers.ts`, recorded with its terms.
- **read**: the server fetching a course's pages and answering a course draft, after a press of **Заполнить по ссылке**.
- **pasted syllabus**: text a person copied from a page, a document or a school programme and pasted into New course; the
  reader turns it into a course draft with no network and no model.
- **course draft**: what a read answers: the course's name, modules and lessons with their links and lengths, and where they
  came from. It is never stored.
- **lesson**: a line of the **Модули** text indented deeper than its first line; it belongs to the module above.
- **stated length**: a module's own length, else the sum of its lessons when each has one.
- **length factor**: real hours per stated hour, offered from every course's pool of logged sessions; the form labels
  it **Поправка длин**, and `course.add` and `read_course` keep the key `pace`.
- **paced**: a session whose length already has the length factor in it, so a forecast takes it as it is.

## Sites

- **IN-sites-list** (holds) The server reads only an address whose host belongs to a provider, a site whose robots
  and terms were both read and allow it; any other host is refused before anything is fetched.
  Pin: `packages/plan-domain/src/intake/providers.test.ts` "only a provider’s host is read; any other host is refused before a fetch (IN-sites-list)"
  Why: the owner, 14 Dec (D11): "Course pages are read only where robots and terms both allow".
- **IN-sites-terms** (holds) A host whose terms forbid automated access (Coursera, edX, LinkedIn Learning,
  Codecademy, freeCodeCamp, AWS Skill Builder) is refused with that reason; any other unknown host is refused as a
  site whose terms are not known.
  Pin: `packages/plan-domain/src/intake/providers.test.ts` "a site whose terms forbid automated access is refused by name (IN-sites-terms)"
- **IN-invalid** (holds) An address without a scheme is read as `https://`; one that is still no web address is
  refused in the person's language, and a read that fails on the server says so without the server's words.
  Pin: `packages/plan-service/src/services/intake.test.ts` "an address without a scheme is read as https; one that is no address is refused, not failed (IN-invalid)"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const RefusedAndFailedReads: Story"
- **IN-robots** (holds) Before the first page of a host, its `robots.txt` is read, and a page whose path it
  disallows for `learning-curve` (else `*`) is refused; the longest rule wins, `Allow` on a tie. A group is named by
  its product token (`learning-curve/1.0` is `learning-curve`), paths are compared percent-encoded, and a rule's
  wildcards are matched in time linear in the path.
  Pin: `packages/plan-domain/src/intake/robots.test.ts` "robots decides by the longest matching rule for learning-curve, else *, Allow on a tie (IN-robots)"
  Pin: `packages/plan-domain/src/intake/robots.test.ts` "a rule of many wildcards is matched in linear time, never by backtracking (IN-robots)"
  Pin: `packages/plan-domain/src/intake/robots.test.ts` "a rule path is compared percent-encoded, and a group is named by its product token (IN-robots)"
- **IN-robots-unreachable** (holds) A `robots.txt` answering 4xx allows every page; one answering 5xx or not at all
  refuses the read.
  Pin: `packages/plan-service/src/services/intake.test.ts` "robots answering 4xx allows every page; 5xx or no answer refuses the read (IN-robots-unreachable)"
- **IN-page-kind** (holds) A provider's address that is not a course page its reader knows (a Microsoft Learn
  module, a Hugging Face page outside `/learn/`) is refused with the kind of address it takes.
  Pin: `packages/plan-domain/src/intake/providers.test.ts` "a provider’s page its reader does not know is refused with the kind it takes (IN-page-kind)"

## Fetching

- **IN-fetch-guard** (holds) The fetcher takes only `https:` on the default port without user info, and refuses at
  connect time a host that resolves to a loopback, private, link-local, shared, multicast or unspecified address.
  Pin: `packages/plan-domain/src/intake/addresses.test.ts` "only a public address may be connected to, in IPv4 and IPv6 and IPv4 inside IPv6 (IN-fetch-guard)"
  Pin: `packages/plan-data/src/course-pages/course-pages.test.ts` "a host resolving to a private address is refused when the socket connects (IN-fetch-guard)"
- **IN-fetch-limits** (holds) A fetch gives up after 10 s or 5 MB; a read fetches at most 8 pages and follows at most
  5 redirects, each target checked as a new address. Answers are reused ten minutes and kept under 20 MB, expired
  ones dropped and the oldest first.
  Pin: `packages/plan-service/src/services/intake.test.ts` "a read fetches at most 8 pages and follows at most 5 redirects (IN-fetch-limits)"
  Pin: `packages/plan-data/src/course-pages/course-pages.test.ts` "a fetch gives up after its time or past its size (IN-fetch-limits)"
  Pin: `packages/plan-data/src/course-pages/course-pages.test.ts` "kept answers are pruned when they expire and stay under a size, the oldest going first"
- **IN-fetch-anonymous** (holds) A fetch sends the User-Agent `learning-curve/1.0 (…)` and no cookie, referrer or
  other header that names the person.
  Pin: `packages/plan-data/src/course-pages/course-pages.test.ts` "a fetch sends the reader’s User-Agent and Accept and nothing else (IN-fetch-anonymous)"
- **IN-fetch-owner** (holds) Only the person who may edit the plan can make the server read.
  Pin: `packages/plan-service/src/services/intake.test.ts` "only the person who may edit the plan makes the server read (IN-fetch-owner)"

## The course draft in the form

- **IN-press** (holds) A read starts only on a press of **Заполнить по ссылке**, never while the link is typed, and
  can be cancelled.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const FillFromALink: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const CancelARead: Story"
- **IN-nothing-stored** (holds) A read changes nothing in the plan; only **Добавить курс** stores the course.
  Pin: `packages/plan-service/src/services/intake.test.ts` "a read stores nothing (IN-nothing-stored)"
- **IN-fill** (holds) A course draft writes its modules and lessons into **Модули** as lines the parser reads, the course's
  name into an empty **Название курса**, and each module's link into its empty **Ссылка**; a list with text is
  replaced only after **Заменить**.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const FillFromALink: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const AskBeforeReplacing: Story"
- **IN-source-line** (holds) After a read, one line says where the list came from and what it holds, and says when
  the lengths are a shared total or missing.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const FillFromALink: Story"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const HoursFromTheStatedRate: Story"
- **IN-refusal-line** (holds) A refused or failed read says why in one sentence and what to do next, and leaves the
  link and the list as they were.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const RefusedAndFailedReads: Story"
- **IN-hours-fill** (holds) While a module lacks a length, **Часов на модуль** writes the hours typed into every
  module line without one, as one change to the text; a rate the page states fills the field first, quoted.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "hours a module write a length into every module line without one, before its link (IN-hours-fill)"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const HoursFromTheStatedRate: Story"
- **IN-shared-total** (holds) A course draft whose modules give no length but whose course gives a total shares the total
  among the modules by their lessons, rounded to 5 minutes, and is marked shared.
  Pin: `packages/plan-domain/src/intake/draft.test.ts` "a course total is shared among silent modules by their lessons, labs aside, to 5 minutes (IN-shared-total)"

## Pasted text

Why: the owner's persona sweep found intake covers four providers while a school syllabus is on none, and six
providers are refused on their terms (`docs/product-gaps-research.md` §2 row 7, §4 row B6; MyStudyLife and Tiimo build
a plan from a photo), 2026-12-24. Before it, the manual path was typing or pasting lines into **Модули**, where only
`Title — 2h 30m` and `Title: 90 min` carry a length: numbering, headings, `1:30`, `Video • 8 min` and a table's
column were read as titles of their own.

- **IN-paste-reader** (holds) `readPasted` in `plan-domain/src/intake` turns pasted text into a course draft, pure: it
  strips bullets and numbers (`1.`, `1)`, `1.2`), drops blank and noise lines (page numbers, counts such as
  `3 videos • 2 readings`, `Show less`, a bare address), reads a length at a line's end or alone on the line after
  it (`1h 30m`, `90 min`, `2 ч`, `45 мин`, `1,5 h`, `1:30`, `05:32`, `1:02:10`, `Video • 8 min`, a number after a tab),
  groups the lines under a heading (`#`, `Week 2`, `Модуль 3`, `Sección 1`, `UNIT ONE`, a line ending in a colon) as
  that module's lessons, nests `1.2` under `1`, takes a first plain line above marked items or headings as the name, and reads every time of two parts one way
  for the whole paste: as minutes and seconds when any can only be that (a leading zero, a first part of 10 or more, or an
  `h:mm:ss` elsewhere), else as hours and minutes; the draft reports how many it found and how it read them, and the
  paste panel shows one switch with that guess selected, which re-reads the text and replaces the list it made.
  Pin: `packages/plan-domain/src/intake/paste.test.ts` "a MOOC syllabus: weeks group their items, type lines give the lengths, the chrome is dropped (IN-paste-reader)"
  Pin: `packages/plan-domain/src/intake/paste.test.ts` "a Spanish video course: sections, one reading for every two-part time, a length on the next line (IN-paste-reader)"
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const PasteASyllabus: Story"
- **IN-paste-default** (holds) A line with no length takes the default minutes the person sets once, is counted in the
  draft's `guessed`, and the form says the lengths are a guess the length factor will correct; a title line that
  gives a total is shared among silent modules as for a read page (IN-shared-total), and a default of none leaves
  lengths empty.
  Pin: `packages/plan-domain/src/intake/paste.test.ts` "a school list in Russian: numbers stripped, lengths in four forms, the default for the rest, the exam kept (IN-paste-reader, IN-paste-default)"
- **IN-paste-dialog** (holds) New course's **Вставить программу** path fills the name (when empty) and **Модули** from
  the pasted draft through the same review as a read page (IN-fill, IN-source-line): a list with text is replaced only
  after **Заменить**, the lines are editable text, and the course's link stays as typed.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const PasteASyllabus: Story"
- **IN-paste-refused** (holds) A refusal on terms, robots or an unknown site keeps its reason and gains
  **Вставить программу** beside it, which opens the paste path with the course link kept; no page of a refused site is
  fetched.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const PasteASyllabus: Story"
- **IN-paste-chat** (holds) **У меня фото или PDF** copies a request for the person's own chat (and opens Claude,
  ChatGPT or Gemini) asking for plain lines in the form the paste reader takes; the person pastes the answer back. The
  server calls no model and holds no key.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const PasteASyllabus: Story"

## Packing

- **IN-pack-hour** (holds) Consecutive short lessons of one module pack into the fewest one-hour sessions that hold
  them with the length factor, spread as evenly as they fit.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "short lessons of a module pack into the fewest one-hour sessions, spread evenly (IN-pack-hour)"
- **IN-pack-module** (holds) A session never holds lessons of two modules.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a session never holds lessons of two modules (IN-pack-module)"
- **IN-pack-long** (holds) A study lesson longer than an hour is one-hour sessions of its own; a lab is its two-hour
  block; an exam, or a quiz over an hour, is one sitting of whole hours.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a long lesson is hours of its own, a lab its block, an exam one sitting (IN-pack-long)"
- **IN-pack-unknown** (holds) A module with no stated length is one hour, as before, with all its lessons in it;
  lessons without a length share what the stated length leaves.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a module with no stated length is one hour with all its lessons; missing lengths share the rest (IN-pack-unknown)"
- **IN-pack-titles** (holds) A packed session is titled by its module, with `(i/n)` when the module has several, and
  its description lists its lessons with their page lengths and links after the generated line.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a packed session is titled by its module and lists its lessons after the generated line (IN-pack-titles)"

## Pace

- **IN-pace-pool** (holds) New course offers the length factor of every course's pool, the one a course without logged
  sessions borrows, and ×1 **по плану** while that pool holds fewer than 6 sessions. The pool measures a session's
  real time against the stated minutes it keeps (`stated`), against its planned hours where it keeps none.
  Pin: `packages/plan-domain/src/insights/forecast.test.ts` "New course offers the pace every course logged, and ×1 by plan below six (IN-pace-pool)"
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a paced course logged at its pace measures that pace again, not its rounded hours (IN-pace-pool)"
- **IN-pace-shown** (holds) The form shows the length factor with the count it came from, and the person may change
  it.
  Pin: `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.stories.tsx` "export const PaceShown: Story"
- **IN-pace-lengths** (holds) Stated lengths are multiplied by the length factor before packing.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "stated lengths take the pace before they pack, and those sessions are paced (IN-pace-lengths, IN-pace-once)"
- **IN-pace-once** (holds) A session whose length came from a stated length keeps the stated minutes it covers
  (`stated`), and one planned at a length factor other than ×1 is `paced`; the forecast needs the stated minutes at
  the course's pool, never the planned hours with the factor again. A session split into sittings shares its minutes by length.
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a course planned at its pace keeps its planned finish in the forecast (IN-pace-once)"
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a paced course with a pool of its own needs its stated length at that pool (IN-pace-once)"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a session course.add marks paced is stored paced, and only true is taken (IN-pace-once)"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a course.add session keeps the stated minutes it covers; the schema names them (IN-pace-once)"
  Pin: `packages/plan-domain/src/core/course-plan.test.ts` "a paced session split into sittings counts its stated minutes once in the forecast (IN-pace-once)"

## Agents

- **IN-agent-preview** (holds) The MCP tool `read_course` answers the same course draft as the form and stores nothing.
  Pin: `apps/mcp/src/server.test.ts` "read_course answers the draft New course would get and stores nothing (IN-agent-preview)"

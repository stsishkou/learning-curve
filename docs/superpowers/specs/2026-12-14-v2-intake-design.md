# v2 intake: a course filled in from its web page

Status: ruling D11 of the owner, 2026-12-14 ("as recommended", `2026-12-14-v2-design.md`); Stage 3 item 4 of
`docs/competitive-direction.md` §5 (I1, I3, I4 of `docs/course-intake-research.md`). The rest is decided by the
recommended trajectory, every call listed at the end. Size: a new `plan-domain` area (`intake`), `core`'s course plan,
`insights`' pace, the update protocol (one field), a port and a use case in `plan-service`, an adapter in `plan-data`,
a server function, New course in the planner, and one MCP tool.

## Intent

The ruling, 2026-12-14, from `docs/competitive-direction.md` §6:

- **D11.** "Course pages are read only where robots and terms both allow; short lessons pack into one-hour sessions;
  the learned pace corrects lengths." The question it answers: "Which course sites may the server read: only where
  robots and terms allow, every site whose robots allow the page, or any address on localhost? How fine to cut a
  course, and do video-only lengths get a factor?"

And the work, Stage 3 item 4: "I1 + I3 + I4: fill a course from its address (schema.org and the Microsoft Catalog
first), pack short lessons into sessions, and complete a partial result with **Часов на модуль**".

What the sources say today:

- **The sites** (research §2 and §6, read 2026-12-05; `robots.txt` re-read 2026-12-15 for the four allowed hosts, all
  unchanged): robots and terms both allow DeepLearning.AI (`learn.deeplearning.ai`, `Allow: /`; terms give a personal
  right of use with no clause on automated access), Hugging Face Learn (`Allow: /`; no clause), the Microsoft Learn
  Catalog API (`/api/catalog/` not disallowed; "publicly available and offered under the term of the Microsoft APIs
  Terms of Use", which allow copies "as necessary to enable an intended usage scenario") and public Google Skills
  pages (`/course_templates/` and `/paths/` not disallowed; Google's terms forbid automated access only "in violation
  of the machine-readable instructions", that is robots). Coursera, edX, LinkedIn Learning, Codecademy, freeCodeCamp
  and AWS Skill Builder forbid automated access in their terms; Udemy, Pluralsight, Kaggle and fast.ai have terms
  nobody could read.
- **What they carry** (fetched 2026-12-15 to record fixtures): DeepLearning.AI's *AI Agents in LangGraph* has 11
  lessons in one module, 2–19 min each, 107 min in all, one of them optional (`__NEXT_DATA__`); Hugging Face's *LLM Course* has 14 chapters
  and 103 sections, no lengths, and the sentence "approximately 6-8 hours of work per week", a chapter a week;
  Microsoft's path *Get started with AI applications and agents on Azure* has 8 modules of 38–58 min and 56 units of 2–30
  min (the catalog of all paths is 1.2 MB, of all modules 6 MB); Google Skills' *Introduction to Generative AI* has 13
  activities (9 videos, 4 quizzes) and one length, `PT45M`, for the whole course.
- **The owner's pace** (the scratch copy of 14 Dec, read only): 17 sessions logged within 183 days, every course
  together ×0.95. A new course has none of its own, so it borrows every course's pace (W9's one pool,
  SC-forecast-one-pool).
- **Today's New course** (`course-plan.ts`): one module per line; a module's length rounded up to whole hours, one
  session an hour; a module without a length counts as one hour, said only in the summary line
  ("{count} без длительности считаются по 1 ч"). 11 lessons of 107 min, typed one a line, would become 11 sessions.

## Goals

1. **Paste a link, get the list (I1).** Beside **Ссылка на курс**, **Заполнить по ссылке** asks the server to read the
   page. The server reads only a site on its list, only where `robots.txt` allows the address, and fills **Модули**
   with the modules and their lessons (title, link, length where given). Nothing is stored before **Добавить курс**.
2. **Say plainly when it may not.** A site whose terms forbid it, a site nobody read the terms of, a page robots
   disallow, a page kind the reader does not know: each has its own sentence and the next step, which is always the
   paste the form already takes.
3. **A safe fetcher.** A port in `plan-service`, an adapter in `plan-data`: https only, GET only, ten seconds, 5 MB,
   five redirects each checked again, no private or loopback address at connect time, a User-Agent that names the app
   and nobody else, ten minutes of reuse. A contract suite over recorded fixtures; no test touches the network.
4. **Short lessons pack into one-hour sessions (I3).** Consecutive short lessons of one module share a session; a
   lesson longer than an hour is its own sessions, an hour each, as a module is today; titles stay the module's.
5. **Partial results are completed in sight (I4, Stage 3's wording).** A page that gives a course total shares it out
   and says so; a page that states a rate in prose offers it under **Часов на модуль**, which writes a length into
   every module that lacks one.
6. **The learned pace corrects lengths (I4, D11's wording).** The length of each new session is the page's length at
   the person's measured pace, from the same pool the forecast takes (**по плану** below 6 logged sessions), shown
   and editable in the form, with what pace it took and why. Sessions planned at a pace are marked `paced`, so the
   forecast never applies it twice.
7. **Agents preview, the person stores.** An MCP tool `read_course` answers the same draft; it changes nothing.

## Non-goals

- **I2 beyond four readers, I5's goals, I6, I7, I8.** No reader for Coursera, edX or the other sites; no goal taken
  from page text (the module's link is, since W7's field holds it); no model fallback; no bookmarklet; a Google Skills
  path is one course with a module per part, not several queued courses.
- **No factor for video-only lengths.** D11: the learned pace corrects lengths instead.
- **No following of a path's parts.** A Google Skills path gives its parts' titles and links and one total; reading
  each part is I8's.
- **No change to how New course places sessions** (days, start, per day, budget, day limit): the placers' table is
  W6's.

## Anti-goals

- **No read while typing.** A fetch is a deliberate press; pasting a link fetches nothing.
- **No site read on hope.** A host is read only when it is on the list with its terms recorded; robots alone is not
  enough (D11).
- **No silent default.** A length the page did not give is never invented quietly: a shared total says it is shared, a
  stated rate is offered and written only on a press, and a module with no length still says it counts as one hour.
- **No pace applied twice.** A session lengthened to the pace is `paced`; the forecast takes it as it is.
- **No address of the server's own network,** however the link or a redirect is written.
- **Nothing about the person leaves the server:** no cookie, no referrer, no name in the User-Agent.

## Constraints

- `CLAUDE.md` and `docs/architecture.md`: a server-side fetcher is a port in `plan-service` with an adapter in
  `plan-data`; modules never fetch; the readers are pure, in `plan-domain`; a new edit field goes into the schema, the
  guide and `parseChange` together.
- Titles: a session is its module or topic alone; descriptions: the course URL, the module URL, the 1–3 line goal.
  Plan content stays Russian; lesson titles stay as the page wrote them.
- The planner-window skill: the web app must not assume a browser tab. Nothing here opens a window or downloads.
- The v2 experience rules: design first, light and dark, phone and wide, keyboard, a story with a `play` test.

## Approaches

**Which sites (D11 decides).** (a) *(picked, the ruling)* A list of providers whose robots and terms were both read and
allow it, each recorded with its terms' address and the day it was read; robots is still read live for every address.
(b) Any site whose robots allows the page: refused by D11, since Coursera's and edX's terms forbid it. (c) Any address
on localhost: refused by D11.

**Where the page is read.** (a) *(picked)* On the server, behind a port, as the busy calendar is: the browser cannot
read another site (CORS) and the desktop window must not be special. (b) A bookmarklet in the person's tab (I7): no
server fetch at all, but code to install; later.

**What the form keeps.** (a) *(picked)* The **Модули** text stays the one source: a lesson is a line indented under its
module, with its length and link on the line; the person edits it as text, the existing marks and goals keep working.
(b) A table of modules and lessons: a second editor for the same list, and the paste would need to fill it too.

**How the pace reaches the plan.** (a) *(picked)* Each session's length is the page's at the pace, and the session is
`paced`, the flag catch-up's «Дать занятиям реальное время» already sets, so `paceForecast` multiplies it by 1 and the
range draws around it. (b) Keep the page's lengths and let the forecast correct the dates: D11 says the pace corrects
*lengths*, and the plan would keep a week the person cannot hold. (c) A pace stored on the course: a new field on the
calendar and a second rule in the forecast for what `paced` already says per session.

**How lessons pack.** (a) *(picked)* Within one module, in order, into as few one-hour sessions as fit, the lessons
spread evenly across them. (b) Greedy, an hour at a time: a 62-minute module becomes 60 + 2 minutes. (c) Across
modules: fewer sessions for tiny modules, but a session with two modules has two titles, two goals and two links, and
the brief shows one.

## The design

### Sites and pages (`plan-domain/src/intake/providers.ts`)

`INTAKE_PROVIDERS`, one entry per provider: an id, its name as people say it, its hosts, the page addresses it reads,
and `terms`: the address of the terms read, the day, and the sentence that decides. `KNOWN_REFUSALS` lists the six
whose terms forbid it, with the same record, so the refusal can name the reason.

| Provider | Address taken | What is read | Lengths |
|---|---|---|---|
| DeepLearning.AI | `learn.deeplearning.ai/courses/<slug>…`; `www.deeplearning.ai/short-courses/<slug>` and `/courses/<slug>` become the first | the page's `__NEXT_DATA__`, query `course.getCourseBySlug`: `listing` (modules in order), `lessons` (`name`, `type`, `time` in s, `optional`) | every lesson, all the work (a quiz counts its 10 min) |
| Hugging Face Learn | `huggingface.co/learn/<course>…` | `data-target="SideMenu"` props: chapters and sections with their links; the rate sentence on that page, else on the first section of the first two chapters | none; a stated rate |
| Microsoft Learn | `learn.microsoft.com/<locale>/training/paths/<slug>` | the Catalog API only, never the page: `type=learningPaths` (the path by its address), `type=modules&uid=…`, `type=units&uid=…`, in the page's locale | every unit and module |
| Google Skills | `www.skills.google/course_templates/<n>`, `/paths/<n>`, `/paths/<n>/course_templates/<m>` | Course JSON-LD (`name`, `courseWorkload`, a path's `hasPart`); `<ql-contents-menu modules='…'>` (modules, activities with `type`, `title`, `href`) | the course's total only |

Kinds: a quiz (`quiz` type, a «Knowledge check» or «Module assessment» unit, a section marked `quiz`) is `quiz`; a
Google `lab` is `lab`; a credential, a `paid_reading_material` marked optional and any `optional` lesson are left out;
everything else is study. A Microsoft module's link loses its `?WT.mc_id=` tracking.

### Robots (`plan-domain/src/intake/robots.ts`)

`robotsAllow(text, url, agent)`: RFC 9309. The group for the token `learning-curve`, else `*`; the longest matching
`Allow`/`Disallow` wins, `Allow` on a tie; `*` and `$` in paths. Read per host before the first page of that host.
A 4xx answer allows everything (RFC 9309 §2.3.1.3); a 5xx, a time-out or no answer disallows everything (§2.3.1.4).

### The draft (`plan-domain/src/intake/draft.ts`)

```ts
interface CourseDraft {
  provider: IntakeProviderId          // 'deeplearning-ai' | 'hugging-face' | 'microsoft-learn' | 'google-skills'
  source: 'page-data' | 'catalog' | 'json-ld'
  link: string                        // the course page, as the person pasted it, tracking removed
  name: string | null
  modules: DraftModule[]
  totalMinutes: number | null         // the course's own total, when it states one
  shared: boolean                     // module lengths are the total shared by lessons, not the page's own
  rate: { quote: string; hours: number } | null   // a rate in prose: offered, never applied
}
interface DraftModule { title: string; link: string | null; minutes: number | null; lessons: DraftLesson[] }
interface DraftLesson { title: string; link: string | null; minutes: number | null; kind: SessionKind }
```

`draftText(draft, words)` writes the modules as the lines `parseModules` reads, lessons indented, lengths in Russian
units, a lesson's link after its length; `words` are the form's own kind words (`Лаба`, `Тест`). `draftLinks(draft)`
gives each module's link by title, for W7's **Ссылка** fields. A reader is a step function
`readCourse(address, pages)` (the address carries its provider): given the pages fetched so far, it answers the next addresses it needs, a
draft, or `none` with why. Pure: regular expressions and `JSON.parse`, no DOM.

Shared totals: when no module has a length and the course gives a total, each module gets the total in proportion to
its lessons (labs aside, they keep two hours), rounded to 5 min, and `shared` is set.

### Packing and pace (`plan-domain/src/core/course-plan.ts`)

`parseModules` reads two more things: a line indented deeper than the list's first line is a **lesson** of the module
above it, and a line may end in an `http(s)` address, which is its link (a module's own link yields to the one typed in
**Ссылка**). `CourseModule` gains `lessons`. `CourseInput` gains `pace` (real hours per stated hour; 1 by default).

The sessions of a module, `moduleBlocks(module, pace)`:

1. The module's stated length is its own length, else the sum of its lessons when every lesson has one, else none.
2. With none, the module is one session of one hour, as today, not `paced`, all its lessons listed in it.
3. Lessons without a length share what the stated length leaves after the ones with a length, evenly.
4. Each length is multiplied by the pace.
5. A lab lesson is a two-hour block of its own (the lab rule); an exam lesson, and a quiz over an hour, is one sitting
   of whole hours. They end a run of lessons.
6. A study lesson or quiz longer than an hour is one-hour parts of its own, as a module is today.
7. The rest, runs of consecutive short lessons, pack into the fewest one-hour sessions that hold them, the lessons
   spread so the sessions are as even as they can be: the smallest cap from the longest lesson up to 60 min with which
   filling in order still needs no more sessions.

A module without lessons keeps today's rule, at the pace: its length times the pace, rounded up to hours.

Titles: a study session is the module's title, with `(i/n)` over the module's study sessions; a lab `Лаба N: <lesson>`;
a quiz or exam of its own `Тест: <lesson>` / `Экзамен: <lesson>`. Description, in order: `Course:`, `Module:` (W7), the
generated line `<module> (<page length>), часть i из n.`, one line per lesson `<title> (<page length>) <link>`, and
`Done:` (W7). The lengths written are the page's, the session's own is the plan's.

A session whose length came from a stated length is `paced` when the pace is not 1; a module with none, and a lab, are
not.

The pace offered: `newCoursePace(plan, now)` in `insights/forecast.ts`: every course's pool, the one a course with no
logged sessions of its own borrows (`forecastPools(...).of`), as `{ pace, basis: 'all', logged }`, or `{ pace: 1,
basis: 'plan', logged }` below `MIN_LOGGED`.

### The protocol

`NewEvent.paced?: true` ("its length is already the course's real pace, as New course planned it; forecasts take it as
it is"), in `NEW_EVENT`'s schema, `parseNewEvent`, the guide's line on `course.add` and `events.add`, and `add` in
`applyChange`. Nothing else in the update protocol changes: the draft never becomes a `PlanChange`.

### The service and the fetcher

- **Port** `CoursePages` (`plan-service/src/ports/course-pages.ts`): `fetch(url): Promise<FetchedPage>`, where
  `FetchedPage` is `{ kind: 'page', url, type, text }`, `{ kind: 'redirect', url, location }`, `{ kind: 'status',
  url, status }` or `{ kind: 'failed', url, reason: 'timeout' | 'too-large' | 'address' | 'network' }`. It never
  follows a redirect (the use case checks each target against the list and robots), never sends a cookie, and refuses
  anything not `https:` on the default port, with user info, or to a private address, as `failed: 'address'`.
- **Use case** `IntakeService.read(actor, url)` (`services/intake.ts`): `ownPlace` (only the person who can edit the
  plan makes the server fetch); then: parse the address; find its provider or answer the refusal; loop the reader's
  steps, at most 8 pages, each through `allowed(url)`: robots of its host, read once per call through the same port;
  a redirect is followed at most 5 times, each target checked as a new address. Answers `Result<IntakeAnswer,
  PlanFailure>`:

  ```ts
  type IntakeAnswer =
    | { kind: 'draft'; draft: CourseDraft }
    | { kind: 'refused'; reason: 'terms' | 'unknown-site' | 'robots' | 'page'; host: string; provider: string | null; takes?: string }
    | { kind: 'failed'; reason: 'timeout' | 'too-large' | 'unreachable' | 'robots-unreachable' | 'no-course'; host: string }
  ```

  `takes` is the kind of page a provider reads, for a `page` refusal. `too-large` is a page over 5 MB or a course that
  needs more than 8 pages. A robots file is followed through redirects only within the providers' hosts; one that is
  missing (4xx) allows every page, one that cannot be read refuses. A page answering 404 or 410 is `no-course`, any
  other status `unreachable`.

  A malformed address is `invalid` (422), as any bad input.
- **Adapter** `plan-data/src/course-pages`: `node:https` with a `lookup` that refuses loopback, private, link-local,
  shared (100.64/10), multicast, unspecified, ULA and IPv4-mapped forms of them, so the check holds at connect time,
  not just before it; ten seconds; 5 MB counted while reading; `User-Agent: learning-curve/1.0 (course page reader;
  fetches a page only when its learner asks)`; `Accept: text/html, application/json;q=0.9, text/plain;q=0.8`; answers reused ten minutes. A
  transport is injected for tests. `localPorts` wires it.
- **Contract suite** `describeCoursePages` in `./testing`, run by `createMemoryPorts` (pages given as a map) and by the
  adapter over a fake transport serving the recorded fixtures. The fixtures, trimmed to what the readers read, live
  in `@lc/plan-domain/fixtures` (`intakePages`), so the readers' tests, the service's and the adapter's read the same
  bytes; `recordedRead(url)` answers what a read of those bytes gives, for stories.

### The front

- `apps/web/src/server/intake.ts`: `readCourse`, a GET server function with the address as data; no rule.
- The planner gets `abilities.intake?: (url: string) => Promise<IntakeAnswer>`; New course draws its button only
  when it is there (a read-only host, a story without it: no button).
- MCP `read_course({ url })`: the answer, plus the module text and the pace New course would offer. Its description:
  "Reads a course page the planner may read and returns its modules as a draft. It stores nothing: show the person the
  draft; they add the course in New course, or agree to a `course.add` you preview." The guide's New course section
  says the same.

### UX: New course

The link field gains a button. Desktop, before anything:

```
  Ссылка на курс
  [ https://learn.deeplearning.ai/courses/ai-agents-in-langgraph ]  [ Заполнить по ссылке ]
  Попадёт в описание каждого занятия. Читаем страницы DeepLearning.AI, Hugging Face Learn,
  Microsoft Learn и Google Skills — там, где сайт это разрешает.
```

While reading (the button becomes **Отменить**; the fields stay editable; `aria-busy` on **Модули**):

```
  ⟳ Читаю learn.deeplearning.ai…                                        [ Отменить ]
```

Read, into an empty list (name filled only when empty; links go into **Цели модулей**):

```
  Модули
  ┌──────────────────────────────────────────────────────────────────────────────┐
  │AI Agents in LangGraph                                                        │
  │  Introduction — 6 мин                                                        │
  │  Build an Agent from Scratch — 13 мин                                        │
  │  LangGraph Components — 19 мин                                               │
  │  …                                                                           │
  │  Тест: Quiz — 10 мин                                                         │
  └──────────────────────────────────────────────────────────────────────────────┘
  ✓ Из данных страницы learn.deeplearning.ai: 1 модуль, 10 уроков, 1 ч 43 мин.
    Проверьте список: его можно править как текст.
  1 модуль, 10 уроков → 2 занятия · 2 ч
```

Into a list that has text, it asks first, in place, not in a modal:

```
  В списке уже есть модули. Заменить их прочитанными?   [ Заменить ]  [ Оставить мои ]
```

The pace, under the summary, always shown once the list has a length:

```
  Темп  [ ×0,95 ]  по 17 записанным занятиям всех курсов за полгода: час по странице
                   занимает у вас 57 мин. Длины занятий уже учтут его.
```

Below 6 logged sessions:

```
  Темп  [ ×1    ]  по плану: записано 3 занятия, темп появится с 6.
```

The field takes ×0.5 to ×3 in steps of 0.05; a value other than the offered one adds «Вы задали темп сами.».

Partial: a total shared (Google Skills):

```
  ✓ Из данных страницы www.skills.google: 1 модуль, 13 уроков. Длин уроков на странице нет:
    общие 45 мин курса поделены между модулями по числу уроков.
```

Partial: titles and a stated rate (Hugging Face):

```
  ✓ Из данных страницы huggingface.co: 14 модулей, 103 урока. Длин на странице нет.
  Часов на модуль  [ 7 ]   на странице: «approximately 6-8 hours of work per week»
                           [ Вписать в 14 модулей без длины ]
  14 модулей без длительности считаются по 1 ч
```

**Часов на модуль** shows whenever a module lacks a length, with or without a rate; it writes `— 7 ч` into each module
line that has none, as one change of the text (the field's own undo does not see it; the lines can be edited back).

Not allowed, by reason (a `role="status"` line under the field, the link kept, the list untouched):

```
  ⊘ Coursera запрещает программам читать свои страницы (условия сайта).
    Скопируйте список модулей со страницы курса и вставьте ниже.

  ⊘ Условия сайта udemy.com нам неизвестны, поэтому его страницы не читаем.
    Скопируйте список модулей со страницы курса и вставьте ниже.

  ⊘ robots.txt сайта partner.skills.google запрещает читать эту страницу.
    Скопируйте список модулей со страницы курса и вставьте ниже.

  ⊘ С learn.microsoft.com читаем только пути обучения (…/training/paths/…).
    Откройте путь, в который входит модуль, и вставьте его ссылку.
```

Errors:

```
  ⚠ learn.deeplearning.ai не ответил за 10 секунд. Попробуйте ещё раз или вставьте список вручную.
  ⚠ Страница больше 5 МБ или курс длиннее 8 страниц — такие не читаем. Вставьте список вручную.
  ⚠ Не удалось открыть huggingface.co. Попробуйте ещё раз или вставьте список вручную.
  ⚠ robots.txt сайта huggingface.co не прочитался, поэтому страницу не читаем. Попробуйте позже.
  ⚠ На странице не нашлось списка уроков. Вставьте его вручную.
  ⚠ Не получилось прочитать: <причина сервера>.
```

Phone (375 px): the button goes under the field at full width; the result and pace lines wrap; the lesson lines in the
text area scroll inside it as now; nothing scrolls sideways.

```
  Ссылка на курс
  [ https://learn.deeplearning.ai/cour… ]
  [        Заполнить по ссылке          ]
  ✓ Из данных страницы
    learn.deeplearning.ai: 1 модуль,
    10 уроков, 1 ч 43 мин.
```

The preview (**Что добавится**) lists the packed sessions as today; nothing else in it changes.

Keyboard: the button is a button in the tab order after the link; Enter in the link field still submits nothing new;
Esc while reading cancels the read (the dialog's Esc closes it only when no read runs). The result line is
`role="status"`, so a screen reader hears it once.

### Rules (`docs/specs/intake.md`, prefix IN)

A new spec: sites and robots, the fetcher's guards, the draft into the form, packing, the pace, agents. Each rule is
written `planned` first and moves to `holds` with its pin as it lands.

## Left to the builder

- The exact Tailwind of the result and pace lines, within the form's `FIELD` and warning shapes.
- Whether the pace field is a number input or a stepper (a number input: it is one value).
- The trimmed fixtures' exact cut, as long as each test reads real page bytes.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| Call | Cost if wrong |
|---|---|
| Four providers, from the research's option (a); Pluralsight, fast.ai, Kaggle and Udemy stay off because nobody read terms that allow it | A course on those sites is pasted by hand; adding one is a list entry, a reader and a fixture |
| Robots is read live for every address, even on the four, and a robots file that does not answer refuses the read | A flaky robots server blocks a read the terms would allow; the person pastes |
| Microsoft Learn is read only through the Catalog API, never its HTML, so only learning paths are taken (a module's uid is not in its address, and the catalog of all modules is 6 MB) | A single Microsoft module is pasted by hand or read through its path |
| A Google Skills path is one course with a module per part and its total shared by parts; the parts are not read | A path's lengths are an even share, said in the result line, until I8 reads each part |
| A lesson is an indented line in the **Модули** text, its link at the end of the line | A paste whose lines are indented unevenly may nest lines; the result shows the counts, and the text can be fixed |
| Lessons pack within a module only; a module of 3 minutes is still an hour | Tiny modules take an hour each (LinkedIn-like courses); deleting a module's line moves its lessons into the module above |
| Lesson lengths in a description are the page's, the session's length is the plan's | A reader sees 13 + 19 min in an hour's session at ×0.95; the pace line says why |
| Labs keep their two-hour block and are not paced | A lab of 30 min on the page still takes two hours |
| The pace applies to any length in the form, pasted or read; every session from a stated length keeps its `stated` minutes, even at ×1, and the pool and forecast measure against them | A session resized by hand is still forecast by its stated minutes; a catch-up's paced session keeps none and is measured by its hours as before |
| Optional lessons (DeepLearning.AI's `optional`, Google's credential) are left out | An optional reading the person wanted is typed back |
| `read_course` is an MCP tool that only reads | An agent could still preview and, with the person's yes, apply a `course.add` built from it, as with any update |
| A read needs the person who can edit the plan (`ownPlace`), as New course does | A reader of a shared plan cannot try the button; they cannot add a course either |
| Robots files follow redirects only within the providers' hosts | A provider that moves robots.txt to a CDN host answers «robots.txt не прочитался» until the list names that host |
| A robots file does not count toward the 8 pages; a failed fetch is not reused, an answer (a 404 too) is reused ten minutes | A course on several hosts costs a robots fetch each; a page fixed within ten minutes still reads as before |
| A page answering 404 or 410 is «no course», any other status «could not open» | A page behind a 403 says it could not be opened rather than that it is not allowed |
| A host whose name resolves to any non-public address is refused, even when its other addresses are public | A site with a mixed DNS answer cannot be read; the person pastes |
| Microsoft Learn units are asked of the catalog twenty at a time (thirty answer 400); exercises count as study | A path of more than about 120 units needs more than 8 pages and is refused as too large |
| Hugging Face's «Setup» and «Course Events» chapters stay modules | Two lines the person deletes |
| The read is a GET server function, as reads are, and needs the plan's owner | A prefetch of that address would read a page; nothing in this app prefetches server functions |
| The module summary under the list takes focus (tab stop) so a long course scrolls by keyboard | One more tab stop in the form |
| The link row stacks below 701 px (`md`, the theme has no `sm`) | Between 640 and 700 px the button sits under the field |

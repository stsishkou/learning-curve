# Course intake research: what course pages expose, and how a URL becomes a course

Fetched 2026-12-05, before 06:45 UTC (09:45 Europe/Minsk), against the repository at `091ac0b` (`develop`, read from
`.git/HEAD` and `.git/refs/heads/develop`). It answers the gap named in `docs/competitive-landscape-research.md` §4:
"course intake that is easy for any course", which that note sized "M (with a model)". Nobody had checked what the
course pages themselves carry. This note did, for 14 providers, by reading each page's HTML source.

Legend:

- **(d)** read on the page that owns the claim. Unlike the earlier notes, pages here were read as raw HTML with `curl`
  and parsed with a script, not through a summarising fetch, so quotes are verbatim from the page source.
- **(s)** seen only in a search-result snippet. No claim in this note has that mark: no web search was run.
- **(k)** my general knowledge, not re-verified here. Treat it as a lead, not a fact.
- **(c)** read in this repository at `091ac0b`.
- **computed**: arithmetic on numbers marked (d) or (c).
- Matrix cells: **Y** the page carries it in a machine-readable form, **P** partly, **N** not in what a server receives,
  **–** could not be read.

## 1. Short answer

1. **Most course pages carry their structure; a model is not the first tool.** Of the 15 sites of 14 providers (Google
   Skills has a public and a partner site), five give module titles and lengths deterministically: Coursera
   (schema.org `syllabusSections` with `timeRequired` per week, and every item with its length in the page's Apollo
   state), Microsoft Learn (a documented, keyless Catalog API with
   `duration_in_minutes` per module), DeepLearning.AI (lessons with seconds in the learning app's `__NEXT_DATA__`),
   LinkedIn Learning (a `Syllabus` per video with its length) and Pluralsight (a server-rendered table of contents with
   lengths). Seven give titles and order, with lengths at most as a course total or a sentence. Three give a server
   nothing: Udemy answers with a Cloudflare challenge (HTTP 403), AWS Skill Builder and Kaggle Learn send an empty
   script shell. All (d).
2. **schema.org `Course` JSON-LD is on 6 of the 13 providers that answered** (Coursera, edX, DeepLearning.AI,
   LinkedIn Learning, Codecademy, Google Skills). Only Coursera and LinkedIn fill `syllabusSections` the way the
   standard means it. DeepLearning.AI puts topic tags there ("AI Frameworks", "Agents"), Codecademy says
   `"timeRequired":"PT0H"`, and Google Skills gives a five-lab skill-badge course `"courseWorkload":"PT30M"` (d). A
   reader must show where a number came from and let the person correct it.
3. **The reason providers published that data has gone.** Google's Course Info rich result asked for `courseWorkload`
   ("the total time to watch all videos and complete all assignments and exams") and recommended `syllabusSections`
   with a `timeRequired` per module (archived page, d). Google announced on 12 Jun 2025 that Course Info would be
   phased out, and removed its documentation on 9 Sep 2025 (d). What remains, the Course list result, requires only
   `name` and `description` (d). The module data is a legacy that may decay, so every reader needs saved fixtures and a
   graceful "titles only" result.
4. **The owner's own providers are the weak case.** The owner's four Google paths are on `partner.skills.google`
   (c), whose `robots.txt` is `User-agent: * Disallow: /` (d), and whose signed-out page lists the four activities'
   titles and descriptions with no type and no length (d). The pasted, signed-in path that `parseModules` reads today
   (c) stays the better source there. Hugging Face, the owner's other provider, gives every chapter and section title
   in order (`SideMenu` props, d) and a length only as prose: "approximately 6-8 hours of work per week", one chapter a
   week (d).
5. **Granularity matters more than parsing.** `moduleHours` rounds every module up to a whole hour (c). LinkedIn's 22
   videos (62 min in all) would become 22 one-hour sessions, and DeepLearning.AI's 11 lessons (107 min) 11 sessions
   (computed). Fine-grained sources must be packed into sessions; coarse ones (Coursera weeks of 7–16 h) fit as they
   are. Lengths also mean different things: LinkedIn and Pluralsight count video only, while Coursera's week 1 totals
   7 h 05 min of which 2 h 27 min is lecture (d), 2.9 times as much (computed).
6. **It fits the architecture as one port, pure readers and one new ability.** A `CourseSource` port in
   `plan-service` with a fetching adapter in `plan-data`; readers in a new `plan-domain` area that turn page text into
   the `CourseModule[]` that `parseModules` already returns (c); a server function; an `intake` ability that the New
   course dialog uses to fill **Модули** with lines it already parses. The model is a second, optional reader behind
   the same draft, on the learner's own key, at about $0.001–0.04 per course (computed from prices in the market note).
7. **Robots and terms differ by provider, and a few forbid automated access outright.** LinkedIn's `robots.txt`
   disallows everything and its agreement forbids scraping; Coursera, edX, Codecademy, freeCodeCamp and the AWS site
   terms forbid scraping or automated access in general words, though their `robots.txt` allows the course pages;
   DeepLearning.AI, Hugging Face and Microsoft Learn's documented API have no such clause in what was read (all d). A
   reader that runs in the person's own tab (a bookmarklet, I7) or a paste avoids a server fetch altogether.

## 2. What each provider's page exposes (question 1)

One AI/ML course per provider, fetched signed out, once with a desktop Chrome user agent and, for seven providers,
again with the user agent `node` (Udemy, also tried, refused both). Every provider that answered the first served the
same structured data to the second (d). The owner's own courses come from `partner.skills.google` and
`huggingface.co/learn/llm-course` (c, `packages/plan-content/src/content.ts`).

### 2.1 The matrix

| Provider | Page read | Course JSON-LD | Embedded state or API | Titles, order | Lengths | Kinds | Deterministic? |
|---|---|---|---|---|---|---|---|
| **Google Skills** (public) | `course_templates/536`, `/759`, `paths/2150` | Y: `courseWorkload`, `educationalLevel`, `teaches`; a path has `hasPart` (12 `Course` items with `url`) | `<ql-contents-menu modules='…'>`: modules, activities with `type`, `title`, `href`; `"duration":null` signed out | Y | P: course total only (`PT45M`; path `P1DT7H26M19S`) | Y: `video`, `quiz`, `lab`, `credential` | **Partly**: per course yes, per activity no |
| **Google Skills for Partners** | `paths/3581` (owner's) | N | Same element: titles and descriptions only, no `type`, no `href`, no length | Y | N | N (descriptions say "In this lab") | **Partly**: titles only |
| **Coursera** | `learn/machine-learning` | Y: `syllabusSections` (3, each `timeRequired`), `hasCourseInstance.courseWorkload`, `educationalLevel`, `coursePrerequisites` | `window.__APOLLO_STATE__`: 3 `DescriptionPage_WeeklyMaterial` with `totalDuration`, 75 items with `duration` and `typeName` | Y | Y | Y: `LECTURE`, `ASSIGNMENT`, `UNGRADED_LAB`, `PROGRAMMING_ASSIGNMENT`… | **Yes** |
| **edX** | HarvardX CS50 AI | Y: `timeRequired` `P7W`, `courseSchedule` (`PT20H` weekly × 7), `courseCode` | `self.__next_f` stream: `minEffort` 10, `maxEffort` 30, `weeksToComplete` 7, `"syllabusHtml":""` | N (syllabus is free HTML when present; empty here) | P: weeks and hours a week | N | **Partly**: totals only |
| **Udemy** | `course/machinelearning` | – | – | – | – | – | **No**: HTTP 403 "Just a moment..." for both user agents |
| **DeepLearning.AI** | `short-courses/ai-agents-in-langgraph` and the `learn.` app | Y: `courseWorkload` `PT1H`; `syllabusSections` holds 7 topic tags with no length | `learn.`: `__NEXT_DATA__` tRPC state: 11 `lessons` with `name`, `type`, `time` (s), `totalDurationSeconds` 6444 | Y | Y | Y: `video`, `video_notebook`, `quiz`, `paid_reading_material` | **Yes** (undocumented shape) |
| **Hugging Face Learn** | `llm-course/chapter1/1`, `agents-course/unit0/introduction` | N | `data-target="SideMenu" data-props`: 14 chapters, 103 sections, `"quiz":1` on the exams | Y | P: prose, "6-8 hours of work per week" per chapter | P: quiz flag | **Partly** |
| **AWS Skill Builder** | `skillbuilder.aws/learn`, `/generative-ai`, sitemap | N | N: a 2 KB script shell; the sitemap lists no course page | N | N | N | **No** |
| **Microsoft Learn** | path `get-started-ai-apps-agents` | N | Y: Catalog API, `learningPaths` and `modules` by `uid`: `duration_in_minutes`, `units`, `levels` | Y | Y | N (units only) | **Yes** (documented API) |
| **LinkedIn Learning** | Intro to Prompt Engineering | Y: `timeRequired` `PT1H3M29S`, `courseWorkload`, 22 `syllabusSections` with `timeRequired`, `hasPart` (5 chapters of `VideoObject` with `duration`, `isAccessibleForFree`) | – | Y | Y (video only) | N | **Yes**, but robots and terms forbid it (§6) |
| **Codecademy** | `learn/intro-to-generative-ai` | Y, wrong: `"timeRequired":"PT0H"`, one `Syllabus` | `__NEXT_DATA__`: `track.modules[].contentItems` with `type`; `metrics.medianDurationHours` 0.44 | Y | P: median hours of learners, course level | Y: `lesson`, `article`, `project`, `quiz` | **Partly** |
| **freeCodeCamp** | `learn/machine-learning-with-python/` | N (HTML is an empty Gatsby shell) | Gatsby `page-data.json`: 41 challenges with `title`, `block`, `order`, `challengeType` | Y | N | P (`challengeType`, project block) | **Partly** |
| **Pluralsight** | `courses/transformers-llms` (marked `retired`) | N | Server HTML: `<meta name="duration" content="32m">`; a table of contents with module and clip lengths | Y | Y (video only) | N | **Yes** (HTML, not a standard) |
| **fast.ai** | `course.fast.ai` | N | Quarto sidebar: lessons 1–8, Part 2 lessons 9–25 | Y | P: prose, "each lesson is around 90 minutes long" | N | **Partly** |
| **Kaggle Learn** | `learn/intro-to-machine-learning` | N | N: 5.7 KB shell, 50 characters of text | N | N | N | **No** |

#### Tally (computed)

- **Yes** (titles and lengths): Coursera, DeepLearning.AI, Microsoft Learn, LinkedIn Learning, Pluralsight. 5.
- **Partly**: Google Skills, Google Skills for Partners, edX, Hugging Face, Codecademy, freeCodeCamp, fast.ai. 7.
- **No**: Udemy, AWS Skill Builder, Kaggle Learn. 3 (counting the two Google sites separately: 15 rows).

### 2.2 Provider by provider

**Google Skills, public catalog** (d). The course page carries one JSON-LD block:
`"hasCourseInstance":[{"@type":"CourseInstance","courseMode":"Online","courseWorkload":"PT45M"}]`. The outline is
HTML-escaped JSON in an attribute of a custom element, `<ql-contents-menu modules='[…]'>`, with
`"activityCount":14` and activities such as `{"href":"/course_templates/536/video/645344","duration":null,"title":"Where
Generative AI Fits in the AI and ML Landscape","type":"video"}`. Course 759 lists five activities of `"type":"lab"` and
a `credential`, while its JSON-LD says `"courseWorkload":"PT30M"`: half an hour for five labs. A path page
(`paths/2150`) has `"courseWorkload":"P1DT7H26M19S"` (31 h 26 min) and `hasPart` with 12 `Course` entries, each with a
`url`, so one fetch per part gives a length per course. A lab page (`/focuses/71935`) redirects to sign-in. `robots.txt`
disallows `/api/` and the lab start and stop paths, not `/course_templates/` or `/paths/`.

**Google Skills for Partners** (d). `www.skills.google/paths/3581` redirects to the home page; the path exists only on
`partner.skills.google`. There, no JSON-LD. The same `ql-contents-menu` holds four activities like
`{"id":215323,"href":null,"description":"In this lab, you will learn to use Gemini Enterprise's built-in Deep Research
agents. …","title":"Explore the Deep Research Agent", …}`. The visible text says "4 activities" and "Last updated 4
days". No length, no type. `robots.txt`: `User-agent: * Disallow: /` and `User-agent: QwiklabsHermes Allow: /`.

**Coursera** (d). JSON-LD `Course` with `"syllabusSections":[{"@type":"Syllabus","name":"Week 1: Introduction to
Machine Learning","description":"Welcome to the Machine Learning Specialization! …","timeRequired":"PT7H4M54S"}, …]`
(weeks of 7 h 05 min, 9 h 51 min and 16 h 24 min) and `"courseWorkload":"PT33H19M51S"`, which is their sum (computed).
`window.__APOLLO_STATE__` holds each week as `DescriptionPage_WeeklyMaterial` with `lectures`, `assessments`,
`supplements`, `"totalDuration":"PT7H4M54S"` and `"totalLectureDuration":"PT2H26M54S"`, and 75 items such as
`{"duration":"PT2M44S","name":"Welcome to machine learning!","slug":"welcome-to-machine-learning","typeName":"LECTURE"}`:
42 lectures, 18 ungraded labs, 9 assignments, 3 supplements, 2 programming assignments, 1 app item. The public
`api.coursera.org/api/courses.v1` still answers without a key (`"workload":"At the rate of 5 hours a week, it typically
takes 3 weeks to complete this course."`), but `api.coursera.org/robots.txt` disallows `/api/`. Coursera also serves an
`llms.txt` that says "The pages below are public and require no login" and names `/learn/<slug>` as the course
pattern.

**edX** (d). JSON-LD `Course` with `"timeRequired":"P7W"` and a `CourseInstance` whose `courseSchedule` is
`{"duration":"PT20H","repeatFrequency":"Weekly","repeatCount":7, …}`. The React Server Components stream carries
`"minEffort":10,"maxEffort":30` and `"weeksToComplete":7`, and `"syllabusHtml":""`. So a range of 70–210 hours (computed)
and no module list for this course. Where `syllabusHtml` is filled it is free HTML (k), a case for the model.

**Udemy** (d). Both the course page and `robots.txt` answered HTTP 403 with `<title>Just a moment...</title>` and a
Cloudflare challenge script, for the Chrome and the `node` user agents. Nothing about the course could be read. That
Udemy pages carry Course JSON-LD in a browser is (k), not checked.

**DeepLearning.AI** (d). The marketing page (`www.deeplearning.ai/courses/ai-agents-in-langgraph`) has JSON-LD with
`"courseWorkload":"PT1H"` and no lessons. The learning app (`learn.deeplearning.ai/courses/…`, redirected to its first
lesson) has JSON-LD whose `syllabusSections` are seven `Syllabus` items named "AI Frameworks", "Agents", "Chatbots",
"Document Processing", "GenAI Applications", "Generative Models", "Search and Retrieval": topic tags, without
`timeRequired`. Its `__NEXT_DATA__` holds a tRPC query `["course","getCourseBySlug"]` whose data has
`"totalDurationSeconds":6444` and 11 lessons such as `{"index":1,"name":"Introduction","type":"video","time":364, …}`
and `{"index":10,"name":"Quiz","type":"quiz","time":600}`. Their times sum to 6,444 s, 107 min (computed).

**Hugging Face Learn** (d). No JSON-LD. A Svelte component's props, `data-target="SideMenu" data-props="{…}"`, hold
`"chapters":[{"title":"0. Setup","sections":[{"title":"Introduction","id":"chapter0/1","url":"/learn/llm-course/chapter0/1"}]}, …]`:
14 chapters (the last is "Course Events") and 103 sections, with `"quiz":1` on "Certification exam". The text of the
first page says "Each chapter in this course is designed to be completed in 1 week, with approximately 6-8 hours of work
per week". The agents course says "approximately 3-4 hours of work per week". `robots.txt`: `Allow: /`.

**AWS Skill Builder** (d). `skillbuilder.aws/learn` and `/generative-ai` return a 2 KB HTML shell whose only content is
a script and a CSP header; the Open Graph title is "Home - AWS Skill Builder". The sitemap lists `/`, `/getstarted`,
`/exam-prep/…`, `/generative-ai`, and no course page. The old host `explore.skillbuilder.aws` redirects to the new one.

**Microsoft Learn** (d). The path page has no JSON-LD but names itself: `<meta name="uid"
content="learn.wwl.get-started-ai-apps-agents">`, `<meta name="ms.topic" content="learning-path">`. The Catalog API
answers `GET /api/catalog/?type=learningPaths&uid=…` with `"duration_in_minutes": 389` and the ordered `modules`
uids, and `GET /api/catalog/?type=modules&uid=<8 uids>` with each module's `title`, `duration_in_minutes` (38 to 58)
and `units`. The eight modules sum to 389 (computed). The documentation says "There's no authentication required to
access the Microsoft Learn Catalog API" and that it "is publicly available and offered under the term of the Microsoft
APIs Terms of Use".

**LinkedIn Learning** (d). JSON-LD `Course` with `"timeRequired":"PT1H3M29S"`, 22 `syllabusSections` such as
`{"name":"What is prompt engineering?","timeRequired":"PT1M12S", …}`, and `hasPart` as five arrays of `VideoObject`
whose names end in the chapter (" - 1. Text Generation") and carry `duration` and `isAccessibleForFree`. Chapters run
5.8, 24.7, 11.9, 17.1 and 2.5 min (computed). The page was served to a signed-out client.

**Codecademy** (d). JSON-LD `Course` with `"timeRequired":"PT0H"`, `"courseWorkload":"PT0H"` and one `Syllabus` named
after the course. `__NEXT_DATA__` holds `track.modules[0].contentItems` typed `lesson`, `article`, `project`, `quiz`,
`informational`, `"durationInfo":{"isMetricDerived":true,"finalizedHours":0}`, and in its Apollo state
`"medianDurationHours":0.44`: a length measured from learners, at course level only.

**freeCodeCamp** (d). The HTML is a Gatsby shell with a spinner. Gatsby's own data file,
`/page-data/learn/machine-learning-with-python/page-data.json`, lists 41 challenges with `title`, `block`
(`tensorflow` 32, `how-neural-networks-work` 4, `machine-learning-with-python-projects` 5), `order` and
`challengeType`. No length.

**Pluralsight** (d). No JSON-LD. The head has `<meta name="duration" content="32m"/>` and `<meta name="retired"
content="true"/>` (the course chosen is retired). The body has a server-rendered "Table of contents": "Foundations of
Transformers and LLMs" 17m, with clips "Introduction to LLMs | 3m 40s", "Evolution of NLP | 4m 15s" …, then "Hands-on
with Transformer Models" 15m. Readable with an HTML parser keyed on class names (`course-toc-accordion`, `toc-item`).

**fast.ai** (d). No JSON-LD and no `robots.txt` (404). The Quarto sidebar lists "1: Getting started" to "8:
Convolutions (CNNs)" and, under Part 2, "9: Stable Diffusion" to "25: Latent diffusion". The text says "There are 9
lessons, and each lesson is around 90 minutes long".

**Kaggle Learn** (d). A 5.7 KB shell; the title "Learn Intro to Machine Learning Tutorials | Kaggle" and an
`og:description` are all a server gets. `robots.txt` answers 404 with an HTML page.

### 2.3 What these numbers would become in the plan (computed)

`moduleHours` gives a lab 2 h and any other module `max(1, ceil(minutes / 60))` hours, and one hour when the length is
missing (c, `course-plan.ts`).

| Source | Taken as modules | Real length | Sessions `planCourse` would make |
|---|---|---|---|
| Coursera, weeks | 3 | 33 h 20 min | 8 + 10 + 17 = 35 h (close) |
| Coursera, items | 75 | 33 h 20 min | 75 h, or 95 h if the 20 lab items (18 ungraded labs, 2 programming assignments) take 2 h each |
| LinkedIn, videos | 22 | 62 min | 22 h |
| LinkedIn, chapters | 5 | 62 min | 5 h |
| DeepLearning.AI, lessons | 11 | 107 min | 11 h |
| Microsoft Learn, modules | 8 | 389 min (6 h 29 min) | 8 h |
| Google Skills path 2150, courses | 12 | 31 h 26 min | depends on each part's own `courseWorkload` |

Two lessons follow. Small items must be packed into sessions of about an hour before they become modules (I3). And a
length is "video" (LinkedIn, Pluralsight, Coursera's `totalLectureDuration`) or "everything" (Coursera's
`totalDuration`, Microsoft's `duration_in_minutes`, DeepLearning.AI's lesson times, which include a 600 s quiz). Week 1
of the Coursera course is 2 h 27 min of lecture in 7 h 05 min of work, 2.9 times as much.

#### Conclusion

Course pages are far more readable than the market note assumed. A deterministic reader covers five providers fully
and seven partly, and three are out of a server's reach whatever it does. The standard part (JSON-LD) is the least
reliable: two providers fill it as meant, three fill it wrong. The provider-specific parts (Apollo state, `__NEXT_DATA__`,
a custom element's attribute, Gatsby data, an HTML table of contents) are richer and undocumented, so each reader
needs a fixture and a fallback to "titles only". For the owner, the paste of a signed-in Google path stays the best
source, and Hugging Face gives titles in order with one rate to confirm.

## 3. The standards (question 2)

### 3.1 schema.org

- **`Course`** has `syllabusSections` (expects `Syllabus`), `hasCourseInstance` (`CourseInstance`), `numberOfCredits`,
  `coursePrerequisites`, `courseCode`, `educationalCredentialAwarded`, `financialAidEligible`,
  `totalHistoricalEnrollment`, and from `CreativeWork` `timeRequired` (`Duration`: "Approximate or typical time it
  usually takes to work with or through the content of this work") (d).
- **`Syllabus`** is `Thing > CreativeWork > LearningResource > Syllabus`: "A syllabus that describes the material
  covered in a course, often with several such sections per Course so that a distinct timeRequired can be provided for
  that section of the Course" (d). Used on 1K–10K domains ("Google - August 2026") (d).
- **`syllabusSections`**: "Indicates (typically several) Syllabus entities that lay out what each section of the
  overall course will cover." Used on 1K–10K domains (d).
- **`courseWorkload`** is on `CourseInstance` and expects **Text**: "The amount of work expected of students taking the
  course, often provided as a figure per week or per month, and may be broken down by type. For example, '2 hours of
  lectures, 1 hour of lab work and 3 hours of independent study per week'." Used on 10K–100K domains (d). So the ISO
  durations that Coursera (`PT33H19M51S`) and Google Skills (`PT45M`) put there are a Google convention (§3.2), not
  the schema's; a reader must accept both an ISO duration and free text.
- **History** (release notes, d): `courseWorkload` came in 3.6 (2019-05-01, "Issue #1909: Added a courseWorkload
  property for use with CourseInstance type"); `Syllabus` and `syllabusSections` in 16.0 (2023-05-16, "introducing
  properties courseLength, totalHistoricalEnrollment, financialAidEligible, and syllabusSections, alongside a
  supporting type, Syllabus"); 17.0 the next day "Removed 'courseLength' and added courseSchedule". The latest release
  listed is 30.1 (2026-09-16); no later release mentions `syllabusSections`, `courseWorkload` or `courseSchedule`.

### 3.2 Google's Course structured data, then and now

- **Course Info** (removed). The archived page of 30 Jun 2025 (d, Wayback Machine) required `name`, `description`,
  `provider`, `offers` (with `category` Free, Partially Free, Subscription or Paid) and `hasCourseInstance`. Each
  `CourseInstance` required `courseMode` and "Only one of courseSchedule or courseWorkload properties is required";
  `courseWorkload` "represents the total time to watch all videos and complete all assignments and exams for the course.
  Use the 8601 duration format." `syllabusSections` was recommended: "Information about the different modules that
  make up the course", each with `name`, `description` and `timeRequired` in ISO 8601. This is exactly the shape
  Coursera and LinkedIn still publish.
- **Its end.** Google's blog, 12 Jun 2025: "we will be phasing out support for a few structured data features", with
  "Course Info" in the list, and "Starting on September 9, these types will be removed from Search Console rich result
  …" (d). The Search Central changelog, 9 Sep 2025: "Removed documentation for the following structured data types:
  course info, estimated salary, learning video, special announcement, and vehicle listing", because "These structured
  data types are no longer shown in Google Search results" (d). The old URL now redirects to that changelog (d).
- **Course list** (current, "Last updated 2026-09-08 UTC", d). Required: `description` ("Display limit of 60
  characters") and `name`; recommended: `provider`; "mark up at least three courses", on detail pages paired with a
  summary `ItemList`, or on one all-in-one page. Nothing about modules or time.

#### Conclusion

The standard supports module lists with lengths (`Syllabus` with `timeRequired`) and a total (`courseWorkload`, loosely
typed as text). Google's requirement, which gave providers a reason to publish both, ended in September 2025; the
remaining Google feature needs only a name and a description. Providers still publish the old shape out of inertia,
so a reader can use it today but must not rely on it staying: JSON-LD is the first reader to try, not the only one.

## 4. How it would fit this codebase (question 3)

### 4.1 What exists (c)

- **The parser.** `parseModules(text)` in `packages/plan-domain/src/core/course-plan.ts` turns pasted text into
  `CourseModule { title, minutes: number | null, kind: SessionKind }`. It reads a Google Skills path copied from its page
  (a title line, then "2 hours 30 minutes"; "Skill badge" before a title makes it a lab) or one module per line
  ("Title — 2h 30m", "Lab: Title — 2h", "Quiz: Title"). `planCourse(plan, input, now)` turns a `CourseInput` into one
  `course.add`, with a session an hour per module, a lab one two-hour block, and the description `Course: <link>` plus
  "title (length), часть i из n".
- **The dialog.** `NewCourseDialog` (`modules/planner/src/features/manage-calendars/ui/`) keeps the module list as text:
  `parseModules(text)` runs on every change, the **Отметить строку** buttons edit the text, and the summary under
  **Модули** counts modules, hours, labs, quizzes, exams and "{count} без длительности считаются по 1 ч". **Ссылка на
  курс** is optional and only "попадёт в описание каждого занятия". **Что добавится** previews the sessions.
- **The pattern for reading the outside world.** `BusyFeedReader` is a port in `plan-service/src/ports/busy.ts`;
  `icalBusyReader` in `plan-data/src/ical` fetches with a 10 s timeout, a 5 MB cap and `redirect: 'follow'`, and
  reuses a result for ten minutes; the busy service exposes it as a use case; `apps/web/src/server/busy.ts` is a thin
  server function; the planner gets it as `abilities.busy` with a `load` callback. `PlannerAbilities` says "each one the
  host lacks is left out and its controls hide". A module never fetches.
- **The gap a reader would also close.** New course writes only the course link, so the 37 sessions of the current
  Gemini path carry no module link and no goal (`docs/session-loop-research.md` §3, S2).

### 4.2 The seam

```
New course ──▶ abilities.intake(url) ──▶ server fn readCourse ──▶ CourseService.read(actor, url)
                                                                     │  loop: fetch, read, follow ≤ 15
                                                     port CourseSource.fetch(url) ◀── plan-data/course-page
                                                                     │
                                                     plan-domain/intake: readCoursePage(url, page)
                                                       → CourseDraft | { follow: string[] } | null
```

- **Domain: a new area `plan-domain/src/intake`, entry `./intake`, importing `core` only.** It holds pure readers:
  `readCoursePage(url, page)` dispatches on the host to a provider reader and falls back to the generic JSON-LD reader.
  A reader answers a `CourseDraft`, or `{ follow }` when it needs more pages (Microsoft Learn: the Catalog API URL built
  from `<meta name="uid">`; a Google Skills path: its `hasPart` URLs), or `null`. Every reader is regular expressions and
  `JSON.parse` over text, so the domain stays free of a DOM. Keeping readers in the domain, not in `plan-data`, lets the
  dialog run the same code on a pasted page source or a bookmarklet's payload (I7), and lets `apps/mcp` reuse it.

  ```ts
  /** What a course page says about itself, before the person edits it */
  export interface CourseDraft {
    name: string | null
    /** The page's canonical address */
    link: string
    /** Where the modules came from, shown to the person: 'json-ld', 'page-state', 'catalog-api', 'html' or 'model' */
    source: DraftSource
    modules: DraftModule[]
    /** The course's own total when it gives one, for a check against the modules' sum */
    totalMinutes: number | null
    /** Whether the lengths count video only (LinkedIn, Pluralsight) or all the work (Coursera, Microsoft Learn) */
    lengths: 'all-work' | 'video' | 'unknown'
    /** A rate the page states in prose, such as "6-8 hours of work per week" a chapter: offered, never applied */
    statedRate: string | null
  }
  export interface DraftModule extends CourseModule {
    url?: string | undefined
    goal?: string | undefined
    /** The chapter or week an item belongs to, for packing (I3) */
    group?: string | undefined
  }
  ```

  Two more pure functions: `packLessons(draft, minutes)` (I3) and `draftLines(draft)`, which writes the modules as the
  lines `parseModules` already reads ("Title — 1h 30m", "Lab: Title — 2h"). The draft never becomes a `PlanChange`; it
  only fills the form, so the update protocol, its schema and `parseChange` do not change.
- **Service: a port and a use case.** `CourseSource.fetch(url): Promise<{ url: string; type: string; text: string }>`
  in `plan-service/src/ports/`, with a contract suite in `./testing` and an in-memory one in `createMemoryPorts` (a map
  from URL to saved page). `CourseService.read(actor, url)` validates the address, loops fetch → read → follow (at most
  15 follows), and answers `Result<CourseDraft, PlanFailure>` with `invalid` for "not a course page".
- **Infra: `plan-data/src/course-page`**, an adapter like `ical`: GET only, `https:` only, 10 s timeout, 5 MB cap,
  at most 5 redirects, an honest user agent, a ten-minute cache. On a hosted instance it must also refuse private and
  link-local addresses, or keep to an allow-list of provider hosts (§6), since a server fetching a typed URL can be
  aimed at its own network (k). The busy reader already fetches any address the owner sets (c), so the same guard would
  serve both.
- **Front: one thin server function** (`apps/web/src/server/course.ts`, GET with the URL as data) and, if wanted, an
  MCP tool `read_course` that returns the draft, so an agent quotes lengths from the page instead of guessing them.
  The module gets `abilities.intake?: (url: string, signal?: AbortSignal) => Promise<CourseDraft>`; absent, the button
  is not drawn.

### 4.3 The dialog

Names in bold below are proposals; each needs ru, en and es strings in `packages/i18n/messages`.

1. **Ссылка на курс** gets a button beside it, **Заполнить по ссылке**, shown only when the host passes `intake`. It
   does nothing on its own while the person types: a fetch is a deliberate act.
2. **While it loads:** the button turns into a spinner with **Отмена**; a `role="status"` line says **Читаю
   страницу coursera.org…**; every field stays editable; `aria-busy` on the module field.
3. **When it answers:** it fills **Название курса** only if empty, and writes `draftLines(draft)` into **Модули**. If
   the field already has text it asks **Заменить модули?** first. A line under the field names the source:
   **Из данных страницы coursera.org · 3 модуля · 33 ч 20 мин**, or **…из каталога Microsoft Learn**, so the person
   knows how far to trust it. If the modules' sum and `totalMinutes` disagree by more than 10 %, it says so.
4. **A partial result** (titles, no lengths) keeps today's count, "{count} без длительности считаются по 1 ч", and adds
   one field, **Часов на модуль**, that writes a length into every line that lacks one (I4). Where the page stated a
   rate in prose, the field is pre-filled with it and labelled with the quote ("6-8 hours of work per week"). Kinds
   read from the page (`lab`, `quiz`) arrive as the line prefixes the **Отметить строку** buttons already write, so the
   person corrects them with the same buttons.
5. **A failure** says what to do next, by cause: the site refused a program (Udemy's 403) or sent an empty shell
   (Kaggle, AWS): **Сайт не отдаёт курс программе. Скопируйте список модулей со страницы и вставьте сюда.** Where the
   host has a model key (I6), a second button appears: **Прочитать с моделью**.

Because the text stays the single source of truth, nothing after the fill is new: the preview, the warnings, the budget
check and **Добавить курс** work as today.

#### Conclusion

The seam is the busy-calendar pattern repeated: a port and a fetching adapter on the server, pure readers in the
domain, a thin server function, and an optional ability that the dialog uses. The readers return the shape the dialog
already understands, and the dialog writes their result into its text field, so the whole of `planCourse` and the
preview are reused untouched. The new rules are small: pack short lessons (I3) and fill missing lengths (I4).

## 5. The model fallback (question 4)

### 5.1 When it helps, and when it cannot

- **Helps** where a page has text but no structure: edX's `syllabusHtml` when filled (k), fast.ai's sidebar plus
  "each lesson is around 90 minutes long", Hugging Face's "6-8 hours of work per week" (d), any small provider's
  page.
- **Cannot help** where the server gets no text: Udemy (403), AWS Skill Builder and Kaggle (empty shells) (d). A model
  reads what the fetch returns; for these only a paste or a reader in the person's own tab (I7) works.
- **Not needed** for the five deterministic providers. On the measured pages the visible text is 50 to 15,000
  characters, about 0 to 3,750 tokens at four characters a token (computed from the pages fetched).

### 5.2 The request

Following `docs/llm-integration-research.md` §9.2 (c): the key is read from the server's environment, never sent to
the browser, and the feature is offered only when a key is configured.

- **Input.** System text: "You list the modules of one course from its page, in order. Use only what the page says. A
  length you cannot find is null. Never invent a URL." The page as `<page url="…">…</page>`: visible text with scripts
  and styles removed, cut at 20,000 characters, plus any JSON-LD found (so the model sees partial structure).
- **Output.** The `CourseDraft` shape (§4.2) as a strict JSON Schema, every field required and nullable where it may
  be missing, `kind` an enum of `study`, `lab`, `quiz`, `exam`, sent as the structured-output format (§5 of the LLM
  note). The domain validates it with its own `parseCourseDraft`, like `parseUpdate` for chat answers.
- **Grounding checks, deterministic, after the model.** A module URL is kept only if it occurs in the page text; a
  length is kept only if its number occurs in the text; otherwise it becomes null. Then `source: 'model'` is shown, and
  the person fills the rest with **Часов на модуль**.
- **One retry** on a schema error with the error text, as §9.2 item 4 of the LLM note proposes.

### 5.3 Cost per course (computed)

Prices are those read on 2026-12-05 in `docs/competitive-landscape-research.md` §7.4 (per million tokens, in / out).
Two sizes: a typical page (5,000 tokens in: up to 3,750 of page text plus the instructions and schema; 1,500 out:
about 20 modules) and the market note's own syllabus figure (6,000 in, 3,000 out).

| Model | Price in / out | Typical page | Large page |
|---|---|---|---|
| Claude Haiku 5.5, gpt-6-luna | $0.10 / $0.50 | $0.0013 | $0.0021 |
| Gemini 3.5 Flash-Lite | $0.30 / $2.50 | $0.0053 | $0.0093 |
| Gemini 3.8 Flash until 31 Dec 2026 | $0.75 / $3.75 | $0.0094 | $0.016 |
| gpt-5.4-mini | $0.75 / $4.50 | $0.011 | $0.018 |
| Gemini 3.8 Flash from 1 Jan 2027 | $1.50 / $7.50 | $0.019 | $0.032 |
| Claude Sonnet 5.5, gpt-6.2-sol | $2 / $10 | $0.025 | $0.042 |

Formula: tokens in × price in + tokens out × price out, per token. At one course a month this is cents a year on any
of them.

#### Conclusion

The model is a fallback for a minority of pages, not the intake. Most pages where it would help are those whose text
a server can read but whose structure is missing; for pages a server cannot read at all it is useless. Kept optional
(the learner's key, §9 of the LLM note), validated by schema and by grounding checks against the page text, it costs
at most a few cents per course.

## 6. Terms and robots (question 5)

`robots.txt` was read directly for each host; the terms were read where the page rendered on the server. Quotes are
verbatim. This is a record of what the documents say, not legal advice.

| Provider | `robots.txt` for the course path (d) | Terms on automated access (d unless marked) |
|---|---|---|
| Google Skills (`www.`) | `Disallow: /api/`, `/focuses/*/start`, `/resume`, `/stop`; course and path pages not disallowed | Its `/terms` answered 404. Google's Terms of Service forbid "using automated means to access content from any of our services in violation of the machine-readable instructions on our web pages (for example, robots.txt files that disallow crawling, training, or other activities)". That Google Skills falls under them is (k). |
| Google Skills for Partners | `User-agent: * Disallow: /`; `User-agent: QwiklabsHermes Allow: /` | As above: robots disallows, so the Google terms' clause applies by its own words. |
| Coursera | `Disallow: /api/` (also on `api.coursera.org`); `/learn/` allowed; `ChatGPT-User` gets the same rules as `*`; `Allow: /llms.txt` | "Visit or use our Services for any form of content, data, or text scraping (including but not limited to screen scraping, web harvesting, or web data extracting) through manual, mechanical, or automated means including by the use of bots or other similar software." |
| edX | Course pages allowed; `Crawl-delay: 10` | "access, search, or otherwise use any portion of the Service through the use of any engine, software, tool, agent, device, or mechanism (including spiders, robots, crawlers, and data mining tools) other than the software or search agents provided by edX" |
| Udemy | – : `robots.txt` itself answered 403 with a Cloudflare challenge | – : not read |
| DeepLearning.AI | `www.`: `Allow: /`; `Claude-User`, `ChatGPT-User`, `Perplexity-User` explicitly allowed; `GPTBot`, `ClaudeBot`, `CCBot` disallowed. `learn.`: `Allow: /` | A "limited, personal and revocable right to use the Service for Your personal, non-commercial purposes only"; "You may not use the Website in any manner that … could damage, disable, overburden, or impair it". No clause on automated access found. |
| Hugging Face | `Allow: /` | No clause on automated access found in the terms page read. |
| AWS Skill Builder | `Allow: /` | AWS Site Terms: the licence "does not include … any use of data mining, robots, or similar data gathering and extraction tools". |
| Microsoft Learn | `/training/` and `/api/catalog/` not disallowed | Catalog API "offered under the term of the Microsoft APIs Terms of Use", which forbid to "Scrape, build databases or otherwise create copies of any data accessed or obtained using the Microsoft APIs, except as necessary to enable an intended usage scenario for your Application". |
| LinkedIn Learning | "The use of robots or other automated means to access LinkedIn without the express permission of LinkedIn is strictly prohibited"; `User-agent: * Disallow: /` | "Develop, support or use software, devices, scripts, robots or any other means or processes (such as crawlers, browser plugins and add-ons or any other technology) to scrape or copy the Services" |
| Codecademy | `Disallow: /courses/`; `/learn/` allowed | "(i) copying, distributing, or disclosing any part of the Service in any medium, including without limitation by any automated or non-automated 'scraping'; (ii) using any automated system, including without limitation 'robots,' 'spiders,' 'offline readers,' etc., to access the Service in a manner that sends more request messages to the Codecademy servers than a human can reasonably produce in the same period of time …" |
| freeCodeCamp | `Allow: /` | "You may not automate access to the website, or monitor the website, such as with a web crawler, browser plug-in or add-on, or other computer program that is not a web browser. You may crawl the website to index it for a publicly available search engine." |
| Pluralsight | `/courses/` not disallowed; long list of named bots disallowed | – : the terms page is rendered by script (`legal.pluralsight.com/policies`), not read |
| fast.ai | – : no `robots.txt` (404) | – : no terms page found |
| Kaggle | – : `robots.txt` answered 404 | – : the terms page is rendered by script, not read |

**What `robots.txt` is for** (d). RFC 9309: "Crawlers are automated clients", and "These rules are not a form of access
authorization." Google, for its own fetchers: "User-triggered fetchers are initiated by users to perform a fetching
function", and "Because the fetch was requested by a user, these fetchers generally ignore robots.txt rules."
DeepLearning.AI's file draws the same line, allowing user-triggered agents (`Claude-User`, `ChatGPT-User`) and refusing
training crawlers.

#### Conclusion

A fetch of one page a person pasted is closer to a user-triggered fetch than to a crawl, and `robots.txt` allows the
course pages of every provider that answered except LinkedIn and Google Skills for Partners. The terms are a separate
matter: Coursera, edX, LinkedIn, freeCodeCamp and the AWS site terms forbid automated access in general words, with no
exception for a single personal fetch; Codecademy forbids copying by "scraping", and automated access above a human
rate; DeepLearning.AI, Hugging Face and the Microsoft Learn Catalog API have no such clause in what was read. A reader
that runs in the person's own browser tab on a page they opened, or a paste, involves no automated access by the app at
all.

## 7. What rivals do for intake (question 6)

Not re-checked here; from `docs/competitive-landscape-research.md` (c, whose sources are marked d there):

- **Motion** builds a project with tasks from a typed description, with an AI (§3.1, row C10 "AI project from text").
- **Structured** scans a paper list (§3.1, row C10).
- **MyStudyLife** takes a photo and LMS deadline feeds (§3.3, row C10 "photo, LMS feeds").
- **Taskade's** "Course Finish Plan" app has the learner type lessons with their minutes (§2.6).
- No checked rival reads a course provider's page, and Coursera's integrations are for business customers (§4).

#### Conclusion

Rivals take intake from free text or a photo through a model, or by hand. Reading a provider's own page, structure
first, is not done by any of them, so I1–I4 would be a small, real lead in the pipeline pillar.

## Concepts for learning-curve

Each concept names its surface, its backing, what it replaces, its risk and its size (S an afternoon, M a few days, L a
week or more). Names in bold are UI proposals.

### I1. Fill a course from its address, standards first

**Заполнить по ссылке** beside **Ссылка на курс**. The server fetches the page, reads schema.org JSON-LD
(`syllabusSections`, `timeRequired`, `courseWorkload`, `hasPart`) and, for Microsoft Learn, follows to the Catalog API.
The draft fills **Модули** as lines the parser already reads, with its source named.

| | |
|---|---|
| **Surface** | New course; an MCP tool `read_course` |
| **Backing** | §2: JSON-LD on 6 of 13 providers, used as meant by Coursera and LinkedIn; Microsoft's API documented and keyless; §4: the busy-calendar seam |
| **Replaces** | Typing or pasting the module list for Coursera, Microsoft Learn and public Google Skills pages |
| **Risk** | The data may decay now that Google no longer shows Course Info (§3.2); some of it is wrong (`PT0H`, `PT30M` for five labs); terms of some providers (§6); a server fetching typed URLs needs an address guard when hosted |
| **Size** | M: port, adapter, service, server function, the ability, the dialog states, the JSON-LD and Catalog readers |

### I2. Readers of each provider's page state

Readers for what JSON-LD lacks: Coursera's Apollo items (types and lengths), DeepLearning.AI's lessons, Google Skills'
`ql-contents-menu` (kinds and links), Codecademy's modules, Hugging Face's `SideMenu`, Pluralsight's table of contents,
fast.ai's sidebar, freeCodeCamp's `page-data.json`. Each with a trimmed saved fixture and a fall back to the JSON-LD
reader.

| | |
|---|---|
| **Surface** | Same as I1 |
| **Backing** | §2.2 quotes; the Hugging Face reader serves the owner's own course |
| **Replaces** | Titles-only or total-only results from I1 |
| **Risk** | Undocumented shapes that change without notice; a reader per provider to maintain; fixtures must be trimmed extracts, not whole pages |
| **Size** | S each (one reader, one fixture, one test) |

### I3. Pack short lessons into sessions, and say what a length counts

`packLessons` joins consecutive items of one chapter or week into blocks of about an hour, titled by the chapter, or
"first – last" lesson, so 22 LinkedIn videos become 5 chapters and 11 DeepLearning.AI lessons two sessions. The draft
marks lengths as **video** or **all the work**; the dialog says which.

| | |
|---|---|
| **Surface** | New course: the result line; the module lines |
| **Backing** | §2.3: 62 min → 22 h, 107 min → 11 h under `moduleHours`; Coursera week 1 is 2.9 times its lecture time |
| **Replaces** | One session per item, rounded up to an hour |
| **Risk** | A chosen block size or a video factor is a guess; the owner decides (D2, D3); pace learned from logged time (X9) corrects it later |
| **Size** | S |

### I4. Complete a partial result

**Часов на модуль** writes one length into every line that lacks it. Where the page states a rate in prose ("6-8
hours of work per week", "around 90 minutes"), the field starts with it and quotes it. The silent "считаются по 1 ч"
default becomes a visible choice.

| | |
|---|---|
| **Surface** | New course, under **Модули** |
| **Backing** | §2: seven providers give titles without per-module lengths; Hugging Face and fast.ai state a rate in prose |
| **Replaces** | One hour per module without a length, unseen until the preview |
| **Risk** | Low; a stated rate is a range, so the person picks a number |
| **Size** | S |

### I5. Module links and goals from the page

Readers keep each module's URL (Google Skills `href`, Microsoft module `url`, Hugging Face section `url`, Coursera item
`slug`) and description (Coursera's week text, Google's activity descriptions, Microsoft's `summary`) and pass them into
each session's description: the module link and the goal line that S2 of the session-loop note asks for.

| | |
|---|---|
| **Surface** | New course; the session brief (S1) reads them |
| **Backing** | `docs/session-loop-research.md` S2: 37 sessions of the Gemini path have neither; §2 shows where each provider keeps them |
| **Replaces** | `Course: <link>` as the only link in a new course's sessions |
| **Risk** | Descriptions are marketing text, not a "Готово, когда"; mark them as the module's summary, not a goal |
| **Size** | S, after S2 gives the module list a line format for a URL and a goal |

### I6. Read with a model, on the learner's key

**Прочитать с моделью**, offered only when the server has a key and I1–I2 found titles only or nothing. Page text in,
the `CourseDraft` schema out, then grounding checks: a URL or a length that is not in the page text is dropped.

| | |
|---|---|
| **Surface** | New course, after a partial or failed read |
| **Backing** | §5: $0.001–0.04 a course; `docs/llm-integration-research.md` §9 for the key, §5 for strict schemas |
| **Replaces** | Pasting by hand for pages with text but no structure |
| **Risk** | Useless where the server gets no text (Udemy, AWS, Kaggle); sends the page to a provider, so the UI must say which; invented lengths, held off by the grounding check |
| **Size** | M, sharing the strict-schema and provider work of the LLM note's §10 items 5 and 6 |

### I7. Copy a course from the page you have open

A bookmarklet, **Курс в learning-curve**, runs in the person's own tab: it collects the page's JSON-LD, the known state
blocks and the visible text, and copies a compact JSON to the clipboard. **Модули** recognises that paste and runs the
same domain readers (I1, I2) in the browser.

| | |
|---|---|
| **Surface** | A link to drag to the bookmarks bar, from New course's hint; the **Модули** paste |
| **Backing** | §2: Kaggle, AWS and Udemy send a server nothing, and Google Skills for Partners shows lengths only when signed in (the paste the owner does today, c); §6: no automated access by the app |
| **Replaces** | Selecting and copying the module list by hand |
| **Risk** | Some sites' content security policy blocks bookmarklets (k); the payload must stay small (state blocks such as Coursera's are near 1 MB, so only the needed parts are copied); a bookmarklet is code the person installs |
| **Size** | M |

### I8. A path or a specialization becomes several courses

A Google Skills path (`hasPart`: 12 courses, `P1DT7H26M19S` in all) or a Coursera specialization (k) becomes one
queued course per part instead of one long course, each with its own length.

| | |
|---|---|
| **Surface** | New course: **Добавить как N курсов в очередь**; the queue of C1 |
| **Backing** | §2.2 Google Skills path; `docs/growing-plan-research.md` C1 (a queue of courses without dates) |
| **Replaces** | One course of 31 h made from a path's twelve parts |
| **Risk** | Needs C1's queue first; a path's parts may be optional, which the page does not say |
| **Size** | M, after C1 |

### Ranked table

Ranked by value per size: what makes intake work for most courses first, then what makes its results right, then
what extends it. "Owner" says whether it helps the owner's own two providers.

| Rank | Concept | Size | Depends on | Owner |
|---|---|---|---|---|
| 1 | I1 Fill from the address, standards first | M | — | Partly (public Google pages) |
| 2 | I3 Pack short lessons; video or all work | S | I1 or I2 | — |
| 3 | I4 Complete a partial result | S | — | Yes (Hugging Face: titles plus a stated rate) |
| 4 | I2 Readers of page state | S each | I1 | Yes (the Hugging Face reader) |
| 5 | I5 Module links and goals | S | S2 line format | Yes (S2's gap) |
| 6 | I8 A path becomes several courses | M | C1 | Partly |
| 7 | I7 Copy from the open page | M | I1's domain readers | Yes (signed-in partner paths) |
| 8 | I6 Read with a model | M | LLM note §10 items 5–6 | Rarely |

I1, I3 and I4 together are the smallest version worth shipping: about a week. I4 alone is an afternoon and helps the
owner's next Hugging Face course without any fetch.

### Decisions for the owner

1. **Which providers the server may read.** (a) Only where `robots.txt` allows the course path and the terms read have
   no clause against automated access: DeepLearning.AI, Hugging Face, the Microsoft Learn Catalog API and public
   Google Skills pages (Pluralsight's terms could not be read); (b) every provider whose `robots.txt` allows the path,
   which adds Coursera, edX, Codecademy and Pluralsight, though the first three's terms forbid scraping; (c) any
   address on localhost, an allow-list when hosted. LinkedIn and Google Skills for Partners disallow all crawling in
   `robots.txt`. Whatever the choice, the paste and I7 stay for the rest.
2. **Granularity.** A Coursera week (7–16 h) as one module in parts, as `planCourse` does today, or its items packed
   into one-hour sessions with their own titles?
3. **Video time.** Apply a factor to video-only lengths (LinkedIn, Pluralsight), and which, or keep the page's number
   and let the pace learned from logged sessions correct it?
4. **The model fallback**: build it with I1, or wait until the built-in chat of the LLM note brings the key and the
   strict schemas?
5. **The text field as the single source of truth**: fill **Модули** with lines (recommended: nothing downstream
   changes), or replace it with a table of modules?

## Method and limits

### Method

- **The repository** (c). Read `CLAUDE.md`, `docs/architecture.md`, `packages/plan-domain/src/core/course-plan.ts`,
  `core/kinds.ts`, `modules/planner/src/features/manage-calendars/ui/NewCourseDialog.tsx`, the `PlannerAbilities` in
  `modules/planner/src/pages/planner/ui/PlannerPage.tsx`, `packages/plan-service/src/ports/busy.ts` and `index.ts`,
  `packages/plan-service/src/services/busy.ts`, `packages/plan-data/src/ical/index.ts` and `busy.ts`,
  `apps/web/src/server/busy.ts`, the New course strings in `packages/i18n/messages/ru.json`, the URLs in
  `packages/plan-content/src/content.ts`, `docs/competitive-landscape-research.md` §1, §4, §6, §7.4 and §8,
  `docs/llm-integration-research.md` §9–10, `docs/session-loop-research.md` §3 and S2, `docs/competitive-direction.md`
  and `docs/growing-plan-research.md` (style and C1). No git command was run; the commit was read from `.git`. No
  request was sent to the running app and no MCP tool was called.
- **The web** (d). Every page was fetched with `curl` (GET, signed out, no cookies), saved, and parsed with a Python
  script: JSON-LD blocks walked by `@type`, embedded state found by its marker and decoded with `json`, visible text
  taken by removing scripts, styles and tags. The user agent was a desktop Chrome string; seven course pages were fetched
  again with `node`, as a server-side `fetch` would announce itself, and served the same structured data (Udemy, also
  tried, refused both). No web search and no summarising fetch
  were used; quotes are from the page source.

### URLs fetched

Course pages and data:

- `https://partner.skills.google/paths/3581`, `https://www.skills.google/paths/3581` (redirected to the home page),
  `https://www.skills.google/paths`, `/paths/2150`, `/course_templates/536`, `/course_templates/759`,
  `/focuses/71935` (redirected to sign-in), `https://www.skills.google/sitemap.xml`
- `https://www.coursera.org/learn/machine-learning` (twice),
  `https://api.coursera.org/api/courses.v1?q=slug&slug=machine-learning&fields=workload,description,domainTypes`,
  `https://www.coursera.org/llms.txt`
- `https://www.edx.org/learn/artificial-intelligence/harvard-university-cs50-s-introduction-to-artificial-intelligence-with-python`
  (twice)
- `https://www.udemy.com/course/machinelearning/` (twice, 403)
- `https://www.deeplearning.ai/short-courses/ai-agents-in-langgraph/` (redirected to `/courses/ai-agents-in-langgraph`),
  `https://learn.deeplearning.ai/courses/ai-agents-in-langgraph` (twice; redirected to `/lesson/qyrpc/introduction`)
- `https://huggingface.co/learn/llm-course/chapter1/1`, `https://huggingface.co/learn/agents-course/unit0/introduction`
- `https://skillbuilder.aws/learn`, `https://skillbuilder.aws/generative-ai`, `https://skillbuilder.aws/sitemap.xml`
- `https://learn.microsoft.com/en-us/training/paths/get-started-with-artificial-intelligence-on-azure/` (redirected to
  `/paths/get-started-ai-apps-agents/`), `https://learn.microsoft.com/api/catalog/?type=learningPaths&uid=learn.wwl.get-started-ai-apps-agents`,
  `https://learn.microsoft.com/api/catalog/?type=modules&uid=` with the path's eight module uids,
  `https://learn.microsoft.com/en-us/training/support/catalog-api`,
  `https://learn.microsoft.com/en-us/training/support/catalog-api-developer-reference`
- `https://www.linkedin.com/learning/introduction-to-prompt-engineering-for-generative-ai` (twice; redirected to
  `…-24636124`)
- `https://www.codecademy.com/learn/intro-to-generative-ai` (twice)
- `https://www.freecodecamp.org/learn/machine-learning-with-python/`,
  `https://www.freecodecamp.org/page-data/learn/machine-learning-with-python/page-data.json`
- `https://www.pluralsight.com/courses/transformers-llms` (twice), `https://www.pluralsight.com/sitemap.xml`
- `https://course.fast.ai/`
- `https://www.kaggle.com/learn/intro-to-machine-learning`

`robots.txt` of `www.skills.google`, `partner.skills.google`, `www.coursera.org`, `api.coursera.org`, `www.edx.org`,
`www.udemy.com`, `www.deeplearning.ai`, `learn.deeplearning.ai`, `huggingface.co`, `skillbuilder.aws`,
`explore.skillbuilder.aws` (redirected), `learn.microsoft.com`, `www.linkedin.com`, `www.codecademy.com`,
`www.freecodecamp.org`, `www.pluralsight.com`, `course.fast.ai`, `www.kaggle.com` (twice).

Standards and crawling:

- `https://schema.org/Course`, `/Syllabus`, `/syllabusSections`, `/courseWorkload`, `/CourseInstance`,
  `https://schema.org/docs/releases.html`
- `https://developers.google.com/search/docs/appearance/structured-data/course`,
  `https://developers.google.com/search/docs/appearance/structured-data/course-info` (redirected to
  `https://developers.google.com/search/updates#simplification`),
  `https://developers.google.com/search/blog/2025/06/simplifying-search-results`,
  `https://web.archive.org/web/20250630041356/https://developers.google.com/search/docs/appearance/structured-data/course-info`
- `https://developers.google.com/search/docs/crawling-indexing/google-user-triggered-fetchers` (redirected to
  `https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers`),
  `https://www.rfc-editor.org/rfc/rfc9309.html`

Terms:

- `https://policies.google.com/terms?hl=en`, `https://www.skills.google/terms` (404),
  `https://www.coursera.org/about/terms`, `https://www.edx.org/edx-terms-service`,
  `https://www.deeplearning.ai/terms-of-use/`, `https://huggingface.co/terms-of-service`, `https://aws.amazon.com/terms/`,
  `https://learn.microsoft.com/en-us/legal/microsoft-apis/terms-of-use`, `https://learn.microsoft.com/en-us/legal/termsofuse`,
  `https://www.linkedin.com/legal/user-agreement`, `https://www.codecademy.com/policy` (the privacy policy),
  `https://www.codecademy.com/terms`, `https://www.freecodecamp.org/news/terms-of-service/`,
  `https://www.pluralsight.com/terms` (redirected to `https://legal.pluralsight.com/policies`),
  `https://www.kaggle.com/terms`

### What could not be read

- **Udemy**: every request answered 403 with a Cloudflare challenge, `robots.txt` included. One further request, to an
  API path, was not sent (it was stopped by this session's permission check), and no other way around the challenge was
  tried. Udemy's terms were not read.
- **AWS Skill Builder**: no course page was found; the sitemap lists none and every page is a script shell. A course
  rendered in a browser was not checked.
- **Kaggle Learn**: the course and terms pages are script shells; `robots.txt` is a 404.
- **Pluralsight's terms** (`legal.pluralsight.com`) render by script and were not read.
- **Google Skills' own terms** answered 404; that Google's general terms cover it is (k).
- **Signed-in pages**: nothing was read signed in, so the lengths Google Skills shows to a signed-in learner, and any
  data the providers show only to enrolled learners, are not covered.
- **edX's syllabus field** was empty for the one course read; what it holds when filled is (k).
- **Coursera specializations** were not fetched; I8's claim about them is (k).

### Limits

- One course per provider (two for Google Skills, two for Hugging Face). Another course of the same provider may fill
  the fields differently; the Codecademy and Google Skills workload errors show that values vary course by course.
- The embedded state shapes (Coursera's Apollo cache, DeepLearning.AI's tRPC data, Google's `ql-contents-menu`,
  Codecademy's `__NEXT_DATA__`, Pluralsight's class names) are undocumented and were read on one day. Only the
  Microsoft Learn Catalog API is documented as an interface.
- Token counts are four characters a token, an estimate; the market note warns that Anthropic's newer tokenizer gives
  about 30 % more tokens for the same text. Prices are reused from the market note, not re-read.
- §6 reports what the documents say. Whether a single fetch of a pasted page falls under a given clause is not
  something this note decides.

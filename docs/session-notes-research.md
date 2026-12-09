# Session notes research: where notes live, quick capture on the Mac, and a format to export

Researched 2026-12-09 (Europe/Minsk). A research agent read vendor help pages, specifications and a few reviews with
WebSearch and WebFetch; nothing in the app was changed and no plan data went into a web query. It answers the owner's
ask of 2026-12-09 for a Markdown note on each study session, written during and after it, from the planner and from the
Mac menu bar, in "the most common market approach for being easy import-export". It builds on
[`session-loop-research.md`](session-loop-research.md) §4 (why a note after a session helps, and which prompts), and does
not repeat that science. The design that follows from it is
[`2026-12-09-session-notes-design.md`](superpowers/specs/2026-12-09-session-notes-design.md).

Legend: **(d)** = read on the page that owns the claim; **(s)** = a search snippet or a secondary page only; **(k)** =
knowledge, not re-verified today; **inferred** = a reading of the facts, not a fact.

## 1. Short answer

1. **Notes have left the event's description field.** Google, Outlook and Apple each keep a description field, but in
   three formats (HTML, HTML, plain text), and products that read all three keep fixing how it renders (Fantastical's
   release notes). Products built for notes that grow (Notion Calendar, Amie, Craft, Mem, the Obsidian event-note
   plugins) keep a separate page linked to the event by its id (§2).
2. **Markdown with flat YAML front matter is the format everything imports.** Obsidian, Hugo, Jekyll, Astro, Bear,
   Day One, Craft, and since the 26 releases Apple Notes all read or write it. Keep the properties flat (Obsidian cannot
   nest them) and the body to CommonMark plus the GFM extensions (§4).
3. **Calendars cannot carry the note.** iCalendar's `DESCRIPTION` is plain text; RFC 9073's `STYLED-DESCRIPTION` showed
   no support in Google, Apple or Outlook; `X-ALT-DESC` works in Outlook only. A calendar gets at most a plain digest
   and a link (§4.3).
4. **Quick capture on the Mac is a hotkey, a small panel aimed at the current item, and a line appended under a
   heading.** Things, Drafts, Apple Quick Note and Raycast Notes all open a floating panel from a hotkey; Bear, Obsidian,
   QuickAdd and Drafts append to a target under a heading; App Intents put the same actions into Shortcuts and Spotlight
   (§3).
5. **Ask little, keep sections optional.** Study logs settle on covered / done, tricky / questions, next, resources.
   The evidence in `session-loop-research.md` §4 favours recall in your own words and a ready-to-resume line (§5).

## 2. How products attach notes to events and sessions

| Product | Where the note lives | Format | Structure | Links | Source |
|---|---|---|---|---|---|
| Google Calendar | the event's `description` | HTML: the API says it "Can contain HTML"; the UI has bold, italic, underline, lists, links | none | inline; `attachments` (up to 25, `fileUrl`); app data in `extendedProperties` | (d) [Events API][g-events]; Markdown shows as raw text (s) [Reclaim][reclaim-md]; a limit of about 8,192 characters is a third party's figure (s) [Nylas][nylas] |
| Outlook / Microsoft 365 | the event's `body` (`itemBody`) | `contentType` `text` or `html` | none | inline | (d) [Graph itemBody][graph-body] |
| Apple Calendar | **Notes**, **URL** and **Attachments**, three fields | plain text, no formatting in the guide | none | one URL field and files | (d) [Calendar guide][apple-cal] |
| Fantastical | the notes of the underlying account | whatever the account holds; several releases fixed raw HTML from Microsoft 365, and 4.1.19 (Sep 2026) "notes containing links … incorrectly formatted" | none | inline | (d) [release notes][fantastical] |
| Notion Calendar | a Notion page attached to the event, kept in a meetings database | Notion blocks | database templates; the title is filled with the event's name and time | inside the page | (d) [Notion help][notion-cal] |
| Amie | a page linked to the event ("Notes are linked to the event") | rich text | none documented | inline; export in the ••• menu | (d) [Amie pages][amie] |
| Craft | an Event Note, a subpage of the day's Daily Note | Craft blocks | the daily note's template (s) | inline; Markdown, TextBundle, PDF and Word export (s) | (d) [Craft calendar][craft] |
| Reflect | meetings drop into the daily note, with backlinks | rich text | — | inline | (s) [review][reflect] |
| Mem | a note with an event "source card" | rich text | a default meetings template | inline | (s) [Mem calendar][mem] |
| Obsidian | a daily note `YYYY-MM-DD.md`, or one note per event: Full Calendar uses front matter `title, allDay, date, endDate, startTime, endTime, type, completed`; the Google Calendar plugin links a note by `event-id` | Markdown + YAML Properties | Templates, Templater, QuickAdd; Bases (1.9) builds views over properties | inline Markdown | (d) [Full Calendar schema][fullcal]; the original repo was archived on 1 Aug 2026, forks go on (d) [repo][fullcal-repo]; (d) [gcal plugin][obs-gcal]; (d) [Bases][obs-bases] |
| Logseq | a journal page per day | outliner Markdown, `key:: value` properties (s); the DB version's Markdown export drops block properties | templates | inline | (s) [forum][logseq-forum]; (d) [DB version][logseq-db] |
| Bear | a standalone note, no event link | Markdown | templates through Shortcuts | inline | (d) [x-callback-url][bear] |
| Day One | one entry per moment | Markdown on export; a JSON zip is the archive | prompts | inline; media in folders | (d) [export][dayone] |
| Sunsama | task notes (k); a daily shutdown reflection, "Today was…", with your own prompts | rich text (k); Markdown is an open request (s) | your prompts | inline | (d) [shutdown][sunsama]; (s) [roadmap][sunsama-md] |
| Akiflow | task notes | rich text | — | **a separate Links field** | (d) [task features][akiflow] |
| Toggl Track, Clockify | one `description` string per time entry | plain text | — | — | (d) [Toggl v9][toggl]; Clockify's 3,000 characters from a third party (s) |
| Timing | a time entry's title and notes, editable later | not stated | — | — | (d) [time entries][timing] |
| Session (Pomodoro) | "State your focus" before, "what you have learned" after | text | one fixed prompt | — | (d) [site][session], [App Store][session-app]; whether notes can be edited or exported later is not confirmed |
| Study apps | StudyEcho: "what you covered, what was tricky, what comes next" after each timer, fed into the next session (s); Notion study templates: a Sessions database related to Courses (s); TIL repositories: a folder per topic (d) | text, Notion, Markdown | fixed prompts | — | (s) StudyEcho's App Store page returned 404; (d) [simonw/til][til] |

**Three ways to place a note** (inferred):

- **A field on the event** (Google, Outlook, Apple, Fantastical, Toggl, Timing, Session). Unstructured, rendered three
  ways, fragile across providers.
- **A separate page linked to the event by id** (Notion Calendar, Amie, Craft, Mem, the Obsidian plugins). Templated,
  long, editable later. This is where notes that grow have gone.
- **Inside a daily page** (Reflect, Logseq, Obsidian daily notes, Craft as the parent). Good to scan, a poor unit to
  export one session at a time.

Links are almost always inline. Akiflow (a Links field), Apple (a URL field) and Google (`attachments`) keep resources
apart.

## 3. Quick capture on the Mac

1. **A global hotkey opens a small floating panel.** Things Quick Entry (Ctrl-Space; with Autofill, Ctrl-⌥-Space) (d)
   [Things][things-qe]; Drafts' capture window (⇧⌘2) and its menu-bar menu (d) [Drafts][drafts-capture]; Apple Quick Note
   (Fn/Globe-Q or a hot corner) (d) [Apple][quicknote]; Raycast Notes, with an optional menu-bar button and Markdown (d)
   [manual][raycast]; Tot from the menu bar (s).
2. **The panel opens on the current or the last item.** Quick Note's "Always resume to last Quick Note" is on by default
   (d). Timery shows the running entry in the menu bar, editing one click away (s) [MacStories][timery].
3. **Context fills itself in.** Things Autofill puts the link of the current page, mail or file into the notes (d);
   Safari's "Add to Quick Note" does the same (d).
4. **Append to a target, under a heading.** Bear `add-text` (`mode=append`, `header=`) (d) [Bear][bear]; Obsidian URI
   `append` with `heading` (d) [Obsidian URI][obs-uri]; QuickAdd Capture "after line", with a format such as
   `{{DATE:HH:mm}}` (d) [QuickAdd][quickadd]; Drafts `/append?uuid=` (d) [Drafts URL][drafts-url]; Things
   `update?append-notes=`, up to 10,000 characters, writes behind an auth token (d) [Things URL][things-url].
5. **App Intents for Shortcuts and Spotlight.** On macOS 26 and later an app's App Intents run from Spotlight, with quick
   keys after the first run and parameters filled in the field (d) [Spotlight help][spotlight], [WWDC25-260][wwdc].
   Apple asks for `AttributedString` text parameters (d).
6. **x-callback-url** still scripts Bear, Drafts and Obsidian; for a new native app App Intents have taken that role
   (inferred).

**What a Mac user expects in 2026** (inferred): a hotkey and a menu-bar entry; a panel already aimed at the current
item; a timestamped line appended, not a new note; a link captured from the page at hand; the same actions in Shortcuts
and Spotlight. A URL scheme is a bonus, a share extension secondary on the Mac.

## 4. The format to export and import

### 4.1 Markdown with front matter

- **Obsidian Properties** are YAML with the types Text, List, Number, Checkbox, Date (`2020-08-21`) and Date & time
  (`2020-08-21T10:30:00`). Nested properties are **not** supported; JSON front matter is rewritten as YAML; `tags`,
  `aliases` and `cssclasses` are reserved (d) [Properties][obs-props].
- **Hugo** reads YAML, TOML or JSON front matter, reserves `title`, `date`, `lastmod`, `draft`, `tags`, `aliases`,
  `slug`, and takes a date without an offset in the site's time zone (d) [Hugo][hugo]. **Jekyll** names posts
  `YYYY-MM-DD-title.md` and requires front matter (d) [Jekyll][jekyll]. **Astro** checks front matter against a schema (s)
  [Astro][astro].
- **How apps export.** Notion: Markdown, databases as CSV (d) [Notion][notion-export], with 32-hex ids in file names that
  converters strip (s). Day One: Markdown per entry, a JSON zip as the archive (d). Craft and Bear: Markdown and
  TextBundle (s). Apple Notes: Markdown import and export in the 26 releases, a folder with an **Attachments** subfolder;
  copy and paste as Markdown in macOS 27; it renders only "classical" Markdown, so footnotes and other extensions are not
  drawn (d) [Six Colors][sixcolors]. Logseq file graphs use `key:: value`, not YAML (s).

### 4.2 Which Markdown

GFM is "a strict superset of CommonMark" and adds tables, task lists, strikethrough, extended autolinks and disallowed
raw HTML (d) [GFM 0.29][gfm]. Wiki-links `[[…]]`, callouts, `==highlight==` and footnotes each fail in at least one of
Apple Notes, Notion or Raycast (inferred from §4.1). A single newline is a soft break in CommonMark; Obsidian shows it as
a line break by default (k).

### 4.3 What calendars can carry

- RFC 5545 `DESCRIPTION` is plain text (k). Google writes `<br>` and `<span>` into it anyway, and Thunderbird ended up
  sanitising it and rendering it as HTML (d) [bug 1659363][tb].
- `X-ALT-DESC;FMTTYPE=text/html`: Outlook shows it in place of `DESCRIPTION`, Google ignores it (d) [test, 2023][xalt].
- RFC 9073 defines `STYLED-DESCRIPTION` and `STRUCTURED-DATA` (d) [RFC 9073][rfc9073]. No support was found in Google,
  Apple, Outlook or ical.js (s: an empty search, not a test).
- JSCalendar (RFC 8984) has `descriptionContentType` and a `links` map (d) [RFC 8984][rfc8984].

### 4.4 Recommendation

1. **One `.md` file per session note**, flat YAML front matter typed for Obsidian (scalars and lists of strings), and a
   body in CommonMark plus task lists, tables, autolinks and strikethrough. No wiki-links, callouts, highlights,
   footnotes or raw HTML.
2. **The `uid` is the identity; the file name is cosmetic.** A zip with a folder per course and
   `YYYY-MM-DD-HHmm-<title-slug>.md`, which sorts as Jekyll and Obsidian daily notes do.
3. **Import** matches by `uid`, ignores keys it does not know.
4. **Calendars** keep their plain-text description; the note body never goes there.

Front matter for a study session (the names follow `PlanEvent`):

```yaml
---
uid: "<the session's id>"
title: "ADK: tools (2/3)"
course: "Hugging Face: LLM Course"
course_id: cal-xxxx
kind: study
date: 2026-12-09
start: 2026-12-09T18:00:00
end: 2026-12-09T19:30:00
timezone: Europe/Minsk
done: true
actual_minutes: 85
began: 2026-12-09T18:07:00
unfinished: false
tags: [study, hf-llm]
links:
  - https://huggingface.co/learn/llm-course/chapter3
created: 2026-12-09T19:40:00
updated: 2026-12-11T09:12:00
---
```

Times are Minsk wall clock with `timezone`, the repository's own rule; Obsidian's documented datetime has no offset. Hugo
reads such a time in its site's zone. `links` is generated from the body and never read back.

## 5. Study-log sections

- "I learned… / I still need to learn… / My next steps… / I need help with…" (s) [NIU][niu].
- What? / So what? / Now what?, and 3-2-1: three things learned, two questions, one next step (s) [UAlberta][ualberta].
- StudyEcho: covered / tricky / next (s). Session: the intention before, "what did you learn" after (d). TIL: one titled
  finding per file (d).

What the evidence adds (`session-loop-research.md` §4): recall in your own words beats a summary or a re-read; a
ready-to-resume line ("where I stopped, what is next") takes under a minute and cuts the residue of an unfinished part;
questions to yourself seed later review; people skip reflection when it is not asked for, so ask one line and keep every
section optional.

## 6. Takeaways for the design

1. Keep the note in a store of its own, linked by the session's id, never in the event's description.
2. Export Markdown with flat front matter, CommonMark plus GFM, a folder per course and date-first file names.
3. Quick capture: a hotkey and a menu-bar panel aimed at the current session that appends a timed line under a
   heading; the server does the appending.
4. Expose the capture as App Intents for Shortcuts and Spotlight.
5. Seed little, ask one line at Finish, let the note grow by later edits.

## 7. What could not be verified

- Google's description length and which HTML tags survive are third-party figures; Google documents neither.
- Whether Notion's exported `.md` carries page properties; whether Bear 2 keeps YAML front matter on export (the forum
  thread returned 404).
- Whether Session's notes can be edited or exported later.
- StudyEcho's App Store page returned 404; its prompts come from a search snippet.
- RFC 9073 support: an absence in search results, not a test against Google, Apple or Outlook.

## Sources

[g-events]: https://developers.google.com/calendar/api/v3/reference/events
[reclaim-md]: https://help.reclaim.ai/en/articles/7837361-markdown-formatting-for-event-descriptions
[nylas]: https://support.nylas.com/hc/en-us/articles/10571467644957
[graph-body]: https://learn.microsoft.com/en-us/graph/api/resources/itembody?view=graph-rest-1.0
[apple-cal]: https://support.apple.com/en-ca/guide/calendar/icl58679aba2/16.0/mac/26
[fantastical]: https://flexibits.com/fantastical-ios/releasenotes
[notion-cal]: https://www.notion.com/help/use-notion-calendar-with-notion
[amie]: https://amie.so/documentation/features/pages
[craft]: https://support.craft.do/en/plan-and-do/calendar
[reflect]: https://dev.to/pickuma/reflect-review-is-the-networked-notes-app-worth-it-for-developers-in-2026-1p1m
[mem]: https://get.mem.ai/features/calendar
[fullcal]: https://raw.githubusercontent.com/obsidian-community/obsidian-full-calendar/main/src/types/schema.ts
[fullcal-repo]: https://github.com/obsidian-community/obsidian-full-calendar
[obs-gcal]: https://yukigasai.github.io/obsidian-google-calendar/EventNotes/EventNote
[obs-bases]: https://obsidian.md/help/bases
[logseq-forum]: https://discuss.logseq.com/t/journal-file-name-format/1590
[logseq-db]: https://raw.githubusercontent.com/logseq/docs/master/db-version.md
[bear]: https://bear.app/faq/x-callback-url-scheme-documentation/
[dayone]: https://dayoneapp.com/guides/tips-and-tutorials/exporting-entries
[sunsama]: https://help.sunsama.com/docs/daily-highlights
[sunsama-md]: https://roadmap.sunsama.com/improvements/p/support-markdown-in-tasks
[akiflow]: https://product.akiflow.com/articles/0006630-task-features
[toggl]: https://engineering.toggl.com/docs/api/time_entries
[timing]: https://timingapp.com/help/time-entries
[session]: https://www.stayinsession.com/
[session-app]: https://apps.apple.com/us/app/session/id1521432881
[til]: https://github.com/simonw/til
[things-qe]: https://culturedcode.com/things/support/articles/2249437/
[drafts-capture]: https://docs.getdrafts.com/docs/extensions/capture-window
[quicknote]: https://support.apple.com/guide/notes/apdf028f7034/4.13/mac/26
[raycast]: https://manual.raycast.com/notes
[timery]: https://www.macstories.net/reviews/timery-comes-to-the-mac-and-makes-time-tracking-with-toggl-easier-than-ever/
[obs-uri]: https://obsidian.md/help/Extending+Obsidian/Obsidian+URI
[quickadd]: https://quickadd.obsidian.guide/docs/Choices/CaptureChoice
[drafts-url]: https://docs.getdrafts.com/docs/automation/urlschemes
[things-url]: https://culturedcode.com/things/support/articles/2803573/
[spotlight]: https://support.apple.com/en-bw/guide/mac-help/mchl4953dfeb
[wwdc]: https://developer.apple.com/videos/play/wwdc2025/260/
[obs-props]: https://obsidian.md/help/properties
[hugo]: https://gohugo.io/content-management/front-matter/
[jekyll]: https://jekyllrb.com/docs/posts/
[astro]: https://docs.astro.build/en/guides/content-collections/
[notion-export]: https://www.notion.com/help/export-your-content
[sixcolors]: https://sixcolors.com/post/2026/10/why-notes-will-never-let-us-edit-markdown/
[gfm]: https://github.github.com/gfm/
[tb]: https://bugzilla.mozilla.org/show_bug.cgi?id=1659363
[xalt]: https://dev.to/worldlinetech/creating-an-icalendar-event-with-html-content-pbe
[rfc9073]: https://www.rfc-editor.org/rfc/rfc9073.html
[rfc8984]: https://www.rfc-editor.org/rfc/rfc8984.html
[niu]: https://www.niu.edu/citl/resources/guides/instructional-guide/reflective-journals-and-learning-logs.shtml
[ualberta]: https://www.ualberta.ca/en/centre-for-teaching-and-learning/resources/instructional-practices-student-engagement/guided-reflection-for-experiential-learning.html

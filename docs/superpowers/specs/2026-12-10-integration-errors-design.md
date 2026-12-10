# Integrations that say what went wrong

Status: approved by the owner 2026-12-10 ("build part 1"); built, see the rulings at the end. Size: a small change
across the sign-in callback, the Outlook adapter, the calendar-sync dialogs and the messages.

## Intent

Connecting Outlook on 2026-12-10 failed twice, and each failure took a debugging session to explain. The sign-in
said "Check the client and try again" while Microsoft had answered AADSTS50194 (the app registration accepted one
directory only). The first sync said "Outlook answered 409 (ErrorFolderExists)" because the mailbox already had a
calendar named like one of the plan's. The owner, 2026-12-10: "need clear understanding and instructions on the
integrations". Every integration should say what happened and what to do about it, and the dialogs should explain
what two-way and one-way mean and what is safe to delete.

## Goals

- **Sign-in failures carry the app's reason.** The callback keeps the `error` and `error_description` the app sends
  back instead of collapsing them into `failed`. Microsoft's common codes become instructions:
  - AADSTS50194 (single-directory registration): change Supported account types to the one with personal Microsoft
    accounts; if Entra answers "Property api.requestedAccessTokenVersion is invalid", set
    `requestedAccessTokenVersion` to `2` and `signInAudience` to `AzureADandPersonalMicrosoftAccount` in the
    Manifest and save both at once.
  - AADSTS7000215 (the secret's ID was pasted, not its Value) and AADSTS7000222 (the secret expired): make a new
    secret and paste its Value.
  - Any other code: Microsoft's or Google's own sentence, without its trace and correlation ids.
- **A taken calendar name stops the round with its name (option A).** Graph's 409 `ErrorFolderExists` on creating a
  calendar becomes a problem that names the calendar: "Outlook already has a calendar named «AI Journey». Remove or
  rename it there, then sync again. Nothing in the planner is affected." The round stops as it does now; the
  calendars made before it stay known.
- **The setup steps cover the way back.** Outlook's step 1 says how to change the account type after registering,
  with the Manifest fallback above. The bad-client message says to paste the secret's Value, not its ID.
- **The Integrations dialog explains the two headings**, one line each, agreed with the owner 2026-12-10:
  - Two-way sync: the plan lives here; the app gets its own copy of each calendar; edit in either place and the
    other follows; deleting there sends the session to the planner's trash.
  - One way: nothing here writes to your calendars or changes the plan. My calendar behind the plan is your
    calendar → planner, busy time only. Export is planner → .ics files, a snapshot; importing them into an app you
    also sync shows every event twice.
- **Each app's dialog says what is safe**, next to Disconnect, shortened from the table agreed 2026-12-10:

  | Done | What happens to the plan |
  |---|---|
  | A calendar the planner did not make is deleted in the app | Nothing |
  | A calendar the planner made is deleted in the app | The next sync makes it again, with its events |
  | An event is deleted in the app | The session goes to the planner's trash; Undo or the trash brings it back for 30 days |
  | Disconnect | Nothing; the calendars stay in the app and connecting again picks them up |
  | A calendar is deleted in the planner | Its copy in the app is deleted too |

## Non-goals

- Choosing which calendars sync, and in which direction: a separate design, after this one.
- A help page or a guide chapter for users. `apps/docs` is written for developers; the dialogs are where the owner
  is when a question comes up.
- Signing in through a tenant's own endpoint for a registration that must stay single-directory.

## Anti-goals

- A raw code as the only thing the person reads.
- The planner writing into a calendar it did not make.

## Approaches

For the taken name, picked by the owner 2026-12-10:

1. **Explain and stop (picked).** The person decides what happens to their own calendar. A clash usually means the
   same calendar already exists as an import or a subscription, which they would want gone anyway.
2. **Make it under another name** («AI Journey · Learning Curve»). Never blocks, but leaves two look-alike
   calendars, one of them stale.
3. **Take the existing calendar over.** It may be a read-only subscription, or hold the person's own events, which
   the next round would read as edits to the plan.

For where the explanations go: in the dialogs, next to what they explain. A separate help page would not be open when
the question arises, and the guide is for developers.

## Left to the builder

- How a sign-in reason and a taken name travel from the server to the dialog, within the existing status and
  `signin=` redirect, without breaking a `sync.json` written before.
- The wording within the content above, in ru, en and es.
- Which further AADSTS or Google codes get an instruction of their own.
- Whether the rules become a spec in `docs/specs/` (the rule-specs skill decides).

## Rulings made while building, 2026-12-10

- **A sign-in reason travels as a code from a closed list.** `signin=` gains `one-directory`, `secret-id` and
  `secret-expired`. For any other refusal the address says `failed`, and the app's own words are kept by the service
  and shown from the status (`signInError`). Words read from a link would be anyone's, so the page never shows text
  from the address.
- **Those words live in memory, per app.** They explain the redirect that just happened; a restart forgets them and
  the dialog falls back to the general message. A new sign-in or one that goes through clears them.
- **The app's words** are cut before `Trace ID:`, spaces collapsed, at most 400 characters. The AADSTS number stays,
  so the person can search for it.
- **One place classifies a sign-in's end**: `signInFailureOf` in the service. The `access_denied` rule moved there
  from the callback, which now passes everything the page sent back. Microsoft's codes are the Outlook connector's
  (`signInProblemOf`, optional on the port; Google has none). The token exchange now keeps `error_description`.
- **Only the three codes** get instructions of their own; any other shows Microsoft's or Google's words.
- **A taken name** is a `CalendarNameTaken` error from the Outlook adapter, on making and on renaming a calendar. It
  becomes the problem `name-taken`, with the name kept as `errorCalendar` beside `error` in `sync.json` and the
  status. A file written before reads as it did, and a `name-taken` without a name falls back to "Syncing failed".
- **Outlook's bad-client note** adds that the secret is the Value, not the Secret ID; Google's stays as it was.
- **The safety notes** are a collapsed list under the connected summary, shown only while the app is connected.
- **The one-way line** names both one-way rows in one sentence; the rows keep their own state lines.
- **The rules became `docs/specs/calendar-sync.md` (SYNC).** The dialog now states what deleting and disconnecting
  do, so two of those statements, a calendar made again and Disconnect, got pins they lacked.
- **The fake Outlook behaves as Graph does**: it refuses a calendar name the mailbox already has, and numbers its
  calendars with a counter, so deleting one no longer frees an id that a new calendar would overwrite.

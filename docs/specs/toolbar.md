# Toolbar rules

Reviewed: 2026-12-23 at 60eed122. Prefix: BAR. Why and how: `docs/planner-shape-research.md` (§6). Intent and open
items: `.claude/skills/planner-scheduling/features/calendar-views.md`.

Where each action of the planner page is found: the bar over the calendar, its two menus, and the settings in the
app's bar. The calendars' button is in `docs/specs/calendar-list.md`, the app's bar on a phone in `docs/specs/phone.md`
and the keys in `docs/specs/keys.md`.

## Terms

- **⋮ menu**: «Другие действия», the last button of the bar over the calendar.
- **display menu**: «Отображение календаря», beside the calendars' button.
- **settings**: the Settings page (`/settings`); the panel under the gear leads to it from every page.

## Rules

- **BAR-order** (holds) The bar holds what is looked at before what is done: the view, Today, the arrows and the
  period, the display menu and the calendars; then the search, undo, redo, re-balance, New event and `⋮`.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OneBarOnTheGrid: Story"
- **BAR-menus** (holds) On a wide screen `⋮` holds only what is done to the plan (Catch up, days off, New course, New routine,
  notes, History, the trash), the display menu only how the calendar looks, and re-balance is a button of the bar.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheMenusAreSorted: Story"
  Why: `⋮` had 18 rows in one list and re-balance, "the root feature, heart of the application" (the owner, 1 Dec),
  stood twelfth.
- **BAR-settings-one-place** (holds) The plan's settings, the integrations, the plan file and the keys open from the
  Settings page, and the keys from the gear's panel too; `⋮` has them only where the app's bar is gone, and the integrations also while one waits
  for the person, with a dot on `⋮`.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PlanFileFromTheSettings: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const IconsOnly: Story"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const IntegrationWaitsOnTheMenu: Story"
  Pin: `apps/web/src/shell/ShellBar.tsx` "{m.settings_all()}"
- **BAR-search-finds-all** (holds) Every action of the menus is found by the command search too, wherever it stands.
  Pin: `modules/planner/src/pages/planner/model/planner-actions.ts` "actions.filter((a) => a.palette !== false)"

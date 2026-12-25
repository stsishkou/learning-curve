# Keys rules

Reviewed: 2026-12-14 at 3c26b5e. Prefix: KEY. Why and how: `docs/rebalance-preview-research.md` (§3, K1) and the design
`docs/superpowers/specs/2026-12-14-v2-look-design.md`. Intent and open items:
`.claude/skills/calendar-interaction/SKILL.md`.

The page-level keyboard shortcuts of every page and the switch that turns the single-character ones off. Keys on a
focused event and on a selection are in `docs/specs/event-selection.md`; keys inside the History window in
`docs/specs/history.md` (HIS-keys).

## Terms

- **character shortcut**: a page-level shortcut whose key is one letter, digit or symbol, with or without Shift.
- **letter keys switch**: the switch «Клавиши-буквы» that turns every character shortcut on or off.

## The switch

- **KEY-switch-off** (holds) While the letter keys switch is off, no character shortcut runs on any page, and a shortcut with ⌘ or Ctrl, an arrow, Esc and the keys on a focused event still run.
  Pin: `packages/ui/src/shortcuts.stories.tsx` "export const LetterKeysOff"
- **KEY-per-device** (holds) The letter keys switch is kept in this browser, is on until it is turned off, and another tab of the same browser follows it.
  Pin: `packages/ui/src/shortcuts.stories.tsx` "export const AnotherTabFollows"
- **KEY-switch-found** (holds) The letter keys switch is in the app bar's settings and at the top of **Горячие клавиши**.
  Pin: `modules/planner/src/features/keyboard-shortcuts/ui/ShortcutsDialog.stories.tsx` "export const LetterKeysSwitchedOff"
- **KEY-hints-follow** (holds) While the letter keys switch is off, menus and the command search show no character shortcut, and **Горячие клавиши** marks each one off.
  Pin: `modules/planner/src/features/command-palette/ui/CommandPalette.stories.tsx` "export const KeyHintsFollowTheSwitch"

## Layouts

- **KEY-any-layout** (holds) A shortcut runs by the character typed; when that character is not a Latin letter or a digit and no shortcut has it, the physical key's Latin letter or digit is used, so D works in ЙЦУКЕН and 5 on AZERTY.
  Pin: `packages/ui/src/shortcuts.stories.tsx` "export const AzertyDigit"

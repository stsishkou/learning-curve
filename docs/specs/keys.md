# Keys rules

Reviewed: 2026-12-14 at 84643b8. Prefix: KEY. Why and how: `docs/rebalance-preview-research.md` (§3, K1) and the design
`docs/superpowers/specs/2026-12-14-v2-look-design.md`. Intent and open items:
`.claude/skills/calendar-interaction/SKILL.md`.

The page-level keyboard shortcuts of every page and the switch that turns the single-character ones off. Keys on a
focused event and on a selection are in `docs/specs/event-selection.md`.

## Terms

- **character shortcut**: a page-level shortcut whose key is one letter, digit or symbol, with or without Shift.
- **letter keys switch**: the switch «Клавиши-буквы» that turns every character shortcut on or off.

## The switch

- **KEY-switch-off** (planned) While the letter keys switch is off, no character shortcut runs on any page, and a shortcut with ⌘ or Ctrl, an arrow, Esc and the keys on a focused event still run.
  Open: the design, task 12
- **KEY-per-device** (planned) The letter keys switch is kept in this browser, is on until it is turned off, and another tab of the same browser follows it.
  Open: the design, task 12
- **KEY-switch-found** (planned) The letter keys switch is in the app bar's settings and at the top of **Горячие клавиши**.
  Open: the design, task 12
- **KEY-hints-follow** (planned) While the letter keys switch is off, menus and the command search show no character shortcut, and **Горячие клавиши** marks each one off.
  Open: the design, task 12

## Layouts

- **KEY-any-layout** (planned) A shortcut runs by the character typed; when that character is not a Latin letter or a digit and no shortcut has it, the physical key's Latin letter or digit is used, so D works in ЙЦУКЕН and 5 on AZERTY.
  Open: the design, task 12

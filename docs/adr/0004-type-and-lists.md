# ADR-0004 · Separate semantics from visual hierarchy

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Let authors assign a type scale independently of heading rank. Inherit the font for headings, selected semantic text, tables and controls. Align superscripts and subscripts to the baseline. Remove decorations on `s`, `del`, `ins`, `u` and `abbr`. Keep native links recognizable. Captions and table headings inherit text alignment.

Remove indentation and set `list-style: none` on `ul`, `ol` and `menu`. Leave `li` as a list item so a single rule on the list can restore inherited markers.

[ADR-0011](0011-line-height.md) sets a unitless line height at the body and opted-in hosts. Local type rules can replace it.

## Why

An h2 in a compact panel can be visually smaller than the same heading in an article. Semantic rank still describes the document. For lists, moving markers inside changes how wrapped lines align. Removing the markers lets navigation and layout lists start flush and lets a prose stylesheet choose marker placement and indentation together.

## Consequences

Restore visual cues for emphasis, edits, code, mathematical notation and ordered content where meaning depends on them. Safari can omit unmarked lists from its accessibility tree. Consider an [explicit list role](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/list-style#accessibility) on meaningful lists and verify with VoiceOver.

See [restoring numbering](../element-defaults.md#restoring-behavior-after-the-reset) and [document tests](../../tests/document.spec.mjs) for nested lists and typography overrides. Language-specific wrapping is covered by [ADR-0007](0007-wrapping.md).

## Changes

- 2026-12-27 — Recorded the author-controlled type scale and the choice to remove markers instead of moving them inside.
- 2026-12-27 — Clarified line-height inheritance and local overrides in ADR-0011.

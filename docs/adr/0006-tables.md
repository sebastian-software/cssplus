# ADR-0006 · Keep table borders separate

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Keep `border-collapse: separate`, set `border-spacing: 0`, clear cell padding, reset the table's text indent to zero and inherit the parent's border color. Allow applications to opt into collapsed borders per grid.

## Why

Chromium, Firefox and WebKit started with separate borders and 2px spacing. Tailwind Preflight and Effective CSS choose collapsed borders to share adjacent lines. Zero spacing also closes the gap and preserves border ownership.

In a scrolling comparison, collapsing borders squared the frame and the sticky header's bottom border scrolled away in all three engines. The header stayed in place. Separate borders kept both the rounded frame and the line. See the [radius rules](https://www.w3.org/TR/css-backgrounds-3/#border-radius-tables) and [border models](https://www.w3.org/TR/CSS22/tables.html#borders).

## Consequences

Two adjacent 1px cell borders can make a 2px divider. [Choose one side or collapse the grid](../element-defaults.md#table-borders) where a shared line matters. The [layout tests](../../tests/layout.spec.mjs) check actual gaps and sample the painted header border after scrolling. Revisit the tradeoff if engines change border painting.

## Changes

- 2026-12-27 — Recorded why the zero-gap default keeps separate cell borders.

# ADR-0003 · Let layout containers own spacing

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Use `border-box` directly on every matched element and its `::before` and `::after` boxes. Clear browser margins on both axes with `margin: unset`. Clear padding on roots, lists, table cells, fieldsets, legends, overlays and [selected form controls](0008-forms.md). Remove borders from horizontal rules, frames, fieldsets, inputs, buttons, file selector buttons, selects, textareas, progress bars and overlays.

## Why

Layout containers can use `gap` without compensating for heading and paragraph margins or margin collapse. Ordinary divs already start at zero. The [inventory and keyword comparison](../element-defaults.md#why-these-declarations) explain why `unset` yields zero here while `revert` can expose the original browser spacing.

Including padding and borders in the declared size makes adjoining boxes predictable. A 100px image with two 8px borders keeps an 84px content width in the absence of padding. Authors who need a 100px content width can set `content-box` locally. Applying the rule directly also avoids relying on box sizing inherited through a host.

## Consequences

Reset overlays with other boxes, then restore automatic inline margins for ordinary dialogs and automatic margins on both axes for modal dialogs and open popovers. Keep native position, inset and visibility. A computed auto margin can resolve to pixels. The [document tests](../../tests/document.spec.mjs) measure the center after opening and check native hiding.

Applications must supply visible boundaries and separators. Setting only a border style later can expose the initial medium width. The [inventory tests](../../tests/inventory.spec.mjs) track residual spacing, borders and platform exceptions.

## Changes

- 2026-12-27 — Recorded the measured spacing lists, direct box sizing and overlay geometry.
- 2026-12-27 — Extended the spacing lists to cover the editors and picker rules accepted in ADR-0008.

# ADR-0003 · Let layout containers own spacing

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Use `border-box` directly on every matched element and its `::before` and `::after` boxes. Clear browser margins on both axes with `margin: unset`. Clear padding on roots, lists, table cells, fieldsets, legends, overlays and [selected form controls](0008-forms.md). Remove borders from horizontal rules, frames, fieldsets, inputs, buttons, file selector buttons, selects, textareas, progress bars and overlays. In forced colors, [ADR-0017](0017-forced-colors.md) restores a system border on selected fields.

Set `min-inline-size: 0` on fieldsets. [ADR-0008](0008-forms.md) limits the inline size of selected controls within them.

## Why

Layout containers can use `gap` without compensating for heading and paragraph margins or margin collapse. Ordinary divs already start at zero. The [inventory and keyword comparison](../element-defaults.md#why-these-declarations) explain why `unset` yields zero here while `revert` can expose the original browser spacing.

Including padding and borders in the declared size makes adjoining boxes predictable. A 100px image with two 8px borders keeps an 84px content width in the absence of padding. Authors who need a 100px content width can set `content-box` locally. Applying the rule directly also avoids relying on box sizing inherited through a host.

Set the property directly on the native element list. Both generated boxes use the same eligibility decision. In alpha.17 a private custom property carries that decision to the decorations when the engine supports `revert-rule`. Otherwise the nested `&::before, &::after` rule applies it directly. [ADR-0018](0018-selector-order.md#generated-boxes) explains the feature query and the matching costs.

Keep the same element names for generated boxes. The [generated content specification](https://www.w3.org/TR/css-pseudo-4/#generated-content) suppresses these boxes on replaced elements. An element's name alone cannot tell us whether the browser is showing replaced content. In the [paint inventory](../../benchmarks/results/pseudos.md), a loaded image had no markers, a broken image could paint both and a canvas could paint both with scripting disabled. A shorter list would need to track fallback states, author styling and browser changes.

An author can size a native element as `content-box` while keeping its decorations at `border-box`. Conversely, an exempt host sized as `border-box` can have a `content-box` decoration. A universal `box-sizing: inherit` on both pseudo-elements breaks both cases. The [transfer experiment](../../benchmarks/results/transfer.md) preserved this independence with a custom property and `revert-rule`.

Browsers give fieldsets a minimum inline size of `min-content`. In a 180px form, an input with `size="40"` and `max-inline-size: 100%` caused the fieldset to reach 392px in Chromium, 436px in Firefox and 406px in WebKit. Clearing that minimum let both boxes fit the column. A fixed-size child can still overflow. The [layout tests](../../tests/layout.spec.mjs) exercise inputs and selects under this constraint and check the logical axis in vertical writing.

## Consequences

Reset overlays with other boxes, then restore automatic inline margins for ordinary dialogs and automatic margins on both axes for modal dialogs and open popovers. Keep native position, inset and visibility. A computed auto margin can resolve to pixels. The [document tests](../../tests/document.spec.mjs) measure the center after opening and check native hiding.

Applications must supply visible boundaries and separators. Setting only a border style later can expose the initial medium width. The [inventory tests](../../tests/inventory.spec.mjs) track residual spacing, borders and platform exceptions.

## Changes

- 2026-12-27 — Recorded the measured spacing lists, direct box sizing and overlay geometry.
- 2026-12-27 — Extended the spacing lists to cover the editors and picker rules accepted in ADR-0008.
- 2026-12-27 — Removed the fieldset's intrinsic minimum after the narrow form comparison.
- 2026-12-27 — Linked the separate decision on controls that can shrink within a fieldset.
- 2026-12-28 — Linked the forced color exception to the general border reset.
- 2026-12-28 — Retained the shared rule after measuring the alternatives and checking both pseudo-elements on excluded subtrees.
- 2026-12-28 — Moved element sizing onto the new native block in alpha.16. Generated boxes still receive their own declaration.
- 2026-12-28 — Retained the same 115 targets after measuring visible generated boxes and narrower selectors.
- 2026-12-28 — Tested origin overrides, individually sized decorations and earlier declarations on exempt elements. Kept independent sizing.
- 2026-12-28 — Adopted the tested transfer for alpha.17 and retained direct pseudo-element sizing as the compatibility path.

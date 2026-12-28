# ADR-0008 · Normalize native form controls

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Keep native editing, keyboard behavior, foreground and background colors, opacity, appearance and picker affordances. [ADR-0016](0016-color-scheme.md) leaves color scheme selection to the page. The browser decides when to show focus. [ADR-0013](0013-visible-focus.md) defines the visible ring. Apply the following rules inside the existing [component boundary](0002-component-boundaries.md). The [spacing rules](0003-boxes-and-spacing.md) remove outer margins and control borders by default. In [forced colors](0017-forced-colors.md), editors and selects get a 1px system border. Buttons and file inputs keep the default reset.

| Control | Normalization |
| --- | --- |
| `button`, `textarea`, `select` | Clear padding. Allow textareas to resize along the block axis. |
| Text and action inputs | Clear padding for omitted or empty `type`, text, search, tel, url, email, password, number, button, submit and reset. |
| Calendar and clock inputs | Clear padding for date, time, datetime-local, month and week. Clear the extra padding on Chromium's internal date and time wrapper. |
| Single selects without `size` or with `size="1"` | Allow at least one line of block space. Leave larger and multiple listboxes to size their rows. Preserve native option indentation. |
| File input | Keep the outer input's padding. Give `::file-selector-button` the same padding and border reset as a button and a `0.25em` inline-end margin before the filename. Limit the button to the remaining space and use an ellipsis for overflow. |
| Checkbox, radio, range, color, image, hidden and unknown input types | Keep their native padding. Review new types before expanding the list. |

Inherit both `font` and `letter-spacing` on inputs, buttons, textareas, selects, option groups, options and file selector buttons. Preserve `rows` on textareas and leave their minimum height to the application.

Apply `max-inline-size: 100%` to `select` (including listboxes), `textarea` and inputs with an omitted or empty type or the type text, search, tel, url, email, password, number, file or range. The sizing list is independent of the padding list. Temporal inputs, actions, checkboxes, radios, color, image, hidden and unknown types retain their existing maximum.

## Why

1. **Spacing and pickers.** The [browser comparison](../form-controls.md#what-the-browsers-returned) found different padding on ordinary editors. Search, numeric and temporal inputs share that problem. Clearing the editor box lets the browser keep its built-in buttons. The isolated `::-webkit-datetime-edit-fields-wrapper` rule removes two extra pixels on the Chromium date control. Recheck that exception when engines change. Avoid fixed select heights because a one-line height clipped the label in WebKit. A logical gap on the file button scales with type and follows the writing direction.
2. **Typography.** The parent font alone left tracking at `normal` in all three engines. The tested feature and variation settings already reached the text input. A file button has its own browser font and needs a direct declaration.
3. **Colors and states.** Choose the native palette (option A). In the dark-panel test, inheriting only text color produced near-white text on a white field. A transparent background would remove another visual cue from a borderless field. A component can design the surface, disabled, placeholder, read-only, invalid and forced-color states together.
4. **Resizing.** `resize: block` lets users gain space for more lines without widening horizontal text layouts. Unlike `vertical`, it follows vertical writing modes too. The [drag comparison](../form-controls.md#can-users-drag-the-textarea) confirms this in Chromium and Firefox. Headless WebKit gave no movement even with free resizing.
5. **Available space.** A fieldset can shrink while its children overflow. In a 320px form the [wide controls](../form-controls.md#narrow-columns) needed 420–437px. A maximum on each field fits the column and preserves the preferred size of a short field. A fixed width of 100% would stretch it. A maximum on every input clipped time segments and single-line action labels in the narrow fixture. Keep related date and time controls together because their segments, language and picker buttons depend on the platform.

## Consequences and verification

Applications must provide visible boundaries and comfortable hit areas. Native picker geometry can still differ by platform. See [author overrides](../element-defaults.md#form-controls).

Select labels, native file button captions and filenames can be shortened visually. The narrow-form tests check the submitted value, slider keyboard operation and the full filename. Test the actual label and touch target in each supported locale. The rule cannot resolve an explicit minimum size, a grid track that cannot shrink or an undersized picker.

The [form tests](../../tests/forms.spec.mjs) cover state colors, tracking, keyboard editing, submission, RTL file buttons, selector changes, sizing, component isolation and overrides. The [inventory](../../tests/inventory.spec.mjs) checks padding on all standard input types. The [html+ test](../../tests/htmlplus.spec.mjs) checks a slotted editor. Real Safari resize handles, mobile picker surfaces, touch targets and forced colors still need device review.

## Changes

- 2026-12-27 — Opened four questions after comparing the two Effective CSS iterations and four other resets.
- 2026-12-27 — Accepted native colors, inherited tracking and block-axis resizing. Expanded the padding list to search, numeric and temporal editors and adopted targeted select and file-button rules after measuring the alternatives.
- 2026-12-27 — Limited the inline size of editors, selects, file inputs and range sliders after testing wide fields, short fields and native controls at narrow widths.
- 2026-12-27 — Constrained the file selector button and its gap after WebKit on CI reported 190px of scrollable content inside a 180px file field with 32px text.
- 2026-12-27 — Adopted the shared visible focus style in ADR-0013 while preserving native control appearance.
- 2026-12-28 — Linked the page opt-in that determines which native palette controls use.
- 2026-12-28 — Separated editors from action controls for the forced color rule in ADR-0017. Both groups retain their padding reset.

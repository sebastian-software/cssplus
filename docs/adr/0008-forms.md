# ADR-0008 · Normalize basic form controls

**proposed** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Current behavior

[Spacing and borders](0003-boxes-and-spacing.md) and [font inheritance](0004-type-and-lists.md) already apply to native controls. Ordinary controls retain their padding, palette, native appearance and focus indicators. There is no global pointer cursor. The [component boundary](0002-component-boundaries.md) keeps the reset away from editors supplied to `hplus-field`.

## Proposal for review

The [six-reset comparison](../form-controls.md) motivates four independent choices. None of the following proposals changes the current CSS until reviewed.

1. **Padding.** Clear it on `button`, `textarea`, button-like inputs (button, submit, reset) and basic text inputs (implicit text, text, email, password, tel, url). This removes differences of several pixels without touching picker and search affordances. Leave selects, listboxes, options, search, number, date, file and other specialized inputs alone in this pass. Smaller click targets need deliberate application styling.
2. **Typography.** Add `letter-spacing: inherit` to the controls already receiving `font: inherit`. All three engines lost the parent's tracking. The ordinary text input already inherited the tested feature and variation settings. Leave the file button for a separate decision about native subparts.
3. **Colors and states.** Keep native foreground and background together in the reset. Inheriting only text color can give nearly white text on a white field. A transparent field loses a surface cue once its border is gone. Let a component design text, background, placeholder, disabled, read-only, invalid and forced-color states together. Leave radius and opacity alone.
4. **Textarea size.** Use `resize: block` to let users gain writing space along the block axis while preserving the inline layout. The [drag comparison](../form-controls.md#can-users-drag-the-textarea) confirms this in Chromium and Firefox. WebKit remains inconclusive. The tradeoff is losing free resizing on both axes. Preserve `rows` and avoid a global minimum height.

## Verification before acceptance

Keep the [existing focus and appearance checks](../../tests/document.spec.mjs) and [html+ submission test](../../tests/htmlplus.spec.mjs). Extend the inventory for opted-in and excluded input types, including missing and mixed-case types. Exercise keyboard and disabled behavior, light and dark surfaces, vertical writing, shadow-root adoption, projected controls and author overrides. Check real resize handles and platform pickers separately from computed styles.

## Changes

- 2026-12-27 — Opened the four questions after comparing the two Effective CSS iterations and four other resets.

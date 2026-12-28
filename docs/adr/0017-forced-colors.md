# ADR-0017 · Keep empty fields visible in forced colors

**accepted** · Created 2026-12-28 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

When `(forced-colors: active)` matches, give native editors a `1px solid FieldText` border. Use `GrayText` for `:disabled`, including controls disabled through a fieldset. Read-only fields retain the regular border. Leave color adjustment to the browser. A request for `prefers-contrast: more` alone does not activate this rule.

Share the [editor padding list](0008-forms.md) for this rule. It covers inputs with an omitted or empty type, text, search, tel, url, email, password, number, date, time, datetime-local, month and week, plus textareas and selects including listboxes. Keep action inputs, buttons, file inputs and `::file-selector-button` outside the list. Other widgets and unknown input types keep their existing treatment.

Apply the rule after the [border reset](0003-boxes-and-spacing.md) within the existing [component boundary](0002-component-boundaries.md). Keep zero specificity in `cssplus.reset`. The [focus ring](0013-visible-focus.md) remains a separate 2px outline with a 2px gap. The [page color scheme](0016-color-scheme.md) is independent of this decision.

## Why

[Forced colors](https://www.w3.org/TR/css-color-adjust-1/#forced-colors-mode) can replace colors and suppress shadows. An empty field may then blend into its surroundings before the user finds it. A focus indicator only helps after the field has received focus.

We compared three approaches in Chromium, Firefox and WebKit on Linux, using a light canvas and Playwright's forced color emulation.

| Approach | Empty text field before focus |
| --- | --- |
| A · Leave the border reset in place | Every pixel of the empty field matched the surrounding canvas. [Preflight and The New CSS Reset](../form-controls.md#other-approaches) gave the same result. |
| B · Use a system border | All three engines painted a distinct 1px edge. The automatic height grew by 2px. |
| C · Restore the browser border with `border: revert` | All three computed a 2px inset border on the text field, as with [Effective CSS](../form-controls.md#what-we-learned-from-effective-css). Its painted edge varied by engine. The automatic height grew by 4px. |

B gives the field a predictable edge while respecting the user's palette. The system color can vary. A fixed-size border box loses space inside the control. Check text and picker parts at the sizes the application uses.

We also tried framing buttons. With unit line height and no padding, the label interrupted the top or bottom edge in Chromium and Firefox. Keep the existing button and file picker behavior until we can address label spacing and clipping together. An application must still supply visible action boundaries and style its fields in ordinary palettes.

## Verification

The [browser tests](../../tests/forced-colors.spec.mjs) check the allowlist, type and preference changes, disabled fieldsets, overrides, and shadow adoption. A pixel sample verifies the unfocused edge and its separation from the keyboard ring. The [html+ integration](../../tests/htmlplus.spec.mjs) checks the disabled field with the reset followed by the html+ native stylesheet.

WebKit matched the media query but retained a test color and shadow that Chromium and Firefox replaced or removed. Check [real Windows contrast themes](../browser-tests.md#forced-colors) before release. See [WCAG 2.2 on identifying controls](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) when reviewing application styles.

## Changes

- 2026-12-28 — Adopted system borders for native editors in forced colors. Deferred actions and file selection after testing compact labels.
- 2026-12-28 — Verified projected editors with the document reset and html+ native styles together.

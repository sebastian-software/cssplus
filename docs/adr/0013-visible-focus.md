# ADR-0013 · Normalize visible focus

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Inside the [existing element and component guard](0002-component-boundaries.md), apply this rule in `cssplus.reset`.

```css
:where(:focus-visible)& {
  outline: 2px solid;
  outline-color: var(--plus-ring, AccentColor);
  outline-offset: 2px;
}
```

The browser decides when a focus indicator is appropriate. This can include pointer focus on editors. Resolve the [shared focus token](0014-shared-tokens.md) on the focused element. With no token the system accent applies, with the text color as a fallback in engines without that system color. Leave `appearance`, `accent-color`, `forced-color-adjust` and component-owned rings alone.

## Why

[Effective CSS](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/src/reset.css#L81-L88) preserves native indicators. [Preflight](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/preflight.css#L174-L180) uses `outline: auto` for Firefox's focus selector. The earlier blanket reset removed some indicators. We want predictable geometry with a visible default, similar to the [html+ editor](https://github.com/sebastian-software/htmlplus/blob/db864ad366b15ce4c1cbc4feafb5bf1d92338d32/src/native-field-styles.ts).

[CSS UI 4](https://www.w3.org/TR/css-ui-4/#outline-style) ignores `outline-width` for `auto` outlines. In a Linux comparison, the button's computed widths were 1px in Chromium and Firefox and 3px in WebKit. All three painted two rows at the center of the upper edge at device scale 1. Setting the width to 1px or 8px yielded identical images within each engine. Setting `appearance: none` or its WebKit alias removed the select arrow and collapsed unsized checkboxes. A solid outline gave us control over width while preserving native widgets.

The offset separates the line from control borders. Reserve 4px around the box and check clipping in scroll containers. An outline does not reserve layout space. Two pixels provide a useful starting area for [WCAG 2.2 Focus Appearance (AAA)](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html). Authors still need to verify [visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html), contrast and obstruction in context.

## Color and overrides

`AccentColor` follows the browser's system palette. Its RGB value can vary across environments. [Measurements](../browser-tests.md#visible-focus) include a surface where it disappeared. Check at least 3:1 [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) against adjacent colors. Changing the ring makes this an author styling responsibility.

`light-dark()` follows the active color scheme. A dark panel can sit inside a light page. [`contrast-color()`](https://www.w3.org/TR/css-color-5/#contrast-color) chooses black or white for a supplied color. Neither function samples the pixels behind the ring. At a 2px offset the relevant surface usually belongs to an ancestor. A reset cannot infer that surface from the control, especially over images or gradients.

Applications can [compute a local color](../element-defaults.md#visible-focus) when they own the surface. Keep generated hues out of the default reset. Revisit this choice if browsers expose reliable local contrast information. Unlayered styles can replace the ring or restore both `outline` and `outline-offset` with `revert`.

## Verification

The [focus tests](../../tests/focus.spec.mjs) cover keyboard and pointer input, light and dark pixels, forced color adjustment, overrides, opt-outs, shadow adoption and slots. The [html+ test](../../tests/htmlplus.spec.mjs) verifies the editor's ring token. Test actual Safari and OS high-contrast settings as well as application themes.

## Changes

- 2026-12-27 — Adopted the 2px system-colored ring and 2px gap. Updated the focus portion of [ADR-0008](0008-forms.md).
- 2026-12-27 — Added `--plus-ring` through ADR-0014 so both packages can use an application color while retaining their defaults.
- 2026-12-28 — Aligned the example with [ADR-0018](0018-selector-order.md). Focus behavior is unchanged.

# ADR-0016 · Leave color scheme selection to the page

**accepted** · Created 2026-12-28 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Omit `color-scheme` from the reset, including the root and `:host`. Loading CSS Plus leaves browser defaults, page metadata and inherited schemes intact. The page can declare one supported scheme or opt into both using [HTML or CSS](../element-defaults.md#color-scheme-opt-in). Components can narrow that choice locally.

## Alternatives and evidence

[Effective CSS](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/src/fixes.css#L52-L70) enables both schemes in its fixes layer. This works when the application designs for both. [Tailwind](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/src/utilities.ts#L1961-L1966) offers explicit utilities outside Preflight.

We tested a white surface with a label inheriting the browser's text color. With a dark system preference and a global `light dark` declaration, the label became white in Chromium and WebKit and nearly white in Firefox. The resulting contrast against the fixed background was 1.00:1 to 1.03:1. Even a single fixed surface can make an automatic opt-in unsafe. Conversely, a reset that sets `light` at the root overrides a page's dark HTML preference. A host declaration can interrupt inheritance from a themed section.

## Consequences and verification

The [browser scheme](https://www.w3.org/TR/css-color-adjust-1/#color-scheme-prop) affects native UI, system colors and `light-dark()`. Authors must supply coordinated foregrounds, backgrounds and feedback colors for fixed palettes. The [html+ decision](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/docs/adr/0015-color-scheme.md) keeps the component fallbacks neutral and allows explicit theme presets and adaptive [shared tokens](0014-shared-tokens.md).

[Browser tests](../../tests/color-scheme.spec.mjs) compare native input colors in the document and an opted-in shadow root with light and dark reference controls from the same engine. A meta tag can select dark colors while the computed property remains `normal`. The tests cover the default, HTML and CSS opt-ins, live changes and local overrides. The [html+ integration](../../tests/htmlplus.spec.mjs) checks local theme tokens, focus and form submission.

## Changes

- 2026-12-28 — Recorded the existing author opt-in after comparing native and component palettes across three engines.

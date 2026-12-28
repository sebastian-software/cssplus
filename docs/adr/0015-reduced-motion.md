# ADR-0015 · Enable optional motion at its source

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Keep the reset free of motion. Leave transition properties, animation timing, iteration counts and scrolling to their owners. Apply the same rule in documents and in shadow roots that adopt the reset. CSS Plus does not enable smooth scrolling.

For future effects, start with the complete static state. Add motion and any delay under `@media (prefers-reduced-motion: no-preference)`. Set `transition: none` on the specific moving part in its base style if an in-flight transition must stop when the preference changes. Keep state, focus and form behavior independent of animation events. The [component example](../integrations.md#reduced-motion) shows this approach.

## Alternatives and evidence

[Effective CSS](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/src/fixes.css#L119-L128) and the [earlier Modern CSS Reset](https://github.com/Andy-set-studio/modern-css-reset/blob/b683d8f06c0666f2fb0d38de94190acd26f683ad/src/reset.css#L60-L74) shorten durations globally to 0.01ms. This tries to retain end events for code waiting on them. [Tailwind](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/src/variants.ts#L1003-L1004) provides local motion variants outside Preflight.

In a comparison with reduced motion emulated in Chromium, Firefox and WebKit, the global duration override left a 120ms delay intact. It even caused a transform change on an otherwise static element to emit `transitionend` because `transition-property` defaults to `all`. A separate 240ms transition in a shadow root kept its timing. A document selector cannot reach those internals.

In a second experiment we switched preferences after a transition started. Removing the media rule left the transition running with the initial property list. A local base value of `none` removed the matching property and produced `transitioncancel` instead. Application logic must also work when no transition starts.

## Consequences and verification

An application that declares an unconditional effect will keep it under either preference. The application or component must decide which feedback to replace. For example, [html+](https://github.com/sebastian-software/htmlplus/blob/f5e8c84ad72a243bcd70c0a5f45d09e60e6f20c9/docs/adr/0014-reduced-motion.md) shows a static indeterminate bar and keeps the switch operable without movement. No shared duration token or cross-package dependency is needed.

[Browser tests](../../tests/reduced-motion.spec.mjs) compare native and reset timing, generated boxes, scrolling and independent application rules in both trees. The [html+ integration](../../tests/htmlplus.spec.mjs) changes preferences on a live switch with both reset imports. The [component tests](https://github.com/sebastian-software/htmlplus/blob/f5e8c84ad72a243bcd70c0a5f45d09e60e6f20c9/test/reduced-motion.spec.mjs) cover interruption and static feedback. See [WCAG 2.2, Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) for the accessibility rationale.

## Changes

- 2026-12-27 — Adopted local motion enhancements and retained the existing reset after testing preference changes and shadow boundaries.

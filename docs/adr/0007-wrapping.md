# ADR-0007 · Allow emergency breaks in prose

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Set [`overflow-wrap: anywhere`](https://www.w3.org/TR/css-text-3/#overflow-wrap-property) on paragraphs and headings. Leave `word-break` and `hyphens` to the browser and the application.

## Why

A single unmarked URL can widen a flex item. CSS cannot distinguish that URL from an ordinary word, and a link may contain natural language. The browser uses normal opportunities first. An emergency break can split a long token between typographic character units without adding a hyphen. Unlike `break-word` on this property, `anywhere` also counts those opportunities when calculating min-content width.

## Consequences

An emergency break can be typographically undesirable in German. Use [language metadata and a prose policy](../element-defaults.md#language-and-wrapping) for discretionary or automatic hyphenation. Dictionary availability varies. Avoid imposing one language's rules on every document.

The value inherits into links and can reach components through a parent. An explicit `white-space: nowrap` still prevents wrapping. [Layout tests](../../tests/layout.spec.mjs) cover German compounds, raw and linked URLs, Arabic, Japanese, discretionary breaks and application overrides.

## Changes

- 2026-12-27 — Recorded the narrow scope and the distinction between overflow protection and language-aware hyphenation.

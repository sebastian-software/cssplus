# ADR-0009 · Keep preformatted lines intact

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Use `overflow: auto` and `tab-size: 2` on `pre`. Keep the native whitespace behavior. Nested code inherits the tab stops. Standalone inline code, the document root and textareas receive no tab-size declaration.

## Why

In the narrow layout comparison a single line of code gave a 180px container a scroll width of 433–434px. A local scroll area kept the outer width at 180px without adding line breaks. The [prose policy](0007-wrapping.md) allows emergency wrapping where line boundaries carry less meaning.

Two-space tab stops keep indentation compact and match the [Effective CSS fixes layer](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/src/fixes.css). Preflight and modern-normalize use four, and our tested browser defaults use eight. This is a display preference. The text, including tabs and literal spaces, stays intact.

## Consequences

The block becomes a scroll container. An application can [change tab stops or enable wrapping](../element-defaults.md#preformatted-text). The [layout tests](../../tests/layout.spec.mjs) compare a leading tab to two spaces in a monospace font and verify actual scrolling, surrounding geometry and author overrides.

## Changes

- 2026-12-27 — Adopted local scrolling and two-space stops after reviewing the four-space experiment.

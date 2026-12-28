# ADR-0014 · Share the public CSS token namespace with html+

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Use `--plus-` for public CSS custom properties across `@plus/css` and `@plus/html`. A shared role has the same meaning in each package. Each package consumes only the roles it uses and supplies a fallback at the point of use. Neither package depends on the other.

The reset consumes one optional token, `--plus-ring`, a complete CSS color for [visible focus](0013-visible-focus.md). Keep the existing guard, cascade layer, 2px line and 2px offset. A missing token falls back to `AccentColor`. The reset never declares a palette on `:root` or `:host`. Without an explicit theme, html+ keeps its neutral fallback and optional shadcn adapter.

## Why

With separate prefixes, applications have to map the focus role in each theme. Custom property references resolve where declared. An alias on the root can retain an outer color when an inner scope changes only its source. Consuming `var(--plus-ring, AccentColor)` on the focused element lets a local role override take effect immediately, even in a shadow root that adopts the reset.

The role stays separate from a palette. A primary fill that works under white text can disappear as a ring on the surrounding surface. Applications may use `--plus-primary`, `--plus-secondary` or another color for the ring by explicitly assigning it. The reset does not assign meaning to additional palette entries or change the native `accent-color` property.

## Boundaries and migration

Custom properties can inherit across component boundaries. The [element list](0002-component-boundaries.md) skips custom tags. Native projected fields receive the document ring unless a later field layer or an explicit opt-out takes precedence. A component can supply its own value on the host. A subtree can set `--plus-ring: initial` to discard the inherited custom property and use each consumer's fallback.

The [html+ styling decision](https://github.com/sebastian-software/htmlplus/blob/db864ad366b15ce4c1cbc4feafb5bf1d92338d32/docs/adr/0002-css-styling-contract.md) replaces the old public `--hp-` prefix. Update copied themes and JavaScript property access as well as CSS declarations. The reset never reads legacy or private component properties.

## Verification

The [focus tests](../../tests/focus.spec.mjs) check defaults, palette independence, local values, removal of inheritance, opted-in shadow content and a slotted button with and without a host opt-out. The [integration tests](../../tests/htmlplus.spec.mjs) change one form token while tabbing between a plain input and an html+ field. With html+ native styles after the reset, they check a host override and recover both independent defaults. See the [integration guide](../integrations.md#html) for the pinned checkout.

## Changes

- 2026-12-27 — Adopted the shared prefix and made the visible focus color the first shared role.
- 2026-12-28 — Clarified the document ring and html+ field override for assigned controls.

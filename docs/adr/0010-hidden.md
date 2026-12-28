# ADR-0010 · Honor the hidden attribute

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

For elements within the [existing component boundary](0002-component-boundaries.md), apply `display: none !important` to `[hidden]:not([hidden="until-found" i])`. This is the only important declaration in [the reset](../../reset.css).

## Why

An ordinary application rule such as `.grid { display: grid }` revealed a hidden element in all three engines. A normal reset declaration would also lose to that rule in the [layer order](0001-package-and-cascade.md). Giving the hidden state priority lets an application toggle visibility independently of its layout classes.

The [HTML hidden state](https://html.spec.whatwg.org/multipage/interaction.html#the-hidden-attribute) includes empty and invalid attribute values. The separate `until-found` state lets the browser reveal content during fragment navigation or find-in-page. A blanket display override can interfere with that behavior. Match this keyword case-insensitively and leave its rendering to the browser.

## Consequences

To reveal an element, remove the attribute or assign `element.hidden = false`. The string `hidden="false"` still hides it. The rule takes precedence over normal inline styles. Competing important declarations still follow the cascade. Supported native children follow this rule even when assigned to a slot. Custom hosts and opted-out subtrees retain their existing behavior.

The [document tests](../../tests/document.spec.mjs) exercise competing styles, toggles, mixed-case keywords and a real fragment link. The [component tests](../../tests/components.spec.mjs) verify isolation and shadow-root adoption. Browser search interfaces still need separate checks.

## Changes

- 2026-12-27 — Accepted the narrow cascade exception while preserving native reveal and component boundaries.
- 2026-12-28 — Applied hidden semantics to native light DOM under ADR-0002.

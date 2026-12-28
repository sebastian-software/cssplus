# ADR-0001 · One stylesheet for @plus/css

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Use **cssplus** for the public repository, **@plus/css** alongside `@plus/html` for the package, and `cssplus.reset` for its nested cascade layer. The [unscoped npm name](https://www.npmjs.com/package/cssplus) is taken. Consumers may choose Apache-2.0 or MIT. Publishing is a separate step while the package is private.

[reset.css](../../reset.css) is the source for the default import, the explicit CSS path and the generated `@plus/css/text` export. Use the same rules in documents and in components that opt in. Keep type scales and other design choices such as responsive typography out of the reset.

## Why

Authors want predictable geometry with ordinary CSS overrides. A layer lets normal unlayered rules win over normal reset rules. The only important declaration protects [the hidden attribute](0010-hidden.md). Native element selectors use `:where()` for zero specificity, including the argument to the outer negation. The [shadow host line-height rule](0011-line-height.md) uses plain `:host` with specificity 0-1-0 in the same layer. Pseudo-elements retain their own type specificity. Applications can [declare a layer order](../../README.md#document) up front.

Use a positive list per property. Write each local filter immediately before the nesting selector, as in [`:where(table)&`](0018-selector-order.md). A blanket `all: unset` would also clear appearance and other behavior that native widgets rely on. The [form comparison](../form-controls.md) shows how much repair this can require. A universal selector would cross [ownership boundaries](0002-component-boundaries.md).

## Consequences

New browser defaults need a deliberate review. Run the [element inventory](../element-defaults.md#inventory) before expanding a list. A new measured value is evidence to investigate, never an automatic reason to reset a property. The [document tests](../../tests/document.spec.mjs) check the CSS export and override behavior.

## Changes

- 2026-12-27 — Recorded the package, layer and distribution decisions from the first alphas.
- 2026-12-27 — Reserved one important declaration for hidden content after testing competing display rules.
- 2026-12-27 — Recorded the specificity of the opt-in host rule after the WebKit comparison.
- 2026-12-28 — Linked the matching optimization in ADR-0018. Layer order and specificity stay the same.

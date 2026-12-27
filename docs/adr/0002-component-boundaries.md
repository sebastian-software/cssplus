# ADR-0002 · Respect component boundaries

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Each document or shadow root independently adopts the reset. Select supported elements only when all ancestors in the same tree are known containers. Exclude customized built-ins (`[is]`), explicit slot assignments (`[slot]`), opt-out islands (`[data-reset-skip]`) and their subtrees. An unknown tag already protects itself and its light DOM, including unnamed slot content before upgrade.

An opted-in shadow sheet sets only the host's [default line height](0011-line-height.md). Inherited values can reach assigned content through a slot.

## Why

A normal outer author rule can beat a component's inner `:host` or `::slotted()` style, even with zero specificity in a layer. In the [control experiment](../browser-tests.md#which-margins-change), a universal reset erased both host padding and slotted margins. A tag list alone still matches a native input inside `hplus-field`. A registry check would miss elements awaiting upgrade.

A scoped prototype left paragraphs unchanged in a Firefox shadow root. The [first-alpha benchmark](../../benchmarks/results/README.md) found expensive ancestor matching on deep synthetic trees. A document-only scope also regressed in WebKit. Revisit the mechanism when engine support improves, using real layouts alongside stress cases and verifying the same boundaries.

## Consequences

An ordinary `div` hosting a shadow root is indistinguishable from another `div`. Mark it with `data-reset-skip` when needed. Unknown future containers need review. Inherited properties and available space can still cross boundaries.

Use the [integration guide](../integrations.md) for deliberate shadow-root adoption. The [component tests](../../tests/components.spec.mjs) cover upgrades, moving nodes, slots, closed roots and nesting. [Naos](../../tests/naos.spec.mjs) and [html+](../../tests/htmlplus.spec.mjs) cover compiled components and the slotted form editor.

## Changes

- 2026-12-27 — Recorded the automatic boundary and the limits of the scope and performance experiments.
- 2026-12-27 — Clarified line-height inheritance and local overrides in ADR-0011.

# ADR-0002 · Reset native light DOM in its owning tree

**accepted** · Created 2026-12-27 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Each document or shadow root independently adopts the reset. Apply the same element rules to supported native elements anywhere in that tree, including light DOM children of custom elements, named and default slot assignments, and their descendants. Moving a paragraph into a card or registering the card must preserve the paragraph's reset defaults.

| Target | Which sheet applies? |
| --- | --- |
| Autonomous custom element | The document reset skips the tag and its generated boxes. |
| Native child, with or without a `slot` attribute | The reset in the tree containing that child. |
| Shadow internals, including slot fallback content | Only the reset adopted in that shadow root. Its sole host declaration is the [default line height](0011-line-height.md). |
| Element with `is` or `data-reset-skip`, and its descendants | Excluded from the reset in the same tree. A shadow root on that host still opts in independently. |

A plain `div` hosting a shadow root follows the ordinary `div` rules. An unknown tag remains outside the target list. Its name has no effect on the rules for children. There is no registry lookup or list of permitted ancestor names. The two attribute exclusions still require an ancestor check.

As of alpha.16, explicit element names provide this boundary for typed selectors. General selectors, including popovers and visible focus, share the [native element list](0018-selector-order.md). Adding a new attribute or state selector at the outer level could unintentionally style a host.

Alpha.17 initializes one private custom property on every element, including excluded hosts. This prevents a parent from passing its reset decision to an excluded child. The [generated box rules](0018-selector-order.md#generated-boxes) leave that child's own sizing and the sizing of its decorations intact. Reserve `--_plus-pseudo-box` for this mechanism.

## Why

Slot assignment changes where a node is displayed. The node stays in its original tree. With the former automatic exclusion, an unstyled paragraph could gain browser margins just by moving inside a custom tag. Headings, lists, controls and even the [hidden attribute](0010-hidden.md) could change behavior. A shared baseline makes ordinary page content predictable before and after upgrade. Inheritance through a slot, application styles and available space can still change its appearance.

The earlier policy protected components that style assigned children. That concern remains real. The [cascade across encapsulation contexts](https://www.w3.org/TR/css-cascade-5/#cascade-context) gives normal outer author declarations priority over competing normal `::slotted()` declarations, even with zero specificity in a layer. In the [browser comparison](../browser-tests.md#which-margins-change), the host keeps its 13px padding and the internal paragraph keeps its 19px margin. Both assigned paragraphs lose their 17px margins. A universal selector would also erase host padding.

## Migration from alpha.13

For normal content, remove any workarounds that repeat the page reset inside a card. For component-owned controls, load targeted rules in the consumer's tree after the reset. With html+, load [native.css](../integrations.md#html) to keep field borders, padding and focus defaults. A component that must rely entirely on shadow defaults can opt its light DOM out with `data-reset-skip` on its host. Limit the exception to an individual child when possible. This attribute does not block inheritance or other application CSS.

The [component tests](../../tests/components.spec.mjs) cover upgrades, moving nodes, slots, live opt-outs, closed roots and nesting. [Naos](../../tests/naos.spec.mjs) and [html+](../../tests/htmlplus.spec.mjs) exercise real components. The [benchmark](../../benchmarks/README.md) retains the previous selector as a control. Compare equal-layout cases when attributing timing changes to selectors.

## Changes

- 2026-12-27 — Recorded the automatic boundary and the limits of the scope and performance experiments.
- 2026-12-27 — Clarified line-height inheritance and local overrides in ADR-0011.
- 2026-12-28 — Replaced implicit tag and slot boundaries with a shared native baseline and explicit subtree exceptions. Documented migration for component-owned controls.
- 2026-12-28 — Documented how the smaller set of rules using the native element list preserves the same boundary.
- 2026-12-28 — Reserved the internal generated-box property and documented initialization on excluded elements.

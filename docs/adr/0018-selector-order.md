# ADR-0018 · Put local filters before the shared selector

**accepted** · Created 2026-12-28 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Write nested element and state filters as `:where(table)&` or `:where(:focus-visible)&`. Keep the two selectors adjacent. Put pseudo-elements last, as in `:where(input[type=file i])&::file-selector-button`. The unfiltered [box rule](0003-boxes-and-spacing.md) remains `&, &::before, &::after`.

The [nesting selector](https://www.w3.org/TR/css-nesting-1/#nest-selector) represents the enclosing rule. Within a compound selector both conditions apply to the same element. Moving `&` past this local filter preserves the matched set and [specificity](0001-package-and-cascade.md). A space would introduce a descendant combinator. Omitting `&` would also imply nesting under a descendant combinator, allowing excluded descendants to match.

## Why

With the [light DOM policy](0002-component-boundaries.md) in place, Chromium still spent substantial time matching rules that rarely applied. A local filter such as `:where(sub, sup)` is short. The parent includes the supported element list and both direct and ancestor exclusions. In a Chromium trace the two orders produced the same attempts and hits, but time spent on unsuccessful matches fell sharply with the local filter first. This is consistent with earlier rejection of irrelevant elements. CSS specifies matching semantics and leaves evaluation strategy to the engine.

In the [html+ playground measurements](../../benchmarks/results/selector-order.md), changing only the selector order roughly halved the median synchronous time per theme change in Chromium. Other engines showed smaller differences that varied between runs. Rule counts alone did not predict these costs. Tailwind Preflight has different matching and layout behavior.

## Alternatives and consequences

- Expanding the parent into every rule retained the expensive checks. Splitting each list into individual selectors reduced attempts but greatly increased the size of the tested Vite output.
- Putting the element's `box-sizing` directly on the parent saved one match attempt per candidate in Chromium. Its timing advantage was small and inconsistent across engines. Keep one declaration for all three boxes.
- A universal box rule would also apply to custom hosts and explicit opt-outs. Removing generated boxes would change the size of styled decorations. Keep those variants as diagnostics only.

The [rule omission study](../../benchmarks/results/omissions.md) found that box sizing and ancestor matching share work. Removing either also avoids some of the cost attributed to the other. Keep `:is([is], [data-reset-skip]) *` in the exclusion. Writing `[is] *, [data-reset-skip] *` separately preserved the tested boundaries and helped deep trees in Chromium and Firefox, but slowed the same workload in WebKit. There was no consistent benefit in the html+ playground.

The local filter order is a source convention. Minifiers can rewrite selectors. Recheck both the source and the actual consumer bundle after toolchain changes or engine updates. Revisit this decision if repeated measurements across realistic workloads no longer justify it.

## Verification

The [document tests](../../tests/document.spec.mjs) guard the source order and check element and pseudo-element sizing. The [component tests](../../tests/components.spec.mjs) cover assigned children, host exclusions and opt-in roots. Use the [inventory comparison and benchmarks](../../benchmarks/README.md#comparing-two-versions) when changing selector structure. Keep timings out of pass/fail tests.

## Changes

- 2026-12-28 — Adopted local filters first in alpha.15 after comparing matching costs, layout, computed styles and bundled output. Retained the existing box rule.
- 2026-12-28 — Retained the grouped ancestor check after measuring isolated rules, their interaction and a separate-selector alternative in all three engines.

# ADR-0018 · Put local filters before the shared selector

**accepted** · Created 2026-12-28 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Write nested element and state filters as `:where(table)&` or `:where(:focus-visible)&`. Keep the two selectors adjacent. Put pseudo-elements last, as in `:where(input[type=file i])&::file-selector-button`.

Use the [two attribute exclusions](0002-component-boundaries.md) as the common parent. They cover each marked element and its descendants. When every branch of a selector names a supported element, attach the rule directly to that parent. This includes `dialog:modal`, editor pseudo-elements and the disabled state nested inside the editor rule. A rule for `table` already excludes autonomous custom tags.

Keep the 115-name list in one nested block for targets that could otherwise include a custom host. It sets [box sizing](0003-boxes-and-spacing.md) on the element and both generated boxes, then covers `[hidden]`, `:focus-visible`, `[popover]` and `:popover-open`. Keep the separate `:host` line height outside both blocks.

Split mixed lists when only one branch needs the native check. In particular, apply popover spacing after the ordinary margin reset, restore centering for open popovers, then allow the forced-color editor rule to restore its border. The element and state selectors retain zero specificity.

The [nesting selector](https://www.w3.org/TR/css-nesting-1/#nest-selector) represents the enclosing rule. Within a compound selector both conditions apply to the same element. Moving `&` past this local filter preserves the matched set and [specificity](0001-package-and-cascade.md). A space would introduce a descendant combinator. Omitting `&` would also imply nesting under a descendant combinator, allowing excluded descendants to match.

## Why

With the [light DOM policy](0002-component-boundaries.md) in place, Chromium still spent substantial time matching rules that rarely applied. A local filter such as `:where(sub, sup)` is short. In alpha.14 and alpha.15 the parent included the supported element list and both direct and ancestor exclusions. In a Chromium trace the two orders produced the same attempts and hits, but time spent on unsuccessful matches fell sharply with the local filter first. This is consistent with earlier rejection of irrelevant elements. CSS specifies matching semantics and leaves evaluation strategy to the engine.

In the [html+ playground measurements](../../benchmarks/results/selector-order.md), changing only the selector order roughly halved the median synchronous time per theme change in Chromium. Other engines showed smaller differences that varied between runs. Rule counts alone did not predict these costs. Tailwind Preflight has different matching and layout behavior.

## Alternatives and consequences

- Expanding the parent into every rule retained the expensive checks. Splitting each list into individual selectors reduced attempts but greatly increased the size of the tested Vite output.
- Keeping the former `&, &::before, &::after` inside the new native block introduced a redundant match for the element. In the [alpha.16 comparison](../../benchmarks/results/native-list.md) declaring `box-sizing` on that block and repeating it for `&::before, &::after` avoided 547 attempts in a Chromium trace. The extra declaration keeps the computed values independent of inheritance.
- A universal box rule would also apply to custom hosts and explicit opt-outs. Removing generated boxes would change the size of styled decorations. Keep those variants as diagnostics only.
- [Restricting generated boxes](../../benchmarks/results/pseudos.md) to the 108 names with visible markers yielded no consistent benefit in html+. An extra exclusion helped some trees dominated by the excluded names but added work on ordinary deep branches. Retain the shared native list.

The [rule omission study](../../benchmarks/results/omissions.md) found that box sizing and ancestor matching share work. Removing either also avoids some of the cost attributed to the other. Keep `:is([is], [data-reset-skip]) *` in the exclusion. Writing `[is] *, [data-reset-skip] *` separately preserved the tested boundaries and helped deep trees in Chromium and Firefox, but slowed the same workload in WebKit. There was no consistent benefit in the html+ playground.

The local filter order is a source convention. Minifiers can rewrite selectors. Recheck both the source and the actual consumer bundle after toolchain changes or engine updates. Revisit this decision if repeated measurements across realistic workloads no longer justify it.

The [originating element experiment](../../benchmarks/results/transfer.md) removed the list and both opt-outs from the pseudo-element selectors entirely. A local custom property with `revert-rule` passed the measured cascade and component checks. Chromium benefited, including in html+. Firefox regressed on the decorated tree and WebKit showed workload-dependent results. The technique also writes a custom property on every element, including excluded hosts, and relies on a newer CSS-wide keyword. Keep the existing selectors in the distributed reset. Recheck decorated and undecorated trees together before adopting any replacement.

Weight [application snapshots and interactions](../../benchmarks/results/transfer.md#application-snapshots) more heavily than a decoration on both sides of every paragraph. Keep the latter as a stress test. Coverage of generated boxes, author overrides and component boundaries remains a correctness requirement even for sparse use. Count document and shadow-root styles separately.

## Verification

The [document tests](../../tests/document.spec.mjs) guard the source order and check element and pseudo-element sizing. The [component tests](../../tests/components.spec.mjs) cover assigned children, host exclusions and opt-in roots. Use the [inventory comparison and benchmarks](../../benchmarks/README.md#comparing-two-versions) when changing selector structure. Keep timings out of pass/fail tests.

## Changes

- 2026-12-28 — Adopted local filters first in alpha.15 after comparing matching costs, layout, computed styles and bundled output. Retained the existing box rule.
- 2026-12-28 — Retained the grouped ancestor check after measuring isolated rules, their interaction and a separate-selector alternative in all three engines.
- 2026-12-28 — Limited the shared element list to general selectors in alpha.16 and changed the box rule to account for the additional nesting level.
- 2026-12-28 — Compared nested and direct alternatives for pseudo-elements. Kept the shared rule and added a repeatable paint inventory.
- 2026-12-28 — Measured five alternatives without repeated filters for generated boxes. Recorded the cascade failures and the cost of actual decorations.
- 2026-12-28 — Prioritized application workloads after comparing three html+ views and a React-based report. Retained the decorated fixture for stress testing.

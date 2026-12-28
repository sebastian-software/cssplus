# ADR-0018 · Put local filters before the shared selector

**accepted** · Created 2026-12-28 · Updated 2026-12-28 · [Living decisions](README.md)

## Decision

Write nested element and state filters as `:where(table)&` or `:where(:focus-visible)&`. Keep the two selectors adjacent. Put pseudo-elements last, as in `:where(input[type=file i])&::file-selector-button`.

Use the [two attribute exclusions](0002-component-boundaries.md) as the common parent. They cover each marked element and its descendants. When every branch of a selector names a supported element, attach the rule directly to that parent. This includes `dialog:modal`, editor pseudo-elements and the disabled state nested inside the editor rule. A rule for `table` already excludes autonomous custom tags.

Keep the 115-name list in one nested block for targets that could otherwise include a custom host. It sets [box sizing](0003-boxes-and-spacing.md) on the element, determines eligibility for both generated boxes, then covers `[hidden]`, `:focus-visible`, `[popover]` and `:popover-open`. Keep the separate `:host` line height outside both blocks.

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

## Generated boxes

Alpha.17 uses the [originating element experiment](../../benchmarks/results/transfer.md). Initialize `--_plus-pseudo-box: initial` on every element. This gives the unregistered property its guaranteed-invalid value and stops it from inheriting across elements. The existing native block sets it to `border-box` for eligible elements at equal specificity, later in source order. Keep the two declarations outside the feature query. Putting the marker in a nested conditional introduced 547 extra matches of the native selector in a Chromium trace.

The pseudo-elements inherit the marker from their own element. With `@supports (box-sizing: revert-rule)`, both use `box-sizing: var(--_plus-pseudo-box, revert-rule)`. The [rollback](https://drafts.csswg.org/css-cascade-5/#revert-rule-keyword) preserves earlier declarations in the same layer on exempt elements. `revert-layer` lost such a declaration in all three engines. A registered, non-inheriting property failed the standalone shadow-root checks.

Check support with the literal keyword. A declaration using `var()` can parse even if the substituted value will be invalid. [MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/css/types/global_keywords.json) lists Chrome 148, Firefox 150 and Safari 27. Browsers without the keyword get the direct nested rule under the opposite query. Both paths use the same element list. The private marker is unused on the fallback path. Do not register it or use it as an application token.

The [release comparison](../../benchmarks/results/alpha17.md) found a consistent Chromium gain in html+ and on deep trees. Firefox regressed on the earlier heavily decorated tree and WebKit showed workload-dependent results. Keep checking both engines on application workloads.

Weight [application snapshots and interactions](../../benchmarks/results/transfer.md#application-snapshots) more heavily than a decoration on both sides of every paragraph. Keep the latter as a stress test. Coverage of generated boxes, author overrides and component boundaries remains a correctness requirement even for sparse use. Count document and shadow-root styles separately.

### Related implementations

- [Basecoat](https://github.com/hunvreus/basecoat/blob/dcb9261d0909a5bb11d14caaf19b96c5088db31c/src/css/components/field.css#L23-L41) initializes a private checkbox offset on the field. Its children read the value with a `revert-rule` fallback and separate feature queries.
- [Google Chrome's progress guide](https://github.com/GoogleChrome/modern-web-guidance-src/blob/c51a67c728c91a5ae30a541af1c99cfc36ed8673/guides/ui-components/progress/guide.md#L144-L152) uses `var(--progress-bar-animation, revert-rule)` on progress pseudo-elements. [Web Platform Tests](https://github.com/web-platform-tests/wpt/blob/9aa0ce30538b3ceae3d8a9e85ed319fcfc159f7b/css/css-variables/revert-rule-in-fallback.html) cover the keyword in variable fallbacks.
- [Cocoar UI](https://github.com/cocoar-dev/cocoar-ui-vue/blob/44802314d8be9db183cfb3cbc38ab72f300eb29b/packages/ui/src/components/select/CoarSelectDropdownPanel.vue#L182-L186) uses a variable for `box-sizing` with `revert-layer` on a select option. The [pinned resets](../../benchmarks/sources.json) include several direct `border-box` rules. We found no exact match for this use of a marker on native elements and a rollback on both decorations in the sources reviewed.

## Verification

The [document tests](../../tests/document.spec.mjs) guard the source order and check element and pseudo-element sizing. The [component tests](../../tests/components.spec.mjs) cover assigned children, host exclusions and opt-in roots. Use the [inventory comparison and benchmarks](../../benchmarks/README.md#comparing-two-versions) when changing selector structure. Keep timings out of pass/fail tests.

## Changes

- 2026-12-28 — Adopted local filters first in alpha.15 after comparing matching costs, layout, computed styles and bundled output. Retained the existing box rule.
- 2026-12-28 — Retained the grouped ancestor check after measuring isolated rules, their interaction and a separate-selector alternative in all three engines.
- 2026-12-28 — Limited the shared element list to general selectors in alpha.16 and changed the box rule to account for the additional nesting level.
- 2026-12-28 — Compared nested and direct alternatives for pseudo-elements. Kept the shared rule and added a repeatable paint inventory.
- 2026-12-28 — Measured five alternatives without repeated filters for generated boxes. Recorded the cascade failures and the cost of actual decorations.
- 2026-12-28 — Prioritized application workloads after comparing three html+ views and a React-based report. Retained the decorated fixture for stress testing.
- 2026-12-28 — Shipped the origin marker behind complementary pseudo-element rules in alpha.17 and tested the fallback in Chromium 145.

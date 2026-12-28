# Selector order in alpha.15

On 2026-12-28 we compared [alpha.14](https://github.com/sebastian-software/cssplus/blob/5d01b1f2795ff4a0712f3824d6b8b366a17148f9/reset.css) with alpha.15. The only functional CSS edit moved 30 local filters from `&:where(…)` to `:where(…)&`. The [decision](../../docs/adr/0018-selector-order.md) applies to both CSS and text imports. [Reproduction steps](../README.md#comparing-two-versions) cover the browser inventory, DOM workloads, theme switch and selector trace.

## Application timings

Median milliseconds per theme change in the [html+ playground](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b). Parentheses give the first and third quartiles for the two CSS Plus versions. [Samples and trace totals](selector-order.json) include the control variants.

| Linux, Playwright 1.62.0 | App alone | Alpha.14 | Alpha.15 | Preflight |
| --- | ---: | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 6.88 | 22.97 (21.88–23.37) | 12.48 (11.18–13.80) | 7.58 |
| Firefox 153.0 | 4.50 | 4.33 (4.17–5.33) | 4.83 (4.33–5.17) | 5.00 |
| WebKit 26.5 | 19.17 | 31.17 (30.17–37.00) | 26.17 (25.00–28.50) | 24.83 |

The Chromium median fell by 10.48 ms, about 46% using unrounded samples. A separate 21-round comparison of the two orders and Preflight gave 21.10 → 11.75 ms in Chromium, 7.17 → 8.00 ms in Firefox and 32.17 → 30.00 ms in WebKit. Firefox and WebKit quartiles overlapped in that repeat. Treat the Firefox difference as unresolved. Recheck it on other hardware before drawing conclusions.

### Method and limits

- Node 24.22.3 on a shared Linux host. Each engine ran separately at 1280 × 900 with reduced motion. The document had 663 elements, or 1,146–1,157 including open shadow roots. We inserted one document stylesheet before app styles. [Raw Preflight](../sources.json) ran in its own layer without Tailwind theme compilation.
- We discarded one warm-up round, then shuffled the eight variants in each of 13 rounds. Each sample averaged six synchronous base/dark changes. Each change dispatched the app's change handler and read geometry and computed color. The interval includes app JavaScript, style recalculation and synchronous layout. Sheet installation, loading and paint are outside it.
- Page dimensions and the reference editor's submitted value, 1px border and 8px by 12px padding agreed within each engine. This checks a sample of the app. The separate [inventory and integration tests](../../docs/browser-tests.md#selector-order) cover the reset contract.
- Preflight uses different targets and declarations. Use it as context. A difference between two medians is workload-specific and cannot be assigned to CSS alone. Small sub-millisecond differences can reverse across runs.

## Why Chromium changed

The two CSS Plus versions each had 32 parsed style blocks containing declarations in Chromium, including conditional rules. Preflight had 34. Counting those blocks misses the work each selector triggers.

| One separately traced theme change | Attempts | Matches | Summed selector time, µs |
| --- | ---: | ---: | ---: |
| Alpha.14 | 10,961 | 2,329 | 14,269 |
| Alpha.15 | 10,961 | 2,329 | 4,571 |
| Preflight | 2,371 | 2,280 | 208 |

For example, Chromium tried the subscript and superscript selector 547 times with zero hits in both versions. The trace attributed 691 µs to `&:where(sub, sup)` and 96 µs to `:where(sub, sup)&`. This is consistent with failing the short filter before doing more work on the shared parent. The full reset still tests many more candidates than Preflight. The trace is one instrumented sample filtered to the injected stylesheet. Its time totals have instrumentation overhead and cannot be subtracted from the application timings.

## Box sizing

These variants ran in the same 13 rounds. Only the first two aim to preserve the same behavior.

| Variant | Chromium | Firefox | WebKit | Effect |
| --- | ---: | ---: | ---: | --- |
| Alpha.15 | 12.48 | 4.83 | 26.17 | One guarded rule for each element and both generated boxes |
| `directBox` | 11.55 | 5.00 | 30.83 | Move the element declaration onto the parent and keep the two pseudo-elements nested |
| `withoutPseudos` | 10.23 | 4.83 | 24.00 | Generated boxes lose the reset |
| `withoutBoxes` | 9.73 | 4.83 | 21.83 | Remove box sizing entirely |
| `universal` | 9.80 | 4.50 | 26.83 | Apply box sizing even to custom hosts and explicit opt-outs |

The direct declaration cut attempts from 10,961 to 10,414. Chromium quartiles overlapped (10.20–12.30 ms vs 11.18–13.80 ms) and the other engines showed no consistent benefit. Even removing the whole rule left a gap to Preflight in Chromium. Keep the [shared box rule](../../docs/adr/0003-boxes-and-spacing.md). The last three variants estimate sensitivity to changing the rule and would break the [boundary or sizing tests](../../tests/document.spec.mjs).

## Large DOM stress test

Median milliseconds for a forced restyle of every descendant. Both trees have 8,192 elements. The [full DOM results](alpha15-dom.json) also include insertion, replacing 512 paragraphs, mixed components and article cards. Use `npm run benchmark:report -- benchmarks/results/alpha15-dom.json` for the interactive report.

| Engine | Levels | Alpha.14 | Alpha.15 | Preflight |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 8 | 216.8 | 84.4 | 27.7 |
| Chromium | 128 | 698.5 | 234.4 | 26.0 |
| Firefox | 8 | 97 | 33 | 9 |
| Firefox | 128 | 285 | 99 | 13 |
| WebKit | 8 | 77 | 63 | 52 |
| WebKit | 128 | 116 | 116 | 51 |

Each [synthetic workload](../README.md#workloads) ran for seven shuffled rounds after one warm-up. The order change helped Firefox here despite the small difference in the playground. Depth still matters for CSS Plus, especially in Chromium and Firefox. Changing depth at a fixed element count also changes branch count. To isolate the remaining ancestor cost use the separate `--diagnose` controls. These stresses do not predict ordinary interaction latency.

## Bundled output

An earlier 11-round Chromium playground check also tested a single CSS entry built by Vite 8.4.6 with default CSS processing. It used the same selector change before the explanatory comment was added. The [samples](selector-order.json) record those exploratory runs separately.

| Source | Raw CSS, ms | Vite CSS, ms | Vite CSS bytes before compression |
| --- | ---: | ---: | ---: |
| Parent first | 23.90 | 25.05 | 26,723 |
| Local filter first | 12.23 | 12.67 | 26,723 |
| Separate selector per list entry | 13.30 | 10.95 | 99,239 |

Splitting groups such as `:where(sub, sup)&` into `:where(sub)&, :where(sup)&` repeats the expanded parent in this build. The larger output and mixed timing results weigh against splitting all lists. These sizes apply to this Vite configuration.

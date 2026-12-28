# Limiting the native element list in alpha.16

On 2026-12-28 we compared alpha.15 (`a76eb7f`) with alpha.16. Both versions use the same two opt-outs. In alpha.16 the 115-name list applies only to element and pseudo-element sizing, hidden content, visible focus, popover spacing and open popover centering. Typed selectors use the opt-outs directly. [ADR-0018](../../docs/adr/0018-selector-order.md) explains the cascade and ordering constraints.

## Theme changes in html+

Median milliseconds per change. Parentheses show the first and third quartiles. The [samples](native-list.json) include the shuffled order and the three additional controls that change box behavior.

| Linux, Playwright 1.62.0 | App alone | Alpha.15 | Alpha.16 | Nested box control | Preflight |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 7.07 | 12.00 (10.93–12.75) | 11.23 (10.09–12.79) | 12.07 | 7.45 |
| Firefox 153.0 | 4.67 | 5.00 (4.67–5.25) | 5.00 (4.58–5.42) | 4.83 | 5.00 |
| WebKit 26.5 | 19.83 | 27.33 (26.67–29.08) | 26.17 (25.00–27.00) | 26.83 | 26.83 |

The app differences are small. The quartile ranges overlap in all three engines. No consistent application speedup follows from these runs. Preflight has different targets and behavior.

The `nestedBox` control limits the list but keeps `&, &::before, &::after` inside it. Compare that column with alpha.15 to isolate the list change, then with alpha.16 to see the effect of placing the element declaration directly on the native block. A separate Chromium trace counted 11,508 selector attempts for the nested control and 10,961 for each release. Moving the element declaration avoided a redundant `&` match on 547 candidates. Trace counts describe one interaction and do not predict elapsed time.

## Full restyle of synthetic trees

Median milliseconds from seven measured rounds per combination. The first two trees contain 8,192 elements each. The catalog has 16,384 elements. The [DOM samples](alpha16-dom.json) also include insertion, partial updates, the mixed component case and computed boundary probes.

| Engine | 8 levels, alpha.15 → .16 | 128 levels, alpha.15 → .16 | Catalog, alpha.15 → .16 | Preflight at 128 levels |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 91.6 → 75.4 | 190.2 → 181.3 | 175.7 → 153.7 | 26.6 |
| Firefox | 39 → 24 | 125 → 95 | 84 → 61 | 14 |
| WebKit | 55 → 52 | 93 → 88 | 127 → 122 | 52 |

Firefox showed the clearest reduction. Deep trees remain expensive. Small changes and insertion had mixed results. For example, replacing 512 paragraphs at 128 levels in Chromium took 27.7 → 31.8 ms. A separate 13-round repeat measured 30.2 → 28.3 ms. In that repeat the deep full restyle measured 181.9 → 170.7 ms. The repeated cases are in `chromiumRepeatMs`. Use the same DOM command with `ENGINES=chromium CASES=small,medium,deep VARIANTS=current,baseline RUNS=13`.

## Consumer build

We passed each stylesheet as a single CSS entry to Vite 8.4.6 using default CSS processing and no project config. The emitted CSS contained the long name list 34 times for alpha.15 and seven times for alpha.16. Sizes in bytes use Node 24.22.3 and default `gzipSync`.

| Version | Source | Source gzip | Vite output | Vite gzip |
| --- | ---: | ---: | ---: | ---: |
| Alpha.15 | 6,934 | 2,568 | 26,723 | 1,546 |
| Alpha.16 | 7,237 | 2,608 | 9,942 | 1,419 |

The source grew by 303 bytes. This Vite build shrank by 63% before compression and 8% with gzip. A separate 11-round playground comparison included both sources and both builds (`viteRepeatMs`, `original` is alpha.15). With the builds, medians changed from 11.65 to 11.43 ms in Chromium, 5.00 to 5.00 in Firefox and 22.00 to 24.67 in WebKit. All three quartile ranges overlapped. Recheck with the target application's bundler.

## Reproduction and limits

Use the [comparison commands](../README.md#comparing-two-versions) and [workload definitions](../README.md#workloads). To inspect the recorded DOM run, use `npm run benchmark:report -- benchmarks/results/alpha16-dom.json`. The [functional comparison](../../docs/browser-tests.md#native-element-list) covers both source and built CSS.

We used one discarded warm-up per panel, deterministic shuffling and sequential headless engines on a shared Linux host. The playground at [abbd1c4](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b) ran 15 measured rounds at 1280 × 900 with reduced motion. Each sample averaged six synchronous base/dark changes with app JavaScript and layout reads. Loading and painting were outside the interval. Within each engine the page dimensions, field padding, border and submitted value agreed. A matching probe cannot guarantee all pages behave identically.

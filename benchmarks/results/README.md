# Ancestor matching in the first alpha

For alpha.17, see [generated boxes and the feature query](alpha17.md).

For alpha.16, see [limiting the native element list](native-list.md), [testing shorter lists for generated boxes](pseudos.md) and [reusing the originating element's decision](transfer.md). For alpha.15, see [selector order](selector-order.md) and [omitting individual rules and groups](omissions.md).

**Historical results.** [ADR-0002](../../docs/adr/0002-component-boundaries.md) replaced the automatic boundary in alpha.14. These measurements and recommendations describe the first alpha only.

**Original recommendation.** Keep the automatic boundary behavior as a compatibility target. Rework its implementation before making this stylesheet the default for large applications. Both the initial insertion and full-tree restyle were expensive in deeply nested Chromium and Firefox fixtures. Changing exclusively to a document-level scope improved some measurements but introduced a large WebKit regression and would leave component-internal adoption unresolved.

The tests used the CSS from commit `68c0f74` on Linux with Chromium 156.0.8078.79, Playwright Firefox 153.0 and Playwright WebKit 26.5. Each time below is a median in milliseconds from seven rounds after warm-up. The [method](../README.md) explains the fixtures and limits. [Raw measurements](benchmark.json) include the shuffled order and computed heights.

## Holding element count constant

The full-tree restyle changed the outline color throughout the tree. Each cell gives the current stylesheet followed by the same declarations with ancestor checks removed. The three trees contain 8,192 elements each. Adjusting depth also changes the number of branches.

| Nested levels | Chromium | Firefox | WebKit |
| ---: | ---: | ---: | ---: |
| 8 | 80.1 / 43.9 | 36 / 16 | 40 / 38 |
| 32 | 137.7 / 41.1 | 59 / 16 | 45 / 36 |
| 128 | 371.7 / 51.1 | 266 / 27 | 58 / 40 |

In the 128-level stress case the ratios were 7.27×, 9.85× and 1.45×. The combined time for inserting the prepared tree and forcing layout was 413.1 / 87.6, 374 / 69 and 140 / 105 ms respectively. Replacing 512 paragraphs cost 48.2 / 30.5, 44 / 28 and 58 / 52 ms. The ratios for a full-tree restyle should not be applied to every interaction.

## Reference stylesheets

Full-tree restyle on the same deep fixture, with the [pinned files](../sources.json) used directly. Reference resets make different style choices, so their geometry and styling work can differ.

| Stylesheet | Chromium | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| Current alpha | 371.7 | 266 | 58 |
| No ancestor checks | 51.1 | 27 | 40 |
| Document scope experiment | 205.5 | 34 | 431 |
| @effective/css | 40 | 23 | 81 |
| @effective/css-reset | 46.6 | 26 | 86 |
| Normalize.css | 39.9 | 22 | 41 |
| modern-normalize | 40.3 | 21 | 74 |
| Tailwind Preflight | 43.6 | 24 | 68 |
| The New CSS Reset | 61.9 | 26 | 93 |
| Browser defaults | 36.3 | 19 | 38 |

## A larger, shallower layout

In the 1,024-card catalog with 16,384 elements, the median impact of ancestor checks was much smaller. The middle 50% ranges overlap for full restyles in all three engines. Treat these differences as indicative. Only the deep chains provide strong evidence of a large slowdown.

| Operation | Chromium | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| Insert | 241.7 / 203.8 | 177 / 176 | 297 / 249 |
| Restyle | 122.6 / 99.1 | 93 / 63 | 178 / 144 |
| Replace 512 paragraphs | 19.6 / 14.9 | 24 / 23 | 26 / 27 |

## Which part of the guard matters?

A [separate diagnostic run](diagnosis.json) used the same deep fixture. The tag and attribute controls retain only one ancestor clause each. Both keep all direct attribute exclusions. Neither control is a full substitute for the current guard.

| Ancestor checks during full restyle | Chromium | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| Neither | 49.3 | 27 | 40 |
| Only element names | 276.5 | 220 | 50 |
| Only attributes | 162.1 | 126 | 47 |
| Both | 393 | 316 | 54 |

Checking the list of allowed ancestors contributed more than checking the group of attributes in Chromium and Firefox. This test cannot attribute a cost to any one attribute. The gates protect distinct cases. Removing the name check would expose default slots and unregistered custom tags. Removing the attribute check would expose nested content in explicit opt-outs and popovers.

The next optimization experiment should reduce repeated ancestor matching while keeping both boundary probes. Evaluate document and shadow-root entry points separately, repeat the catalog test with real application markup, and rerun the component suite before changing the shipped CSS. Verify on physical mobile devices before setting performance budgets.

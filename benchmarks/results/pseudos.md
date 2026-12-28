# Can we narrow the box rule for ::before and ::after?

Keep the shared list in [CSS Plus alpha.16](../../reset.css). Dropping seven names saved time on a tree built to favor that filter. The html+ playground showed no consistent improvement. The extra condition also cost time in ordinary Chromium and Firefox trees. See [ADR-0003](../../docs/adr/0003-boxes-and-spacing.md) and [ADR-0018](../../docs/adr/0018-selector-order.md).

## Which elements produced boxes?

The [inventory](../../inventory/pseudos.mjs) covers the reset's 113 HTML names, the SVG and MathML roots, 40 additional states and four controls. Each case uses a separate document. We measured both sides of each element independently. With CSS Plus installed, the number of names with any visible marker was as follows.

| Linux, Playwright 1.62.0 | One case per name, normal flow | All cases and styles |
| --- | ---: | ---: |
| Chromium 156.0.8078.79 | 86 | 107 |
| Firefox 153.0 | 85 | 103 |
| WebKit 26.5 | 84 | 103 |
| At least one engine | 88 | 108 |
| All three engines | 81 | 98 |

For each name in the 108, we observed both sides somewhere in the tests. The seven names with no visible marker were `audio`, `br`, `iframe`, `svg`, `textarea`, `video` and `wbr`. The ten names with different coverage across engines were `area`, `embed`, `img`, `math`, `meter`, `optgroup`, `option`, `progress`, `select` and `selectedcontent`. The [recording](pseudo-elements.json) includes a separate run without the reset. It produced the same set of 108 names across all cases. In WebKit, `progress` needed author styling to show markers without the reset. Use [the inventory command](../README.md#generated-boxes) to generate a searchable table.

- A successfully decoded image had no markers. A broken image with alternative text painted both in Chromium and Firefox. We checked decoding and natural width separately from the marker pixels.
- Ordinary text inputs had no visible markers. Checkboxes and radio buttons showed both in all engines when restyled with `appearance: none`. A regular single select differed from a multiple or customizable one. The `base-select` cases request the feature and allow native fallback in unsupported engines.
- A canvas with scripting enabled had no markers. With scripting disabled, both `canvas` and `noscript` showed both markers in all three engines.
- A column was observable when its table and column group were exposed as blocks. The `track` probe outside a media element deliberately tests a nonconforming DOM. These cases are conservative signals for a CSS selector that matches by name regardless of ancestry.

[CSS Pseudo-Elements](https://www.w3.org/TR/css-pseudo-4/#generated-content) suppresses generated boxes on replaced elements. Replacement and visibility depend on state and context. A marker can also be clipped, covered or outside the frame. An empty measurement cannot establish that an engine will never generate a box for that name.

## Pixel probes

The script tests normal flow, fixed markers, an author-styled block with explicit dimensions and visible overflow, that block with fixed markers, and `display: contents` with fixed markers. It opens dialogs and details, supplies table and form parents, and includes a slot in an opted-in shadow root. The test style requests different-colored empty inline blocks, each 12px wide with 2px padding per side. It never sets their box sizing.

Each entry records the longest horizontal run of the exact color in a screenshot at device scale 1, in the order `[before, after]`. The run on a div is 12px with the reset and 16px without. A custom host, a customized built-in exclusion and a skipped div keep 16px. An unmarked div yields zero. A computed pseudo style alone cannot demonstrate painting.

## Selector controls

The [runner](../omissions.mjs) changes only the pseudo-element sizing rule. Every restricted variant keeps the original element rule, both opt-outs and the native name check. The reset never sets `content`. The timing fixtures run without marker styles.

| Variant | Treatment |
| --- | --- |
| `current` and `identical` | Alpha.16 with the shared 115-name list, twice to expose run variation |
| `pseudoExclude` | Inside that block, prepend `:not(:where(audio, br, iframe, svg, textarea, video, wbr))` to each `&::before` and `&::after` |
| `pseudoNested` | A second 108-name block with nested `&::before, &::after` |
| `pseudoAll` and `pseudoAllow` | Direct `:where(…)&::before` and `:where(…)&::after` under the exclusions with 115 or 108 names respectively |
| `noPseudos` | Remove sizing on both pseudo-elements. A styled div's two decorations now measure 16px each. |

Comparing the two direct variants isolates list length at equal nesting. The nested positive list saves repeating the names in source. It also introduces another selector for the engine to match.

All four selector variants matched alpha.16 in all 4,770 marker readings per variant (159 cases × five setups × two markers × three engines). The benchmark also checked tree heights, page dimensions, field padding, border and submitted value. These checks cover only the tested states.

## Theme changes in html+

We ran the [playground](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b) with the document reset at `81fade6`, Node 24.22.3 and Playwright 1.62.0 on Linux on 2026-12-28. Median milliseconds per synchronous theme change, six changes per sample, 21 shuffled rounds after warm-up. Includes application JavaScript and a forced layout read. The [full results](pseudos.csv) include quartiles, the bare app, Preflight, mount and partial updates.

| Engine | Alpha.16 | Copy | Exclude 7 | Nested 108 | Direct 115 | Direct 108 | No pseudo sizing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium | 9.42 | 9.73 | 9.60 | 10.65 | 9.33 | 9.45 | 7.70 |
| Firefox | 4.67 | 4.67 | 4.67 | 4.67 | 4.50 | 4.50 | 4.67 |
| WebKit | 22.33 | 23.17 | 22.67 | 22.67 | 22.67 | 23.17 | 19.50 |

The full reset and the exclusion had overlapping quartiles in every engine. The exclusion won 11, 13 and 9 of 21 rounds respectively. The two direct variants were close. Removing the whole rule changes the box model and serves only as a control.

In a separate Chromium trace the current rule had 547 attempts and 487 matches **per pseudo-element selector**. The exclusion and both 108-name versions still had 547 attempts per side, with 478 matches. These counts describe selector matching. They do not measure painted boxes. Total attempts were 10,961 in the original, exclusion and direct variants, 11,508 with the second nested list and 9,867 with no pseudo sizing.

## Synthetic restyles

Median milliseconds per full restyle, 11 shuffled rounds after warm-up. Each fixture has 8,192 elements under a common wrapper. The first two contain only divs and paragraphs. The third is a favorable stress test with 2,048 SVG roots and 2,048 line breaks, exactly half its elements.

| Engine and tree | Alpha.16 | Copy | Exclude 7 | Nested 108 | Direct 115 | Direct 108 | No pseudo sizing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium, 8 levels | 63.7 | 61.3 | 65.1 | 68.7 | 62.8 | 61.5 | 44.5 |
| Chromium, 128 levels | 151.8 | 152.1 | 170.2 | 176.7 | 160.2 | 154.9 | 101.4 |
| Chromium, SVG and br | 59.8 | 61.3 | 54.2 | 70.8 | 62.6 | 61.3 | 45.8 |
| Firefox, 8 levels | 22 | 22 | 24 | 27 | 21 | 22 | 14 |
| Firefox, 128 levels | 86 | 88 | 94 | 105 | 91 | 91 | 45 |
| Firefox, SVG and br | 33 | 31 | 27 | 30 | 31 | 25 | 24 |
| WebKit, 8 levels | 54 | 61 | 52 | 57 | 56 | 60 | 27 |
| WebKit, 128 levels | 88 | 84 | 85 | 82 | 83 | 88 | 52 |
| WebKit, SVG and br | 57 | 57 | 45 | 44 | 58 | 43 | 29 |

The exclusion was faster in 10, 10 and 11 of the 11 SVG-heavy rounds. On the deep tree it won only 2, 2 and 6 rounds respectively. The WebKit deep-tree difference was smaller than the variation between identical sheets. Neither the absolute times nor the mix of elements generalize to all applications.

Use the [reproduction commands](../README.md#generated-boxes) to retest new engines or a different application. Keep time thresholds out of correctness tests.

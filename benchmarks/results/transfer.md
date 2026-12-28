# Can generated boxes reuse the originating element's reset decision?

**Yes in the three tested builds.** A custom property and `revert-rule` let both pseudo-element selectors skip the 115 names and the two attribute exclusions, including the ancestor checks. The originating element still performs those checks. This experiment uses alpha.16 at `0d05a52` and leaves the distributed stylesheet unchanged.

The [alpha.17 comparison](alpha17.md) documents the subsequent adoption with a feature query and direct fallback.

## Candidate

This is the relevant part of [`pseudoRule`](../omissions.mjs), shortened to three native names. The experiment retains all 115 names in the existing block and removes its nested `&::before, &::after` rule.

```css
@layer cssplus.reset {
  * {
    --_plus-pseudo-box: initial;
  }

  ::before, ::after {
    box-sizing: var(--_plus-pseudo-box, revert-rule);
  }

  :not(:where([is], [data-reset-skip], :is([is], [data-reset-skip]) *)) {
    :where(div, p, span)& {
      box-sizing: border-box;
      --_plus-pseudo-box: border-box;
    }
  }
}
```

The universal selector resets an unregistered custom property to its guaranteed-invalid initial value on every element. This stops a parent's decision from leaking into an excluded element. The existing native block sets it later for eligible elements at equal specificity. Both decorations inherit the property from their originating element. A local `box-sizing: content-box` on that element does not affect the decoration's size. When the property is absent, [`revert-rule`](https://drafts.csswg.org/css-cascade-6/) rolls back the current rule. Earlier declarations in the same cascade layer remain available.

This is an experimental internal property, outside the public token API. The universal declaration also reaches custom hosts and explicit opt-outs. A competing declaration using that internal name can alter the result. A production change would need a support policy and a fallback retaining the current selectors in engines without `revert-rule`. Testing `var()` syntax alone cannot detect support for the substituted keyword.

## Boundary checks

The [probe](../transfer.mjs) records the computed box sizing of the element, `::before` and `::after` in 22 states. Each fresh document tests a shadow root in isolation, the document with the reset installed and the same shadow root after document adoption. It covers authored overrides, a registered host, an unknown tag, assigned and exempt children, both opt-outs, toggling attributes and moving a node. The same-layer example intentionally declares a low-specificity decoration inside `cssplus.reset` before the reset.

| Alternative | Diverging states per context compared with alpha.16 |
| --- | --- |
| `pseudoGlobal` — always use `border-box` | 12 of 22, including host and opt-outs |
| `pseudoInherit` — always use `inherit` | 6 of 22, including a content-box override on the element and a border-box host |
| `pseudoMarker` — local variable with `revert-layer` | 1 of 22. The skipped decoration loses an earlier declaration in the same layer |
| `pseudoRegistered` — `@property` with `inherits: false`, then explicit inheritance on the pseudos | 12 of 22 for shadow-only adoption in every engine. With document adoption, 1 in Chromium and Firefox, 11 in WebKit |
| `pseudoRule` — local variable with `revert-rule` | 0 of 22 in every context and engine |
| `noPseudos` — remove the pseudo-element sizing rule | 10 of 22 |

The [recorded comparisons](transfer.json) contain all reference values and the deviations for each variant. Each of the 198 state comparisons covers three computed values. The separate [paint inventory](pseudos.md) measured actual colored markers across 159 cases, five setups and two sides per engine. All three custom property versions matched all 4,770 readings. The additional cascade tests caught differences missed by those fixtures. The `revert-rule` candidate also matched the standard inventory's 152 cases per engine and passed all 222 browser tests in an isolated copy of the project.

## Measurements

On 2026-12-28 we ran Playwright 1.62.0 on Linux with Node 24.22.3, Chromium 156.0.8078.79, Firefox 153.0 and WebKit 26.5. We compared the same [html+ build](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b) and synthetic trees as in the earlier experiments. See the [reproduction commands](../README.md#reusing-the-element-decision) and [full timing data](transfer.csv). Each panel has its own unchanged reset, identical copy, shuffled order and discarded warm-up. Compare medians within each panel. All times are milliseconds.

### Initial alternatives

The first html+ run used 23 rounds of six synchronous theme changes per sample. It included application JavaScript and a forced layout read. No selector tracing was active during timing.

| Engine | Alpha.16 | Copy | Global | Inherit | Local, revert-layer | Registered | No pseudo sizing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium | 8.92 | 9.00 | 7.75 | 8.07 | 7.63 | 7.57 | 7.83 |
| Firefox | 4.67 | 4.83 | 5.00 | 4.67 | 5.17 | 5.17 | 4.83 |
| WebKit | 20.50 | 21.00 | 21.33 | 21.33 | 22.33 | 22.00 | 18.00 |

### Focused comparison

After the same-layer failure, the second run kept the local variable and changed only the fallback keyword. The html+ comparison used 25 shuffled rounds of six theme changes per sample. The other rows measure a full style recalculation on 8,192 elements over 11 rounds. The 8- and 128-level trees contain divs and paragraphs. The two 32-level trees have identical markup, 32 slotted branches, 32 branches for each exclusion and 32 ordinary branches. The decorated case adds two inline blocks per paragraph, 8,192 generated boxes. The timing excludes CSS installation, DOM construction and paint.

| Engine and workload | Alpha.16 | Copy | revert-layer | revert-rule | No pseudo sizing | Faster with revert-rule |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium, html+ | 9.48 | 9.45 | 8.25 | 7.75 | 8.10 | 22/25 |
| Chromium, 8 levels | 61.8 | 60.7 | 45.9 | 46.2 | 45.6 | 10/11 |
| Chromium, 128 levels | 173.1 | 176 | 103.6 | 110.5 | 113.6 | 11/11 |
| Chromium, 32 levels, plain | 100.6 | 94.7 | 68.9 | 69.9 | 70.4 | 11/11 |
| Chromium, 32 levels, decorated | 122.2 | 120.7 | 71.3 | 74.7 | 71.9 | 11/11 |
| Firefox, html+ | 5.17 | 5.83 | 5.17 | 6.00 | 5.33 | 7/25 |
| Firefox, 8 levels | 24 | 23 | 16 | 16 | 15 | 10/11 |
| Firefox, 128 levels | 89 | 92 | 58 | 59 | 61 | 9/11 |
| Firefox, 32 levels, plain | 39 | 37 | 29 | 30 | 24 | 11/11 |
| Firefox, 32 levels, decorated | 68 | 64 | 85 | 90 | 44 | 0/11 |
| WebKit, html+ | 25.83 | 22.33 | 23.67 | 23.67 | 19.33 | 11/25 |
| WebKit, 8 levels | 54 | 54 | 51 | 50 | 27 | 9/11 |
| WebKit, 128 levels | 84 | 92 | 89 | 81 | 56 | 10/11 |
| WebKit, 32 levels, plain | 47 | 46 | 56 | 56 | 32 | 0/11 |
| WebKit, 32 levels, decorated | 58 | 60 | 65 | 62 | 49 | 2/11 |

## Interpretation

- **Chromium.** The html+ median fell by 1.73ms per switch. The interquartile ranges were 8.93–10.45ms for alpha.16 and 7.50–8.17ms for the candidate. On the deep tree the median fell by 62.6ms. The decorated fixture also favored the candidate in all 11 rounds.
- **Firefox.** The candidate improved the deep tree by 30ms. On otherwise identical mixed trees, enabling decorations turned a 9ms gain into a 22ms loss. The candidate lost all 11 decorated rounds. The html+ median rose by 0.83ms, with overlapping quartiles and a 0.66ms difference between identical controls.
- **WebKit.** The html+ median fell by 2.16ms but the two unchanged copies differed by 3.50ms. The candidate won 11 of 25 rounds. Both mixed trees were slower with the candidate. The strongest regression was the plain mixed case at 47ms versus 56ms.

Insertion and partial updates behaved differently. For the decorated tree, initial insertion went from 167.2 to 111.7ms in Chromium, 78 to 76ms in Firefox and 101 to 105ms in WebKit. Replacing 512 paragraphs in that tree went from 29.1 to 22.9ms, 19 to 21ms and 27 to 30ms respectively. The 22ms Firefox regression in the table applies specifically to a full restyle.

A separate Chromium selector trace recorded 547 attempts per side for the original nested selector and 547 for the plain pseudo-element selector. The new universal initialization added 547 attempts, taking the total from 10,961 to 11,508. Each pseudo-element selector is simpler. The engine can match it without repeating the native list or either opt-out. The extra universal declaration and variable resolution still cost work. The trace counts describe selector matching only. They cannot establish how each engine apportions the time.

## Application snapshots

We checked initial views at 1280 × 900 in the same three engines. The [observations and individual rounds](application-boxes.json) cover the html+ landing page (204 document elements), playground (662), styling recipes (168) and a React-based Playwright report (2,974 elements, 168 test rows). None had an active document decoration in the sampled state. The playground had seven inside open shadow roots, including three hidden decorations. The document selector does not reach these boxes. Adding alpha.16 and switching the playground to dark mode left the counts unchanged.

We examined elements with client rectangles and counted origins with a displayed `::before` or `::after` whose computed content differed from `none` and `normal`. In Chromium a separate DOM layout snapshot confirmed the counts. These are state-specific observations. The approach can miss origins without client rectangles and does not establish how many pixels are visible. Hover, focus or loading states can add decorations. The rendering framework alone does not determine the frequency.

For the already mounted React report, we alternated the root classes `light-mode` and `dark-mode` six times per sample, reading layout and computed colors after each switch. We checked the color change, body height and scroll width. This measures a synchronous CSS theme change on that DOM. It excludes React rendering and paint. The following medians in milliseconds use 19 shuffled rounds after one warm-up.

| Engine | Alpha.16 | Identical copy | Variable with revert-rule | Faster than alpha.16 |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 26.30 | 26.75 | 19.10 | 18/19 |
| Firefox | 9.17 | 9.50 | 9.33 | 7/19 |
| WebKit | 33.33 | 33.00 | 33.50 | 11/19 |

The candidate saved 7.20ms per switch in Chromium. The other two differences were smaller than the difference between identical controls. The results show why even a page without generated boxes can benefit from cheaper selectors.

**Alpha.16 decision.** Prioritize application measurements over the dense synthetic case. Keep the decorated tree as a stress test and the component and cascade checks as correctness requirements. The variable is the leading optimization candidate for modern engines. The distributed stylesheet retains the direct rule under [ADR-0003](../../docs/adr/0003-boxes-and-spacing.md) and [ADR-0018](../../docs/adr/0018-selector-order.md) pending a compatibility decision for `revert-rule`.

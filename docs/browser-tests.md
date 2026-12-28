# Browser test notes

The 0.1.0-alpha.17 run used Linux, Node 24, Playwright 1.62.0, Naos 2.0.1 and the html+ field, atom and switch source modules at revision [c6d601d](https://github.com/sebastian-software/htmlplus/tree/c6d601d8cac2d96cfa47a7d4d01617e185312c1b). Pages ran headless at 1280 × 900 except the mobile text cases at 390 × 844 and the generated box test at 1344 × 672. Each project ran 75 cases, including a CSS asset consistency check.

| Engine | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 75 | 0 | 0 |
| Firefox 153.0 | 75 | 0 | 0 |
| Playwright WebKit 26.5 | 75 | 0 | 0 |

## Generated boxes

Alpha.17 matched alpha.16 in all 152 element inventory cases per engine. The [transfer runner](../benchmarks/transfer.mjs) checked 22 states in each of three adoption contexts in all three engines. All 198 comparisons and 4,770 individual marker measurements agreed with the previous stylesheet, the forced fallback and the ungated variable approach. The fallback test substitutes an unsupported value in both feature queries.

Chrome Headless Shell 145.0.7632.6 returned false for `CSS.supports("box-sizing", "revert-rule")`. It passed seven targeted checks covering light and shadow DOM, opt-outs, generated boxes, an html+ integration and Naos. Only the direct nested rule was active. A Vite 8.4.6 build of the package retained that behavior in Chromium 145 and matched all 152 inventory cases per current engine. Playwright WebKit is a test build, independent of the Safari release version. See the [performance comparison](../benchmarks/results/alpha17.md).

The [inventory tests](../tests/inventory.spec.mjs) measure colored pixels on both sides of a styled checkbox, a slot in an adopting root and fallback content. They also check loaded images, a custom host, both explicit opt-outs and an unmarked control. The [full paint inventory](../benchmarks/results/pseudos.md) runs separately across 159 cases and five style configurations, with and without CSS Plus.

The [document tests](../tests/document.spec.mjs) exercise separate overrides on the element and its decorations, and exempt elements with declarations in earlier layers and in the same layer. The [originating element comparison](../benchmarks/results/transfer.md) repeats these checks with live opt-outs, moves between subtrees and shadow roots that adopt the sheet independently.

## Native element list

Alpha.16 matched alpha.15 for all 152 inventory samples across 113 HTML element names in each engine. A separate Vite 8.4.6 build also matched the source for every recorded property and passed the four focused cases below in each engine. All six html+ integration tests per engine also passed with [abbd1c4](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b). These comparisons cover the [inventory](../inventory/measure.mjs) and complement the [performance measurements](../benchmarks/results/native-list.md).

- The [component tests](../tests/components.spec.mjs) toggle both exclusions in the document and an adopting shadow root. They check a table, an input, a paragraph, hidden content and a custom child. Another case opens native, custom and excluded popovers. A lower layer makes accidental resets observable even when browser defaults would also center a popover.
- The [keyboard tests](../tests/focus.spec.mjs) verify that a focusable custom host keeps its own ring while the native child gets the document ring. The [forced color tests](../tests/forced-colors.spec.mjs) cover an editor carrying the popover attribute.
- The [benchmark tests](../benchmarks/omissions.test.mjs) check which selectors depend on the shared list. Run them with `node --test benchmarks/omissions.test.mjs`.

## Selector order

Alpha.15 applies [ADR-0018](adr/0018-selector-order.md) to all 30 nested local filters. The [inventory comparison](../benchmarks/README.md#comparing-two-versions) found identical native and reset values to alpha.14 for 152 samples covering 113 HTML element names in each engine. This checks the properties in [measure.mjs](../inventory/measure.mjs). It cannot establish equivalence for every possible page.

The [document tests](../tests/document.spec.mjs) check both generated boxes on an ordinary element, a custom host, its native child, and the roots and descendants of both opt-outs. In alpha.15, all six [html+ tests](../tests/htmlplus.spec.mjs) per browser passed against [abbd1c4](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b). The [timing study](../benchmarks/results/selector-order.md) runs separately.

## Forced colors

The [forced color tests](../tests/forced-colors.spec.mjs) switch between a higher contrast preference, forced colors and ordinary rendering. They cover the input type list, buttons, file selection including its pseudo-element, select lists, disabled fieldsets and application overrides. Independent swatches resolve the engine's own `FieldText` and `GrayText` colors. At the top center of an empty input, a screenshot checks the 1px border before focus and the separate 2px ring and 2px gap after Tab.

An opted-in shadow root gets the same border. The document rule applies to assigned inputs in both kinds of slot. It skips custom tags and explicit opt-outs. A [real html+ field](../tests/htmlplus.spec.mjs) retains its disabled styles with the native stylesheet after the reset. See [ADR-0017](adr/0017-forced-colors.md).

Emulation verifies the media query and rendering in these builds. WebKit left a separate color and shadow probe unchanged. Before release, check light and dark Windows contrast themes with empty, disabled, read-only and focused fields. Include compact buttons and file selection, which have no new border rule.

## Color scheme opt-in

The [scheme tests](../tests/color-scheme.spec.mjs) compare resolved input colors before and after the reset, in the document and in a shadow root. HTML metadata and CSS both allow a live system change. A fixed scheme, a local override and its removal all use the expected native palette. The [html+ test](../tests/htmlplus.spec.mjs) limits the opt-in to a form, overrides one field and checks its focus, value and sibling. See [ADR-0016](adr/0016-color-scheme.md).

## Reduced motion

The [motion tests](../tests/reduced-motion.spec.mjs) compare the browser defaults before and after the reset in the document and an opted-in shadow root. Under both emulated preferences, application rules retain their timing, pseudo-element animation and scroll behavior. A button with a local media query removes both the transition and its delay under `reduce`. A [real html+ switch](../tests/htmlplus.spec.mjs) also follows changes without losing its submitted state. See [ADR-0015](adr/0015-reduced-motion.md).

## Visible focus

The [focus tests](../tests/focus.spec.mjs) use Tab to visit a button, link, text input, checkbox, select, textarea and focusable div. A vertical pixel strip above a button verifies a two-pixel line matching an independent accent swatch and a two-pixel gap in both color schemes. The tests also check pointer behavior, application overrides, native restoration, opt-outs, shadow roots and slots. Forced-color emulation checks geometry and preserves the engine's original `forced-color-adjust` value. WebKit exposed no value for that property.

The [shared token tests](../tests/htmlplus.spec.mjs) tab between a plain input and an html+ field with `native.css` loaded after the reset. Setting `--plus-ring` on the form gives both the same green ring. A host override turns just the field purple. Removing the host and form declarations restores the inherited color first, then the field’s neutral gray and the plain input’s system accent. The standalone tests also cover an explicitly reset token, an opted-in shadow button and a projected button that recovers its component outline when the host opts out.

In a separate experiment, we sampled the rendered ring and adjacent solid surface after Tab at device scale 1. We calculated the WCAG contrast ratio from the resulting sRGB pixels. The values describe these environments. The test suite avoids hard-coding platform colors.

| Browser | Accent | On white | On dark Canvas | On `#0060df` |
| --- | --- | ---: | ---: | ---: |
| Chromium | `#0075ff` | 4.21:1 | 4.45:1 | 1.33:1 |
| Firefox | `#0060df` | 5.62:1 | 3.04:1 | 1.00:1 |
| WebKit | `#007aff` | 4.02:1 | 4.15:1 | 1.40:1 |

On the blue surface, `contrast-color(#0060df)` yielded white at 5.62:1 in all three engines. The [optional 30% OKLab tint](element-defaults.md#visible-focus) produced `#c3d9fc` at 3.92:1. On `#757575` the same tint gave only 3.21:1. The input must describe the color behind the ring. Different palettes and backgrounds need their own checks. See [ADR-0013](adr/0013-visible-focus.md).

## Mobile text sizing and zoom

The [mobile tests](../tests/mobile-text.spec.mjs) check both spellings of [text adjustment](adr/0012-mobile-text-sizing.md). Chromium accepted 100% and inherited it through the host and shadow content. An application rule restored `auto`. Firefox and WebKit on Linux did not accept the percentage, so they retained their original computed values.

All three engines scaled 0.875rem text from 14px to 28px when the root font size doubled. Chromium also received two touch points moving apart. The visual viewport scale increased while the computed font size remained 28px. The test drives input through Chromium's DevTools protocol and never sets a zoom factor.

Playwright enables mobile emulation for Chromium and WebKit. Firefox uses a narrow viewport. Only Chromium receives the simulated pinch. Device rotation, OS text settings and actual touch zoom still need checks on iOS and Android.

## Which margins change?

The test component sets a 13px host padding and a 17px margin for both kinds of slotted paragraph. Its internal paragraph has its own 19px margin. The [same test](../tests/components.spec.mjs) measures all four cases. The negative control is a deliberately universal rule in a layer.

| Styles | Host padding | Named slot | Default slot | Internal paragraph |
| --- | ---: | ---: | ---: | ---: |
| Component alone | 13px | 17px | 17px | 19px |
| Document reset | 13px | 0px | 0px | 19px |
| Reset with `data-reset-skip` on host | 13px | 17px | 17px | 19px |
| Universal control added | 0px | 0px | 0px | 19px |

The [cascade context rule](https://www.w3.org/TR/css-cascade-5/#cascade-context) gives normal outer author declarations priority over competing inner declarations. The document reset skips custom tags and matches their native children. Inheritance through a slot can still change the result.

An early experiment used `@scope (:root, :host)` with a lower limit on unknown elements. On this Firefox build, native paragraphs in the shadow root retained their default margin. The same probe reset them in Chromium and WebKit. The current CSS checks only `[is]` and `[data-reset-skip]` on ancestors. Inline stylesheets and constructed sheets both work in the tested builds.

### What happens to html+ fields?

In the [html+ tests](../tests/htmlplus.spec.mjs) a registered field's native input, textarea and select have a 0px border and 0px padding with the document reset alone. Adding `@plus/html/native.css` in the same tree after the reset restores a 1px border and 8px vertical and 12px horizontal padding at a 16px root size. The unwrapped input keeps its zero padding. Edits survive the stylesheet change and submission. A host opt-out preserves the slotted input's original padding even without the native stylesheet.

## Which line height reaches the component?

The [line-height decision](adr/0011-line-height.md) is tested with 16px type inside a section with a line height of 2. A child label uses 20px type. The default slot receives an unstyled span and a named slot receives one with its own multiplier of 1.5. An internal container declares 1.25.

| Source of host line height | Host | Label | Default slot child | Styled slot child | Internal container |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inherited from the section | 32px | 40px | 32px | 24px | 20px |
| Component adopts cssplus | 16px | 20px | 16px | 24px | 20px |
| Local host rule sets 1.5 | 24px | 30px | 24px | 24px | 20px |
| Page targets the host directly with 1.75 | 28px | 35px | 28px | 24px | 20px |

The [document test](../tests/document.spec.mjs) measures a two-line navigation label and a paragraph with an application-supplied line height. The inventory compares the document root and head against their native values separately from the body. Single selects and their descendants kept normal line height in the three tested builds. The option in a multiple select inherited the body value in WebKit and kept normal line height in Chromium and Firefox. Some Firefox text inputs resolved to 19px with a 16px font. The test compares these with a reference input using the same font and an explicit multiplier of 1.

The [html+ test](../tests/htmlplus.spec.mjs) also checks host box sizing. A separate [WebKit probe](https://github.com/sebastian-software/cssplus/actions/runs/52171711588) adopted a fresh sheet in each of several field instances. With `:where(:host) { line-height: 1 }`, the field switched from content-box to border-box. With plain `:host`, the box stayed content-box. This observation applies to the tested WebKit build and field styles.

## Coverage

The [decision index](adr/README.md) links the rationale to these checks. The [separate form comparison](form-controls.md) measures six other resets and exercises textarea handles in two writing modes. It runs independently of the regression suite.

- [Component tests](../tests/components.spec.mjs) cover an unregistered tag, upgrades, light DOM, slot reassignment, moving a paragraph, an explicit boundary, an unmarked native host, open and closed roots, fallback content, nested components and an opt-in slot rule. Hidden content, fieldsets, embedded media and preformatted blocks are checked before and after shadow-root adoption. A bare div and its projected paragraph receive the reset unless an explicit exception applies.
- [Document tests](../tests/document.spec.mjs) check declared layer order, RTL, vertical text, native form controls, keyboard focus, overlay geometry, image widths, generated boxes, marker removal on nested lists, restored numbering, cascade keywords and application overrides. Tests exercise `hidden` with competing grid and inline styles, attribute removal and fragment navigation into `hidden="UNTIL-FOUND"`.
- [Form tests](../tests/forms.spec.mjs) cover padding and type changes, inherited tracking, light and dark control palettes, disabled and read-only states, number stepping, form data, single and multiple selects, file selection and RTL spacing, narrow block and grid columns, doubled font sizes, range keys, textarea rows, writing modes and component isolation.
- [Layout tests](../tests/layout.spec.mjs) check fieldsets in narrow columns, tab positions and scrolling inside preformatted blocks, image and video sizing, iframe and audio dimensions, PNG embeds and objects, vertical writing, hidden media, table gaps, and a painted sticky header border after scrolling. Flex cases cover a German compound, raw and linked URLs, Arabic and Japanese. The tests verify discretionary breaks and author control over hyphenation without assuming an installed dictionary.
- [Inventory](../tests/inventory.spec.mjs) records 27 computed properties on 152 samples, including 113 named HTML element types, before and after the reset in the same engine. It records a JSON attachment per browser. The test checks the [element-level contract](element-defaults.md), including selected properties that should keep their native values.
- [Naos](../tests/naos.spec.mjs) and [html+](../tests/htmlplus.spec.mjs) tests use compiled components. For the full run, set the source checkout path as described in the [integration guide](integrations.md#html).

## Before a stable release

Test Safari on macOS and iOS, Android devices, forced colors, zoom, find-in-page with hidden-until-found and screen reader behavior. In particular, check how VoiceOver announces lists without markers, with and without an explicit list role. Measure selector matching on large and deeply nested applications. Check minimum supported browser versions and review the native target list when adding elements. No upstream repository changes or registry publication are required for these checks.

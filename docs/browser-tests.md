# Browser test notes

The 0.1.0-alpha.8 run used Linux, Node 24, Playwright 1.62.0, Naos 2.0.1 and the html+ field and atom source modules at revision [a72fdf0](https://github.com/sebastian-software/htmlplus/tree/a72fdf0a95d1dffcb8dc13d17b57abdcb18f8c7e). All pages ran headless at 1280 × 900. Each project ran the same 45 cases, including a CSS asset consistency check.

| Engine | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 45 | 0 | 0 |
| Firefox 153.0 | 45 | 0 | 0 |
| Playwright WebKit 26.5 | 45 | 0 | 0 |

## Which margins change?

The test component sets a 13px host padding and a 17px margin for both kinds of slotted paragraph. Its internal paragraph has its own 19px margin. The first three rows below are measured by the same test. The negative control is a deliberately universal rule in a layer.

| Styles | Host padding | Named slot | Default slot | Internal paragraph |
| --- | ---: | ---: | ---: | ---: |
| Component alone | 13px | 17px | 17px | 19px |
| Document reset | 13px | 17px | 17px | 19px |
| Universal control added | 0px | 0px | 0px | 19px |

The [cascade context rule](https://www.w3.org/TR/css-cascade-5/#cascade-context) gives normal outer author declarations priority over competing inner declarations. A low layer and zero specificity still allow accidental changes to a host or its assigned children. The reset avoids matching these elements.

An early experiment used `@scope (:root, :host)` with a lower limit on unknown elements. On this Firefox build, native paragraphs in the shadow root retained their default margin. The same probe reset them in Chromium and WebKit. The current CSS checks ancestors via selectors in each tree and works with inline styles and constructed sheets in the tested builds.

## Coverage

The [decision index](adr/README.md) links the rationale to these checks. The [separate form comparison](form-controls.md) measures six other resets and exercises textarea handles in two writing modes. It runs independently of the regression suite.

- [Component tests](../tests/components.spec.mjs) cover an unregistered tag, upgrades, light DOM, slot reassignment, moving a paragraph, an explicit boundary, an unmarked native host, open and closed roots, fallback content, nested components and an opt-in slot rule. Hidden content, fieldsets, embedded media and preformatted blocks are checked before and after shadow-root adoption. A bare div keeps its host padding, while a paragraph projected into it is still reset.
- [Document tests](../tests/document.spec.mjs) check declared layer order, RTL, vertical text, native form controls, keyboard focus, overlay geometry, image widths, generated boxes, marker removal on nested lists, restored numbering, cascade keywords and application overrides. Tests exercise `hidden` with competing grid and inline styles, attribute removal and fragment navigation into `hidden="UNTIL-FOUND"`.
- [Form tests](../tests/forms.spec.mjs) cover padding and type changes, inherited tracking, light and dark control palettes, disabled and read-only states, number stepping, form data, single and multiple selects, file selection and RTL spacing, narrow block and grid columns, doubled font sizes, range keys, textarea rows, writing modes and component isolation.
- [Layout tests](../tests/layout.spec.mjs) check fieldsets in narrow columns, tab positions and scrolling inside preformatted blocks, image and video sizing, iframe and audio dimensions, PNG embeds and objects, vertical writing, hidden media, table gaps, and a painted sticky header border after scrolling. Flex cases cover a German compound, raw and linked URLs, Arabic and Japanese. The tests verify discretionary breaks and author control over hyphenation without assuming an installed dictionary.
- [Inventory](../tests/inventory.spec.mjs) records 27 computed properties on 152 samples, including 113 named HTML element types, before and after the reset in the same engine. It records a JSON attachment per browser. The test checks the [element-level contract](element-defaults.md), including selected properties that should keep their native values.
- [Naos](../tests/naos.spec.mjs) and [html+](../tests/htmlplus.spec.mjs) tests use compiled components. For the full run, set the source checkout path as described in the [integration guide](integrations.md#html).

## Before a stable release

Test Safari on macOS and iOS, Android devices, forced colors, zoom, find-in-page with hidden-until-found and screen reader behavior. In particular, check how VoiceOver announces lists without markers, with and without an explicit list role. Measure selector matching on large and deeply nested applications. Check minimum supported browser versions and revisit the HTML ancestor list when adding elements. No upstream repository changes or registry publication are required for these checks.

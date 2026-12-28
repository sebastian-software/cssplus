# Element defaults in 0.1.0-alpha.17

Use this guide to inspect or override defaults. The [living decision records](adr/README.md) explain the choices, including the [cascade](adr/0001-package-and-cascade.md) and [component boundaries](adr/0002-component-boundaries.md).

## Why these declarations?

| Declaration | Result |
| --- | --- |
| `margin: unset` | Margin does not inherit. Its initial value is zero. `margin: initial` and `margin: 0` give the same result here. All three are author declarations. |
| `margin: revert` | Rolls back the author origin. An ordinary paragraph can regain its user or browser margins. |
| `margin: revert-layer` | Rolls back the current cascade layer, potentially exposing another author layer. |
| `box-sizing: revert-rule` | Discards the current rule for this property. A previous declaration in the same layer can still win. The [generated box fallback](adr/0018-selector-order.md#generated-boxes) uses this on excluded origins. |
| `font: inherit` | Uses the parent font, including weight, style, size and line height. The heading level in the DOM stays the same. |
| `border: unset` | Resets the border shorthand. The initial border style is none, so the computed width is zero. A later border style alone can expose the initial medium width. |
| `box-sizing: border-box` | Declared width includes padding and borders. With content-box, both add to the specified content width. |

The [CSS cascade specification](https://www.w3.org/TR/css-cascade-5/#defaulting-keywords) defines these keywords. None hides a declaration in developer tools. To leave a property completely absent from the author cascade, omit the rule for that element. See [ADR-0003](adr/0003-boxes-and-spacing.md) for the spacing lists.

## Mobile text sizing

The reset requests a 100% mobile text adjustment on the HTML root, with the WebKit spelling first. It leaves the font size to the application. The value can reach shadow content by inheritance. A component that adopts the reset does not declare a new adjustment on its host.

Use a responsive viewport and leave zoom unrestricted.

```html
<meta name="viewport" content="width=device-width, initial-scale=1">
```

To let the browser adjust text automatically for the entire page or a specific section, use an unlayered rule. Choose the selector for the intended scope.

```css
.prose {
  -webkit-text-size-adjust: auto;
  text-size-adjust: auto;
}
```

Use `html` in place of `.prose` for the whole page. See [ADR-0012](adr/0012-mobile-text-sizing.md) for support and zoom checks.

## Line height

The document reset sets `line-height: 1` on `body`. A component that imports the reset sets the same default on its shadow host. The unitless multiplier follows each element's font size. At 16px it gives 16px of line height. A 20px child gets 20px. A tall icon, a different baseline or a native control can still increase the height of a line or box. For example, [browser tests](browser-tests.md#which-line-height-reaches-the-component) show that single selects can keep normal line height and Firefox can enforce a minimum on single-line editors.

Allow more space for prose, wrapping menu labels, translations and combining marks. For example, these rules can live outside the reset layer.

```css
.prose { line-height: 1.5; }
.menu-description { line-height: 1.3; }
```

Set `body { line-height: normal; }` to use font metrics or `body { line-height: inherit; }` to pick up a value from the document root. See [ADR-0011](adr/0011-line-height.md) and [component overrides](integrations.md#component-typography).

## Inventory

Run `npm run inventory` to generate `inventory.html` and `inventory.json`. The table compares all three engines with and without the candidate CSS. The [fixture](../inventory/elements.html) and [input variants](../inventory/measure.mjs) cover the 113 named HTML elements in the [WHATWG index](https://html.spec.whatwg.org/multipage/indices.html#elements-3) at the time of this experiment, plus MathML and SVG roots. The manifest is a checked-in snapshot. Recheck it when the standard changes. The test suite checks that the fixture still contains each manifest entry.

The 152 samples per engine include all 22 explicit input types and the implicit text input, a listbox, nested table elements, ordinary and modal dialogs, and an open popover. The harness creates selectedcontent programmatically to avoid older select parsers discarding the element. Presence in the DOM does not guarantee feature support. Some nodes produce no layout box. The harness records 27 computed properties and checks selected invariants. It cannot cover every state, pseudo-element or native widget part.

Measured examples before the reset include an 8px body margin with no body padding, 40px list indentation, 1px table cell padding, 2px fieldset inline margins and different checkbox and radio margins across engines. Ordinary divs already have zero margin and padding. No spacing declaration is needed on them. The tests flag new nonzero margins and residual borders on the inventory instead of automatically broadening the reset.

## Form controls

Fieldsets can shrink below their content's intrinsic width. Text inputs (including search, tel, URL, email and password), number, file and range inputs, textareas and selects have `max-inline-size: 100%`. In a wide column, `size` and `cols` still work. In a narrow column a long option, file button caption or filename can be truncated on screen. See the [narrow-column comparison](form-controls.md#narrow-columns).

Give date and time fields and action buttons room for their labels and native parts. Move these fields onto their own row when space runs out. The reset leaves their maximum size alone. For a field that needs its original width in a scrolling container, set `max-inline-size: none`. An explicit minimum can override the cap. A flex or grid wrapper may need `min-inline-size: 0` as well.

The [form decision](adr/0008-forms.md) specifies which fields lose padding. Supply visible boundaries, comfortable hit areas and enough space for native buttons and picker indicators. For example, an application can give its editors more room while preserving the native palette.

```css
.editor :where(input[type="search"], textarea, select) {
  border: 1px solid currentColor;
  padding: 0.5em 0.75em;
}

.editor textarea { resize: both; }
.editor input::file-selector-button { padding: 0.25em 0.5em; }
```

Single selects with omitted `size` or `size="1"` have a minimum block size of one line. Set `min-block-size` explicitly to override it. The native widget can need additional space. Multiple selects, larger listboxes and option indentation stay under browser control. The file button keeps a quarter-em gap before the filename. A theme changing the text color should also choose the background and check disabled, placeholder and focus states.

## Forced colors

When the browser forces a color palette, a shadow or background fill can disappear. CSS Plus draws a 1px solid border in `FieldText` around native editors and selects. Disabled fields use `GrayText`. Read-only fields keep the regular border. The [focus ring](#visible-focus) remains separate. A higher contrast preference alone leaves the reset unchanged.

This default stays in the reset layer. An application rule such as `border: none` still wins. If your field relies on a shadow, provide a visible edge when forced colors are active. For example, an application that removes borders can restore them locally.

```css
.search input { border: none; }

@media (forced-colors: active) {
  .search input { border: revert-layer; }
}
```

With the application rules in the same layer and the reset underneath, `revert-layer` exposes the reset's system border again. Check available space in fixed-height controls. Buttons and file selectors still need their own visible boundaries. See [ADR-0017](adr/0017-forced-colors.md) for the full selection.

## Color scheme opt-in

If your site uses browser defaults, no declaration is needed. A page designed for both schemes can announce support early in the head, before stylesheets load.

```html
<meta name="color-scheme" content="light dark">
```

Alternatively, declare the supported schemes in CSS. The page below follows the system while the receipt always uses a light palette.

```css
:root { color-scheme: light dark; }
.receipt { color-scheme: light; }
```

For a dark-only page, use `color-scheme: dark` on the root. Set text and surface colors together when providing a custom palette. Native controls use the selected scheme, including inside shadow roots that adopt the reset. See [ADR-0016](adr/0016-color-scheme.md) and the [html+ example](integrations.md#html).

## Visible focus

When the browser matches `:focus-visible`, the reset draws a solid 2px outline with a 2px gap. It reads [`--plus-ring`](adr/0014-shared-tokens.md) on the focused element and defaults to the system color `AccentColor`. Browsers without that system color use the text color. Check the contrast on the surface **outside** the control. Keep the four pixels around each target clear of clipping and overlapping content.

Use a complete CSS color. An invalid color such as a bare list of RGB channels can invalidate the declaration. Set the role in each theme where the ring should change. A reference to `--plus-primary` resolves where `--plus-ring` is declared.

```css
.checkout { --plus-ring: var(--plus-primary, #005e50); }
.checkout .summary { --plus-ring: #7834ac; }
.checkout .system { --plus-ring: initial; }
```

If a component owns a uniform surface, it can use [`contrast-color()`](https://www.w3.org/TR/css-color-5/#contrast-color) to select black or white. The feature check preserves the existing ring in older browsers.

```css
.toolbar {
  --surface: #0060df;
  background-color: var(--surface);
}

@supports (outline-color: contrast-color(white)) {
  .toolbar {
    --plus-ring: contrast-color(var(--surface));
  }
}
```

For a tinted ring, try `color-mix(in oklab, oklch(60% 0.18 260) 30%, contrast-color(var(--surface)))` as the color in that example. Mixing reduces contrast. [Measure the result](browser-tests.md#visible-focus) on every surface, including those within a different color scheme. Avoid guessing the background from the button's own fill.

To restore the browser indicator, override both properties. The shorthand leaves the offset untouched.

```css
.toolbar > button:focus-visible {
  outline: revert;
  outline-offset: revert;
}
```

See [ADR-0013](adr/0013-visible-focus.md) for the appearance and accessibility trade-offs.

## Preformatted text

Long lines scroll inside `pre`. A literal tab advances to the next two-space stop, including inside nested `code`. Existing spaces stay intact. For a log viewer that prefers four-space tabs and wrapped lines, override the [defaults](adr/0009-preformatted-text.md) locally.

```css
.logs pre {
  tab-size: 4;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
```

## Hidden content

Use `element.hidden = false` or remove `hidden` to restore the normal display rule. Setting the attribute to the string `"false"` keeps the element hidden. Use `hidden="until-found"` for browser-assisted reveal on supported elements. See [ADR-0010](adr/0010-hidden.md) for the cascade exception.

## Media

Images and videos shrink proportionally along the inline axis. Use `display: inline` on an image that belongs in a line of text. For a fixed crop, set both dimensions and `object-fit: cover`. See [ADR-0005](adr/0005-media.md) for intrinsic dimensions, canvas sizing and visibility exceptions.

The reset applies `max-inline-size: 100%` to `iframe`, `audio`, `embed` and `object` without setting their display or block size. In horizontal text, a 640 × 360 iframe in a 180px column becomes 180 × 360. To keep a known video ratio as the frame shrinks, override the HTML height and supply that ratio.

```css
iframe.video {
  block-size: auto;
  aspect-ratio: 16 / 9;
}
```

Use `max-inline-size: none` on an individual embed when it needs its full size, for example inside a scrolling wrapper.

## Table borders

The reset keeps borders separate with zero spacing. [ADR-0006](adr/0006-tables.md) describes the scrolling and rounded-frame tests behind this choice.

Two adjacent 1px borders draw a 2px divider with `separate`. Put the border on one side of each cell, or use `border-collapse: collapse` on a grid that needs shared lines. The latter resolves conflicting cell borders into one and ignores `border-spacing`. In either model, cssplus resets the table's text indent to zero and inherits its parent's border color.

## Language and wrapping

Paragraphs and headings use `overflow-wrap: anywhere`. Normal line breaks take priority. Emergency wrapping adds no hyphen. See [ADR-0007](adr/0007-wrapping.md) for intrinsic sizing, inheritance and language considerations.

Set the correct HTML `lang` for the document and for passages in other languages. A prose stylesheet can opt into [automatic hyphenation](https://www.w3.org/TR/css-text-3/#hyphenation) where the browser has the necessary language resources. The following example keeps the emergency fallback and marks a literal address explicitly.

```html
<article lang="de" class="prose">
  <p>Die Teilnahmebedingungen stehen auf <span class="url">https://example.org/teilnahme</span>.</p>
</article>
```

```css
.prose p { hyphens: auto; }
.prose :is(.url, code, kbd) { hyphens: none; }
```

CSS cannot distinguish an unmarked URL from a word. An ordinary link can also have a natural-language label. For curated copy, `&shy;` supplies a discretionary hyphen and `<wbr>` supplies a break without a hyphen. If mid-word breaks are unacceptable, set `overflow-wrap: normal` on that text and plan for overflow where hyphenation is unavailable.

## Restoring behavior after the reset

Dialogs and popovers retain [native positioning with automatic margins](adr/0003-boxes-and-spacing.md). Supply your own padding and visible edges.

The reset applies `list-style: none` to `ul`, `ol` and `menu`. Each `li` keeps its native display and inherits the marker from its list. See [ADR-0004](adr/0004-type-and-lists.md) for list semantics in Safari. To restore numbering and leave room for the markers in a text section, style just the list.

```css
.prose ol {
  list-style: decimal;
  padding-inline-start: 2em;
}
```

Links retain their native cue. Headings, emphasis, small print and inline code need appropriate visual styling in the consuming design system. A horizontal rule with no border is invisible until styled. A borderless input can be hard to find. Do not rely on focus indication alone to identify controls.

The CSS requests border-box on all matched native elements. WebKit on Linux can retain content-box on audio controls and track. Chromium and Firefox returned empty computed values on track in the video fixture. Native appearance, platform controls, MathML typography and operating system font choices need independent evaluation.

# Element defaults in 0.1.0-alpha.4

The design goal is to let layout containers own spacing and let authors assign typography independently of heading rank. A selector group lists the elements affected by each property. The outer HTML list and the existing component boundary prevent reset declarations from matching autonomous custom elements and the light DOM they own. The first alpha's performance measurements do not measure this candidate.

## Why these declarations?

| Declaration | Result |
| --- | --- |
| `margin: unset` | Margin does not inherit. Its initial value is zero. `margin: initial` and `margin: 0` give the same result here. All three are author declarations. |
| `margin: revert` | Rolls back the author origin. An ordinary paragraph can regain its user or browser margins. |
| `margin: revert-layer` | Rolls back the current cascade layer, potentially exposing another author layer. |
| `font: inherit` | Uses the parent font, including weight, style, size and line height. The heading level in the DOM stays the same. |
| `border: unset` | Resets the border shorthand. The initial border style is none, so the computed width is zero. A later border style alone can expose the initial medium width. |
| `box-sizing: border-box` | Declared width includes padding and borders. With content-box, both add to the specified content width. |

The [CSS cascade specification](https://www.w3.org/TR/css-cascade-5/#defaulting-keywords) defines these keywords. None hides a declaration in developer tools. To leave a property completely absent from the author cascade, omit the rule for that element.

## Inventory

Run `npm run inventory` to generate `inventory.html` and `inventory.json`. The table compares all three engines with and without the candidate CSS. The [fixture](../inventory/elements.html) and [input variants](../inventory/measure.mjs) cover the 113 named HTML elements in the [WHATWG index](https://html.spec.whatwg.org/multipage/indices.html#elements-3) at the time of this experiment, plus MathML and SVG roots. The manifest is a checked-in snapshot. Recheck it when the standard changes. The test suite checks that the fixture still contains each manifest entry.

The 152 samples per engine include all 22 explicit input types and the implicit text input, a listbox, nested table elements, ordinary and modal dialogs, and an open popover. The harness creates selectedcontent programmatically to avoid older select parsers discarding the element. Presence in the DOM does not guarantee feature support. Some nodes produce no layout box. The harness records 23 computed properties and checks selected invariants. It cannot cover every state, pseudo-element or native widget part.

Measured examples before the reset include an 8px body margin with no body padding, 40px list indentation, 1px table cell padding, 2px fieldset inline margins and different checkbox and radio margins across engines. Ordinary divs already have zero margin and padding. No spacing declaration is needed on them. The tests flag new nonzero margins and residual borders on the inventory instead of automatically broadening the reset.

## Media

The reset pairs `max-inline-size: 100%` with `block-size: auto` on images and videos. An image with intrinsic and declared dimensions of 640 × 360 fits a 240px container at 240 × 135. A maximum alone can leave the HTML height at 360px. Explicit CSS dimensions still win. For a fixed crop, set both dimensions and `object-fit` in the application.

Block display removes the baseline gap under images, videos and canvases. Canvas sizing stays under application control. SVG, picture and audio keep their native display. The display rule skips hidden elements and closed popovers.

## Table borders

All three tested browsers start with `separate` and 2px spacing. Zero spacing removes the gap while each cell keeps its own border. A rounded table frame and a sticky header's bottom border worked with this model. In a separate comparison, switching to `collapse` squared the frame and the header's bottom border scrolled away in all three engines. The header itself stayed in place. See [CSS Backgrounds and Borders](https://www.w3.org/TR/css-backgrounds-3/#border-radius-tables) and the [CSS table border models](https://www.w3.org/TR/CSS22/tables.html#borders).

Two adjacent 1px borders draw a 2px divider with `separate`. Put the border on one side of each cell, or use `border-collapse: collapse` on a grid that needs shared lines. The latter resolves conflicting cell borders into one and ignores `border-spacing`. In either model, cssplus resets the table's text indent to zero and inherits its parent's border color.

## Language and wrapping

Paragraphs and headings use [`overflow-wrap: anywhere`](https://www.w3.org/TR/css-text-3/#overflow-wrap-property). Normal line breaks take priority. When a token cannot fit on a line, the browser may break it between typographic character units without adding a hyphen. Grapheme clusters stay together. These opportunities reduce the minimum intrinsic width in flex and grid layouts. The property is inherited, including by links and potentially by nested components. An explicit `white-space: nowrap` still prevents wrapping.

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

An overlay participates in the spacing and border reset. Centering is restored through automatic margins, using the browser's own position and inset rules. The tests open the elements and check the center to within one CSS pixel. A computed margin can be reported as auto or a resolved pixel value. Position is a better check than string equality here.

The reset applies `list-style: none` to `ul`, `ol` and `menu`. Each `li` keeps its native display and inherits the marker from its list. To restore numbering and leave room for the markers in a text section, style just the list.

```css
.prose ol {
  list-style: decimal;
  padding-inline-start: 2em;
}
```

Links retain their native cue. Headings, emphasis, small print and inline code need appropriate visual styling in the consuming design system. A horizontal rule with no border is invisible until styled. A borderless input can be hard to find. Do not rely on focus indication alone to identify controls.

The CSS requests border-box on all matched native elements. WebKit on Linux can retain content-box on audio controls and track. Chromium and Firefox returned empty computed values on track in the video fixture. Native appearance, platform controls, MathML typography and operating system font choices need independent evaluation.

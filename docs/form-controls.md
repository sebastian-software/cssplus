# Native form controls

[ADR-0008](adr/0008-forms.md) tracks the open decisions. This comparison records what the CSS files do and what the browsers returned on 2026-12-27.

## What we learned from Effective CSS

The [earlier reset](https://github.com/sebastian-software/effective-css-reset/blob/2f76bd143d583876d4901562d98fbdbbecb9a91a/src/reset.css) used an element list, then applied `all: unset` and restored display. It had to restore native appearance for checkbox, radio, range and meter, repair textarea whitespace and size color inputs. It also chose to remove search cancellation and number spinners and to strip the upload button.

The [later reset](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/src/reset.css#L59-L89) took a smaller approach. RST-040 inherits the font and text color on input, button, select and textarea. RST-041 and RST-042 preserve focus indicators and leave the cursor alone. The universal spacing rule clears padding. Native borders remain.

The [comparison](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/docs/css-reset-comparison.md#L49-L54) and [follow-up analysis](https://github.com/sebastian-software/effective-css/blob/f60e4e5826556ad218571d309c59a09cbc9a412c/docs/reset-analysis.md#L227-L237) distinguish the shipped rules from candidates. Logical textarea resizing and a 10em minimum were considered. Neither appears in that reset.

## Other approaches

| Source | Treatment of forms |
| --- | --- |
| [Normalize.css 8.0.1](https://github.com/necolas/normalize.css/blob/fc091cce1534909334c1911709a39c22d406977b/normalize.css) and [modern-normalize 3.0.1](https://github.com/sindresorhus/modern-normalize/blob/076c61bd806ba4770a8d766d8e63903e4fb0dfa6/modern-normalize.css) | Inherit the font family, use 100% font size, line height 1.15 and zero margins. Keep most native styling and target specific button, search and file quirks. |
| [Tailwind Preflight](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/preflight.css) | Clear padding, borders and radii on common controls. Inherit font, features, variations, tracking and color. Use a transparent background and full opacity. Style placeholders, file buttons and picker parts. Restrict textarea resizing to the vertical axis. |
| [The New CSS Reset 1.11.3](https://github.com/elad2412/the-new-css-reset/blob/ee17cbf00ee50c18bce77888678bb2199c88ae73/css/reset.css) | Reset almost everything with `all: unset`, restore display, textarea whitespace and meter appearance. A checkbox still needs additional styling. |
| [Josh Comeau](https://www.joshwcomeau.com/css/custom-css-reset/) and [Andy Bell](https://piccalil.li/blog/a-more-modern-css-reset/) | Comeau inherits the full font. Bell inherits the family and size, adjusts some line heights and gives textareas without `rows` a 10em minimum. These two articles were reviewed separately from the six executable references. |

[html+](https://github.com/sebastian-software/htmlplus/blob/a72fdf0a95d1dffcb8dc13d17b57abdcb18f8c7e/src/native-field-styles.ts) illustrates what a component can own. Its field provides padding, surface, placeholder, focus, invalid, disabled and forced-color rules as a set. A document reset must leave the projected input alone. See the [integration test](../tests/htmlplus.spec.mjs).

## What the browsers returned

The fixture uses 18px type on a 24px line with 1px letter spacing, explicit font features and a variation axis. This table shows computed padding and measured heights under cssplus 0.1.0-alpha.4. Values are in CSS pixels. Padding follows CSS shorthand order.

| Control | Chromium 156 | Firefox 153 | WebKit 26.5 |
| --- | --- | --- | --- |
| Text input padding | 1 2 | 1 2 | 1 |
| Button padding | 1 6 | 1 4 | 2 6 3 |
| Textarea padding | 2 | 2 | 2 |
| Select padding | 0 | 1 4 | 0 |
| Button height | 26 | 26 | 29 |
| Select height | 22 | 23 | 31 |

- **Geometry.** Even with Preflight's zero padding, the select measured 22, 21 and 31px respectively. Padding alone cannot equalize native pickers.
- **Typography.** With cssplus the text input computed to 18px with a 24px line, `"kern" 0` and `"wght" 550` in every engine. Tracking remained `normal`. Preflight reached 1px. The file button is a separate pseudo-element. Its reported settings differed from the surrounding input.
- **Color.** A dark panel uses `#f8fafc` text and intentionally retains a light control palette. With the later Effective CSS reset alone, all three engines computed `#f8fafc` on white for the text input. That pair has about 1.05:1 contrast. The disabled input also took the parent text color. cssplus kept black on white and a distinct disabled color. Preflight paired the inherited color with a transparent background. A full theme or matching `color-scheme` changes the scenario.
- **Native affordances.** With The New CSS Reset the checked checkbox measured 0 × 0 in all three engines. With cssplus and both Effective CSS versions it measured 13 × 13, 14 × 14 and 12 × 12 respectively, matching the native boxes.
- **Resizing.** All three engines reported `both` for the native and cssplus textarea, `vertical` with Preflight and `none` with the two `all: unset` resets. All parsed `resize: block`.

### Can users drag the textarea?

In a separate experiment the probe drags a bottom corner 45px outward and 40px down, trying the opposite corner when necessary. The table shows changes in width × height in Chromium and Firefox. Both returned the same dimensions, although Firefox used the lower left corner for vertical right-to-left writing.

| Writing mode | `both` | `block` | `vertical` |
| --- | --- | --- | --- |
| `horizontal-tb` | +45 × +40 | 0 × +40 | 0 × +40 |
| `vertical-rl` | +45 × +40 | +45 × 0 | 0 × +40 |

Headless WebKit returned no movement even with `both`. A `null` result means the probe saw no size change. This leaves the axis behavior unverified on that platform. Check Safari directly before drawing a conclusion about it.

## Reproduce

After [installing the browsers](../README.md#development), run these commands from the repository root.

```sh
npm run benchmark:fetch
npm run inventory:forms
```

The first command downloads the [six pinned stylesheets](../benchmarks/sources.json). To reuse local copies, skip the download and set `REFERENCES` to their directory. The [probe](../inventory/forms.mjs) renders the same form offline for each stylesheet, for cssplus and for an unreset baseline. It writes `forms.json` with engine versions, control rectangles and computed values. Use `npm run inventory:forms -- path/to/result.json` to keep multiple runs.

These are raw reset files in Linux headless browsers. No Tailwind theme build, Effective CSS fixes layer or application styling is included. Computed styles and box sizes cannot establish painted contrast, pseudo-element support, touch behavior, assistive technology output or native picker usability. See [remaining device coverage](browser-tests.md#before-a-stable-release).

# cssplus

cssplus starts with an element reset for design systems in modern browsers. Apply the same CSS to a page, a component's shadow root, or both. Each root opts in independently. The package has no runtime dependencies.

The reset starts with unitless `line-height: 1` on the document body and on the host of each shadow root that adopts it. Give [multiline text](docs/element-defaults.md#line-height) more room. The application chooses font sizes. Responsive typography is a candidate for a future optional stylesheet.

On the HTML document root, CSS Plus requests `text-size-adjust: 100%` for predictable mobile text sizing. [Keep pinch zoom available](docs/element-defaults.md#mobile-text-sizing) when configuring the viewport.

## Install @plus/css

The source is public. This alpha of `@plus/css` is available as a local tarball and has not been published to npm. The unscoped [cssplus package on npm](https://www.npmjs.com/package/cssplus) is a separate project.

To build the tarball from source, run `npm ci` and `npm pack` in the cssplus checkout with Node.js 24. Install the resulting file in your application, adjusting the path as needed.

```sh
npm install ../cssplus/plus-css-0.1.0-alpha.17.tgz
```

## Document

Load the CSS near the start of your application through a bundler.

```js
import "@plus/css/reset.css";
```

The shorter `import "@plus/css"` loads the same stylesheet. For a shadow root, use [the text export](#component) instead.

For plain HTML, copy [reset.css](reset.css) and use a stylesheet link. The rules live in `@layer cssplus.reset`. Native element selectors have zero specificity. The shadow-only `:host` selector has pseudo-class specificity. Pseudo-elements retain their type specificity. Unlayered application styles take precedence over normal reset declarations.

The [one cascade exception](docs/adr/0010-hidden.md) is `hidden`. On matched elements, `display: none !important` keeps ordinary layout rules from revealing hidden content. Remove the attribute to show the element. The browser handles `hidden="until-found"` and fragment navigation.

If you manage cascade layers, declare their order before loading the reset. In applications upgrading from an earlier alpha, update the reset layer name in the ordering statement.

```css
@layer cssplus.reset, app;
```

- Native HTML elements and their generated boxes use `border-box`. A 100px image with an 8px border on each side stays 100px wide. Set `box-sizing: content-box` on an image to keep all 100px of content.
- Override `box-sizing` on an element and its decorations independently. Browsers supporting [`revert-rule`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/revert-rule) reuse the element's reset decision for `::before` and `::after`. Other supported browsers use the direct selectors automatically. The internal `--_plus-pseudo-box` property is reserved for the reset. See [ADR-0018](docs/adr/0018-selector-order.md#generated-boxes).
- Images and videos shrink to fit their container along the inline axis, with automatic block size. Both are blocks, as is `canvas`. Inline SVG icons keep their native display. Use `display: inline` for an inline image.
- `iframe`, `audio`, `embed` and `object` also shrink along the inline axis. They keep their native display and existing block sizing. See [how to give a video frame an aspect ratio](docs/element-defaults.md#media).
- Tables keep separate borders with zero spacing, reset text indentation and inherit the parent's border color. Use `border-collapse: collapse` for a shared grid.
- Paragraphs and headings allow emergency breaks in long words and URLs. The reset leaves hyphenation to the application. See [language and wrapping](docs/element-defaults.md#language-and-wrapping).
- Long lines scroll inside `pre` blocks. Literal tabs use two-space stops there. See [preformatted text](docs/element-defaults.md#preformatted-text) for overrides.
- Margins come off elements with browser spacing. The reset clears padding on roots, lists, table cells, fieldsets, legends and overlays.
- Fieldsets can shrink. Text and number inputs, textareas, selects, file inputs and range sliders fit their container without stretching small fields. [Leave room for native date and time segments](docs/element-defaults.md#form-controls).
- Buttons, text editors, search, number, date and time inputs, textareas and selects start without padding. Controls inherit letter spacing and keep their native colors. Textareas resize along the block axis. See [form defaults](docs/element-defaults.md#form-controls) for the file button, single selects and exceptions.
- `ul`, `ol` and `menu` start without bullets, numbering or indentation. For meaningful lists, consider `role="list"` on `ul` and `ol` to [preserve list semantics in Safari](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/list-style#accessibility). See [how to restore numbering](docs/element-defaults.md#restoring-behavior-after-the-reset).
- After clearing spacing, ordinary dialogs get automatic inline margins. Modals and open popovers get automatic margins on both axes. Native opening, focus behavior and positioning remain in effect.
- In [forced colors](docs/element-defaults.md#forced-colors), text, number and date/time inputs, textareas and selects get a 1px system border before focus. Buttons and file inputs keep their existing reset.
- Elements matching `:focus-visible` get a solid 2px outline with a 2px offset. The color comes from `--plus-ring` or defaults to `AccentColor`. [Check contrast against the surrounding surface](docs/element-defaults.md#visible-focus) and leave room for the ring.
- The page chooses its [color scheme](docs/element-defaults.md#color-scheme-opt-in). Loading the reset leaves HTML metadata and local theme choices intact.
- The reset leaves animations, transitions and scrolling alone. Enable optional motion [inside the component that owns it](docs/integrations.md#reduced-motion).
- Headings, emphasis, code and controls inherit typography. The reset leaves links underlined and preserves native appearance. It clears borders on controls, horizontal rules, frames and overlays by default. **Supply your own visible control boundaries, separators and typographic hierarchy before shipping.** Native widgets can still draw their own chrome.
- The document reset skips custom tags and applies to their native light DOM children, including named and default slot content. Inside an opted-in shadow root, the only host declaration is the line height. Assigned content can inherit it through the slot. See [component typography](docs/integrations.md#component-typography).

See the [element guide](docs/element-defaults.md) for overrides and the [living architecture decisions](docs/adr/README.md) for the reasoning behind each group of rules. The [form comparison](docs/form-controls.md) records the measurements behind [ADR-0008](docs/adr/0008-forms.md).

## Shared tokens

CSS Plus and [html+](docs/integrations.md#html) use the same `--plus-` prefix. A single declaration on a common ancestor can style the focus ring on ordinary controls and html+ components.

```css
.checkout {
  --plus-primary: #005e50;
  --plus-ring: var(--plus-primary);
}
```

The reset reads only `--plus-ring` and declares no palette. Both packages work independently. See [ADR-0014](docs/adr/0014-shared-tokens.md) for the token contract and [nested themes](docs/element-defaults.md#visible-focus) for overrides.

## Component

Naos client-side components can use the text export directly in a `.wc.tsx` file.

```tsx
import reset from "@plus/css/text";
import panel from "./panel.css?inline";

export const options = { styles: [reset, panel] };

export function Panel() {
  return <article><h2>Title</h2><slot /></article>;
}
```

For Naos prerendering, use the CSS asset with `?inline` and supply the CSS at build time as shown in [the integration guide](docs/integrations.md). A normal JavaScript import alone will not include the CSS in Naos static HTML.

Plain Web Components can share a constructed sheet across instances in one document.

```js
import reset from "@plus/css/text";

const sheet = new CSSStyleSheet();
sheet.replaceSync(reset);

class NoteCard extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = "<article><h2>Note</h2><slot></slot></article>";
  }
}
customElements.define("note-card", NoteCard);
```

The internal heading loses its default margin. The paragraph supplied through a slot follows the document's reset. Adopting the sheet only in the shadow root leaves the paragraph's margin alone. See [caller-supplied content](docs/integrations.md#content-supplied-by-the-caller).

## Boundaries

**Changed in alpha.14.** A native element receives the same reset before and after it moves under a custom tag, even with a `slot` attribute or before the component upgrades. Custom tags themselves stay outside the element list. Each shadow root chooses its own styles. Inheritance through a slot and explicit application styles can still change the result.

Normal document declarations take precedence over normal `::slotted()` rules. When a component styles native children, load its light DOM rules after the reset in the same tree. For [html+ fields](docs/integrations.md#html), use both imports.

```js
import "@plus/css/reset.css";
import "@plus/html/native.css";
```

To keep a widget's own defaults, mark the smallest affected subtree with `data-reset-skip`. For example, `<my-editor data-reset-skip><textarea></textarea></my-editor>` leaves the editor's light DOM alone. Customized built-ins marked with `is` and their descendants also stay outside the reset. Both exceptions apply in the current tree only. They leave inheritance and other stylesheets intact.

See [ADR-0002](docs/adr/0002-component-boundaries.md) for the decision and the [browser notes](docs/browser-tests.md) for tested versions and remaining coverage.

## Development

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm test
npm run inventory
```

`npm run build` creates the JS text export from `reset.css`. Tests and packing run this step automatically. The CSS file is the only source of reset rules.

Run `npm run inventory:pseudos` to see which elements paint `::before` and `::after` with and without the reset. Open `pseudos.html` to inspect individual cases. The [generated box study](benchmarks/results/pseudos.md) compares narrower sizing selectors in three engines.

When a decision changes, revise its [existing record](docs/adr/README.md#updating-a-decision) together with the affected CSS comments, examples and browser tests. For form work, [compare native controls with six pinned resets](docs/form-controls.md#reproduce) using `npm run inventory:forms` after fetching the references.

The html+ tests run when `HTMLPLUS_DIR` points to a source checkout. CI checks out a pinned revision. For a local full run, follow [the integration guide](docs/integrations.md#html). The compiled Naos tests always run.

```sh
npm test -- --project=firefox
npm test -- --reporter=list,html
```

To select an existing compatible executable, set `CHROMIUM_PATH`, `FIREFOX_PATH` or `WEBKIT_PATH`. The test pages run offline.

## Performance

Alpha.16 limits the shared native element list to box sizing, hidden content, visible focus and popovers. Rules such as `:where(table)&` check the local element name and the two opt-outs. The [three-engine comparison](benchmarks/results/native-list.md) covers the playground, deep trees and the effect on generated CSS.

Alpha.15 puts local filters before the shared nesting selector, for example `:where(table)&`. The [html+ playground comparison](benchmarks/results/selector-order.md) measured a drop from 22.97 to 12.48 ms per theme change in Chromium. This includes application code and synchronous layout. [ADR-0018](docs/adr/0018-selector-order.md) explains why the change preserves specificity and component boundaries.

The [DOM benchmark](benchmarks/README.md) compares the CSS with the previous automatic boundary, a control without ancestor checks and six pinned reset files. Historical measurements cover the earlier layout-only alpha. The benchmark runs separately from functional tests. It does not change the distributed CSS.

## License

You may use cssplus under either the [Apache License 2.0](LICENSE-APACHE) or the [MIT License](LICENSE-MIT), at your option.

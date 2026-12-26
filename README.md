# @effective/reset

A small layout reset for modern browsers. Apply the same CSS to a page, a component's shadow root, or both. Each root opts in independently. The package has no runtime dependencies.

**Local alpha.** Build with Node.js 24 and npm. The package name is provisional and the package is private. Run `npm ci` and `npm pack` to produce an installable tarball.

## Document

Load the CSS near the start of your application through a bundler.

```js
import "@effective/reset/reset.css";
```

For plain HTML, copy [reset.css](reset.css) and use a stylesheet link. All rules are in `@layer effective-reset` and have zero selector specificity. Declare that layer first if you manage layer order. Unlayered application styles take precedence.

- Layout containers, headings, paragraphs, figures, quotes and description lists get `border-box`, no margin and no padding.
- Lists keep their marker space. Use `<ul role="list" data-layout-list>` for an explicit layout list without markers and indentation.
- Controls, dialogs, popovers, tables, inline SVG, fonts, focus indicators, motion and colors keep their own defaults. The descendants of dialogs and popovers are also excluded.
- Custom tags and their light DOM are outside the reset. A component can opt in inside its shadow root without affecting its host or projected content.

## Component

Naos client-side components can use the text export directly in a `.wc.tsx` file.

```tsx
import reset from "@effective/reset/text";
import panel from "./panel.css?inline";

export const options = { styles: [reset, panel] };

export function Panel() {
  return <article><h2>Title</h2><slot /></article>;
}
```

For Naos prerendering, use the CSS asset with `?inline` and supply the CSS at build time as shown in [the integration guide](docs/integrations.md). A normal JavaScript import alone will not include the CSS in Naos static HTML.

Plain Web Components can share a constructed sheet across instances in one document.

```js
import reset from "@effective/reset/text";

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

The internal heading loses its default margin. An externally supplied paragraph keeps its original styling. If the component owns a slot's spacing, it can declare a [targeted rule](docs/integrations.md#content-supplied-by-the-caller).

## Boundaries

The reset selects known HTML layout elements and checks that all ancestors in the same tree belong to a list of supported HTML containers. An unknown ancestor stops the reset even before a custom element upgrades. No registry lookup, script, prefix convention or per-component attribute is needed for tags like `hplus-field`.

There are tradeoffs.

- Unknown tags, including future HTML containers, are conservative boundaries. Their light DOM keeps its defaults. The list needs review as HTML evolves.
- A plain `div` with a shadow root looks like any other `div` to document CSS. Use `data-reset-skip` on the host or a surrounding container in that case, or for an ordinary HTML widget. The attribute only affects this reset within the same tree.
- The CSS avoids inherited declarations. Fonts, custom properties and available space can still cross component boundaries. Other application styles remain effective.
- The project targets modern engines with cascade layers, complex selectors and CSS nesting. See [the browser notes](docs/browser-tests.md) for tested versions and remaining coverage.

## Development

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm test
```

`npm run build` creates the JS text export from `reset.css`. Tests and packing run this step automatically. The CSS file is the only source of reset rules.

The html+ tests run when `HTMLPLUS_DIR` points to a source checkout. CI checks out a pinned revision. For a local full run, follow [the integration guide](docs/integrations.md#html). The compiled Naos tests always run.

```sh
npm test -- --project=firefox
npm test -- --reporter=list,html
```

To select an existing compatible executable, set `CHROMIUM_PATH`, `FIREFOX_PATH` or `WEBKIT_PATH`. The test pages run offline.

## Performance

The [DOM benchmark](benchmarks/README.md) compares the CSS against six pinned reset files and isolates ancestor checks with matched controls. The benchmark runs separately from functional tests. It does not change the distributed CSS.

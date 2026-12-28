# Using the reset in component libraries

[ADR-0002](adr/0002-component-boundaries.md) explains why each root opts in independently and which sheet applies to caller-supplied content.

## Component typography

The document sets a line height on `body`. It can reach an unstyled custom element by inheritance. A component that adopts the reset starts with `line-height: 1` on its host, even inside a prose section with a different value. This default belongs to the reset layer. An unlayered component rule can change it.

```css
/* An inline component that follows the surrounding sentence. */
:host { line-height: inherit; }
```

A selector in the page that styles the host directly can still win. For geometry that must survive such overrides, put the declaration on a private internal container in the shadow tree. This also lets the component expose a deliberate override through a custom property.

```css
/* A compact control with an internal label. */
.label { line-height: var(--control-line-height, 1); }
```

Assigned content can inherit values from its slot. A declaration on the assigned element itself takes precedence over that inheritance. See [ADR-0011](adr/0011-line-height.md).

## Reduced motion

Keep each state usable without movement. Add the transition and its delay only when motion is allowed. Use the same rule in an application stylesheet or inside a shadow root that adopts the reset.

```css
.disclosure-arrow { transition: none; }
[aria-expanded="true"] .disclosure-arrow { transform: rotate(180deg); }

@media (prefers-reduced-motion: no-preference) {
  .disclosure-arrow { transition: transform 150ms; }
}
```

Update the content and `aria-expanded` together. The arrow follows that state. Switching to reduced motion during the transition cancels it and leaves the arrow at its new angle. Do not rely on `transitionend` to complete the action. See [ADR-0015](adr/0015-reduced-motion.md).

## Naos

[Naos styling and declarative shadow DOM](https://github.com/sebastian-software/naos-ui/blob/b637d96578fe6d9d0d0b6ef8e2eddb0761c4f7a6/docs/styling-and-dsd.md) describes the two style delivery paths. Keep the reset an author choice per component. A panel with several headings and paragraphs gains a consistent starting point. A small icon or button may gain nothing.

**Client rendering.** Use the [text entry](../README.md#component) or Vite's inline CSS import. Naos compiles the style array into a lazy constructed sheet per component class. Multiple mounted instances share one sheet. Different classes may each include the same reset text in their own sheet. Avoid a raw CSS `@import` inside `replaceSync()`.

**Declarative shadow DOM.** Use the same [panel fixture](../tests/fixtures/panel.wc.tsx) for static and client builds.

```tsx
import reset from "@plus/css/reset.css?inline";
import panel from "./panel.css?inline";

export const options = { styles: [reset, panel] };
```

For the compiler API, pass the resolved style texts under the local binding names. A Node build script can load the package text and the local CSS file like this.

```js
import { readFileSync } from "node:fs";
import { renderDeclarativeShadowDom } from "@naos-ui/compiler";
import reset from "@plus/css/text";

const filename = "src/panel.wc.tsx";
const { html } = renderDeclarativeShadowDom({
  filename,
  source: readFileSync(filename, "utf8"),
  inlineStyles: { reset, panel: readFileSync("src/panel.css", "utf8") },
});
```

The [Naos tests](../tests/naos.spec.mjs) use the actual 2.0.1 compiler and runtime. esbuild resolves CSS imports as text for the client bundle. The static test checks the heading's computed margins before hydration, node identity after hydration and preservation of local padding. This tests the compiler API. The CLI's own package resolution and a full Vite application are separate integration points.

## html+

When upgrading from alpha.13, include the html+ native stylesheet in the same tree as the field. Component registration alone leaves normal `::slotted()` defaults vulnerable to document rules. Import the reset before the native stylesheet. If you declare cascade layers up front, use `@layer cssplus.reset, hp-native, app;`.

```js
import "@plus/css/reset.css";
import "@plus/html/native.css";
import "@plus/html/field";
```

This preserves the base appearance of wrapped inputs, textareas and selects. Plain editors outside `hplus-field` still use the reset. Applications can override either layer with unlayered CSS. If you cannot add document styles, opt out only the component-owned field with `<hplus-field data-reset-skip><input></hplus-field>`.

The two packages share the [`--plus-` namespace](adr/0014-shared-tokens.md). A form can set `--plus-ring` once for native and slotted editors. The html+ host can override the role for its own input. No reset import inside the shadow root is required to inherit a custom property.

```html
<form class="checkout">
  <label>City <input name="city"></label>
  <label for="zip">Postal code</label>
  <hplus-field><input id="zip" name="zip"></hplus-field>
</form>
```

```css
.checkout { --plus-ring: #005e50; }
.checkout hplus-field { --plus-control-height: 48px; }
```

To [opt in](element-defaults.md#color-scheme-opt-in) for this form alone, add the following declarations. Native controls inherit the scheme. The slotted editor also needs colors for its explicit html+ palette.

```css
.checkout {
  color-scheme: light dark;
  --plus-background: light-dark(#fff, #171717);
  --plus-foreground: light-dark(#171717, #fafafa);
}
```

A local `color-scheme: light` on `hplus-field` selects the light pair without changing the adjacent native field. Check borders and focus indicators on both surfaces. See the [html+ styling guide](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/docs/STYLING.md#color-scheme-opt-in).

When upgrading an older html+ theme, replace `--hp-` with `--plus-` in custom property declarations and references. Keep class and element names. See the [html+ migration guide](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/docs/STYLING.md#shared-tokens-with-css-plus).

### Component styles

The [shared styles](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/src/styles.ts) already handle host typography, universal box sizing and forced colors. Keep these declarations. This experimental reset changes typography and clears native borders by default. In [forced colors](adr/0017-forced-colors.md), it gives selected editors a system border inside roots that adopt it. The rule also reaches editors inside html+ fields. The later `hp-native` layer supplies the field’s own disabled and forced-color rules. Keep existing component-specific dimensions and boundaries in unlayered CSS.

For a new component with internal layout, add the reset ahead of its own CSS in the source component.

```tsx
import reset from "@plus/css/text";
import { accordionStyle } from "./accordion-style.js";

export const options = { define: false, styles: [reset, accordionStyle] };
```

This is a proposed integration for the [accordion view](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/src/accordion.wc.tsx). Its heading currently declares its own margin and font. Test for visual parity before removing such declarations. Keep specific control styles and the existing CSS variable contract.

The [field](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/src/field.wc.tsx) contains just a slot. An internal layout reset offers little here. Its input lives in light DOM and [uses explicit slotted styles](https://github.com/sebastian-software/htmlplus/blob/c6d601d8cac2d96cfa47a7d4d01617e185312c1b/src/native-field-styles.ts). The atom mostly renders spans and inherits typography. Prefer opting in where the template uses native blocks.

### Integration tests

To run the [compatibility tests](../tests/htmlplus.spec.mjs) from the project root, provide the html+ source checkout. The tests bundle the registration entry points, their checked-in generated runtime and the native stylesheet source. They do not need an npm installation inside html+.

```sh
git clone https://github.com/sebastian-software/htmlplus.git .fixtures/htmlplus
git -C .fixtures/htmlplus checkout c6d601d8cac2d96cfa47a7d4d01617e185312c1b
HTMLPLUS_DIR=.fixtures/htmlplus npm test
```

The [switch integration](../tests/htmlplus.spec.mjs) exercises both motion preferences with the reset installed in the document and inside the switch. It checks the thumb, keyboard focus and the submitted value.

The editor test checks the reset alone, a host with `data-reset-skip`, then the native styles and an ordinary application override. The field and atom test also adopts a separate reset inside both shadow roots. The field and its input keep the 23px value from `--plus-line-height`. The atom's assigned SVG receives document box sizing. Its internal root span switches to border-box on adoption and its line height changes from 32px to 16px. An explicit `:host { line-height: inherit; }` restores 32px. The test checks dimensions, focus delegation and native form data.

## Content supplied by the caller

A component's own `h2` and a caller's `<p slot="body">` live in different trees. The heading follows the shadow sheet. The assigned paragraph, its descendants and any default slot content follow the sheet in the tree where the caller supplied them. Moving to a named slot or upgrading the host makes no difference to selector matching.

To set custom spacing on a particular assignment, load a targeted rule in the caller's tree.

```css
:where(x-post > p[slot="body"]) {
  margin-block-end: 1rem;
}
```

When the document has no reset, a [shadow rule](../tests/components.spec.mjs) such as `slot[name="body"]::slotted(p)` can supply defaults for directly assigned paragraphs. It cannot reach a paragraph nested in an assigned section. Competing normal document rules win even at zero specificity in a layer. For an independent widget that needs its original defaults, `data-reset-skip` excludes the marked node and descendants in that tree. Its shadow root can still adopt a reset.

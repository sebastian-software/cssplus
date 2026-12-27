# ADR-0011 · Start each participating tree at line height 1

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Set unitless `line-height: 1` on the document body inside the existing element guard. In a shadow root that adopts the same sheet, set it on the host. Both declarations live in `cssplus.reset`. Leave `html` and the rest of the tree to the normal cascade. Headings and controls still follow the parent font under [ADR-0004](0004-type-and-lists.md) and [ADR-0008](0008-forms.md).

## Why

Menus, toolbars and badges often use gap and padding to control spacing. With `normal`, a 16px sans-serif line measured 18–19px in the initial browser comparison. A multiplier of 1 gives 16px for that text and 20px for a 20px child. Setting the multiplier on every element would defeat inherited adjustments inside a prose section.

[Meyer's reset](https://meyerweb.com/eric/tools/css/reset/) also uses 1. [Normalize](https://github.com/necolas/normalize.css/blob/fc091cce1534909334c1911709a39c22d406977b/normalize.css) uses 1.15. [Preflight](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/preflight.css) uses 1.5 on the document root and host. We reserve more generous leading for [text styles](../element-defaults.md#line-height).

## Component boundaries

1. A page rule on an ancestor supplies an inherited value. The shadow reset's host declaration replaces that inherited value. Without adoption, the component remains free to inherit.
2. An unlayered component style can choose its own value or restore inheritance. An explicit rule targeting the host from the page can win over normal inner host styles under the [cascade context rule](https://www.w3.org/TR/css-cascade-5/#cascade-context).
3. Components that rely on a specific value can style a private internal container. Assigned nodes may inherit through a slot. The reset never directly targets them with a slotted selector.

Use plain `:host` inside the reset layer. In the [WebKit comparison](../browser-tests.md#which-line-height-reaches-the-component), wrapping it in `:where()` changed the box sizing of an html+ field even when the rule declared only line height. The host selector therefore has specificity 0-1-0. Unlayered component styles still win.

This decision leaves font family, size, weight, tracking and color under their existing rules. The [integration guide](../integrations.md#component-typography) covers both compact controls and inline components.

## Consequences and verification

Glyphs can extend outside the line box. Provide additional line spacing for multiline text, including wrapped controls, and check translated labels, enlarged text, combining marks and scripts with tall glyphs. Preserve room for [user text spacing overrides](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html). A line-height declaration alone cannot guarantee an exact control height.

[Document tests](../../tests/document.spec.mjs) cover local font sizes, a prose override and the body opt-out. [Component tests](../../tests/components.spec.mjs) check open and closed roots, explicit host rules, private descendants and slot inheritance. The [html+ fixture](../../tests/htmlplus.spec.mjs) exercises a token-driven field and a context-sensitive atom.

## Changes

- 2026-12-27 — Chose a compact default for participating documents and shadow roots. Recorded the limits of host-level isolation.

# ADR-0012 · Set mobile text adjustment to 100%

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Declare `-webkit-text-size-adjust: 100%` followed by `text-size-adjust: 100%` on the HTML document root in `cssplus.reset`. Keep the existing opt-out guard. The property is inherited. A separate import inside a shadow root leaves the component's adjustment alone. Avoid repeating the declaration on hosts or descendants so that local choices can propagate.

## Why

Some mobile browsers automatically enlarge text, for example when fitting a wide page into a narrow viewport. An adjustment factor of 100% asks supporting engines to keep the authored scale. Automatic changes to the size of text in a menu or form can invalidate layout assumptions even with a [unitless line height](0011-line-height.md).

The [Normalize](https://github.com/necolas/normalize.css/blob/fc091cce1534909334c1911709a39c22d406977b/normalize.css) and [Preflight](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/preflight.css) references use the prefixed 100% value. Preflight also targets the host. [The New CSS Reset](https://github.com/elad2412/the-new-css-reset/blob/ee17cbf00ee50c18bce77888678bb2199c88ae73/css/reset.css) uses `none`. We chose an explicit factor at the document level. An application can restore `auto` where the browser's inflation algorithm is desirable.

## Consequences and verification

This setting changes automatic text inflation. It leaves CSS font sizes, browser zoom, user preferences and touch handling under their own controls. An unsupported declaration has no effect. Text can still render at a different size because of browser minimums or user settings. Always allow users to zoom and provide a responsive viewport. See [the integration example](../element-defaults.md#mobile-text-sizing) and [MDN on text-size-adjust](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-size-adjust).

The [browser tests](../../tests/mobile-text.spec.mjs) check support for both spellings, inheritance, overrides, relative font sizes and simulated multi-touch zoom in Chromium. A desktop engine can ignore the property even in mobile emulation. Check real Safari on iOS and Chrome on Android in both orientations, with enlarged system text and pinch zoom. See [test limitations](../browser-tests.md#mobile-text-sizing-and-zoom).

## Changes

- 2026-12-27 — Accepted the 100% document default while keeping page zoom available.

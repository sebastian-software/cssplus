# ADR-0005 · Fit media without changing icon layout

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Use block display for images, videos and canvases. Constrain images and videos to `max-inline-size: 100%` and use `block-size: auto`. Skip the display rule for hidden elements and closed popovers. Keep the native display of SVG, picture and audio.

## Why

Block display removes the baseline gap under standalone media. A blanket rule also changes inline SVG icons in text and buttons. A normal author display rule can even reveal an element the browser hides. The exclusions keep visibility under native control.

A maximum alone can shrink a 640 × 360 image to a width of 240px while the HTML height stays at 360px. Automatic block size lets the image scale to 240 × 135. The logical axes also work for vertical text.

## Consequences

Small media keep their intrinsic size. An application can restore inline images or [set an explicit crop](../element-defaults.md#media). Canvas dimensions remain with the drawing application. See [layout tests](../../tests/layout.spec.mjs) for aspect ratio, writing modes and hiding, and [component tests](../../tests/components.spec.mjs) for icons and projected content.

## Changes

- 2026-12-27 — Recorded the media rules and visibility exceptions from the layout review.

# ADR-0005 · Fit media without changing icon layout

**accepted** · Created 2026-12-27 · Updated 2026-12-27 · [Living decisions](README.md)

## Decision

Use block display for images, videos and canvases. Skip the display rule for hidden elements and closed popovers. Preserve the native display of SVG, picture, audio and embedded documents.

Apply `max-inline-size: 100%` to `img`, `video`, `iframe`, `audio`, `embed` and `object`. Set `block-size: auto` only on images and videos.

## Why

Block display removes the baseline gap under standalone media. A blanket rule also changes inline SVG icons in text and buttons. A normal author display rule can even reveal an element the browser hides. The exclusions keep visibility under native control.

A maximum alone can shrink a 640 × 360 image to a width of 240px while the HTML height stays at 360px. Automatic block size lets the image scale to 240 × 135. The logical axes also work for vertical text.

An iframe can contain a document, a map or a video. Its HTML dimensions say little about the aspect ratio the content needs. Limiting only the inline axis keeps a declared document height and the native audio control height. In a 180px column, all four additional elements fit after the change. The tests use a local PNG for both `embed` and `object` so they have measurable boxes in all three engines.

## Consequences

Small media keep their intrinsic size. An application can restore inline images, [set an explicit crop or specify a video frame ratio](../element-defaults.md#media). Canvas dimensions remain with the drawing application. A narrower player may show fewer controls, and an embedded page can still scroll internally. See [layout tests](../../tests/layout.spec.mjs) for sizing, overrides, writing modes and hiding, and [component tests](../../tests/components.spec.mjs) for projected content.

## Changes

- 2026-12-27 — Recorded the media rules and visibility exceptions from the layout review.
- 2026-12-27 — Extended the inline limit to frames, audio, embeds and objects after the narrow-column comparison.

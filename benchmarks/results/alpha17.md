# Alpha.17 · Reuse the box decision for generated content

[ADR-0018](../../docs/adr/0018-selector-order.md#generated-boxes) adopts the private marker with a feature query on the pseudo-element rules. The [alpha.16 experiments](transfer.md) measured the unguarded version. This comparison uses the shipping stylesheet and the previous reset from `a3c9327`.

## Results

Median milliseconds on Linux with Node 24.22.3 and Playwright 1.62.0 on 2026-12-28. The [recorded samples](alpha17.json) retain the shuffled order and the full-restyle measurements. Each cell shows alpha.16 → alpha.17.

| Engine | html+ theme switch | 8 levels | 128 levels |
| --- | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 10.13 → 8.17 | 64.1 → 52.7 | 168.9 → 115.6 |
| Firefox 153.0 | 4.83 → 5.00 | 25 → 17 | 96 → 60 |
| Playwright WebKit 26.5 | 22.33 → 24.83 | 55 → 50 | 85 → 73 |

The html+ comparison used 21 measured rounds of six synchronous theme changes per sample. Alpha.17 was faster in 19 Chromium rounds, 11 Firefox rounds and 4 WebKit rounds. A separate 29-round WebKit run gave 25.17ms for the previous release, 25.83ms for alpha.17 and 26.33ms for a second identical copy of alpha.17. Alpha.17 won 7 of 29 rounds. The slowdown varied between runs. The WebKit results warrant monitoring on real applications.

The two synthetic trees each contain 8,192 elements. Timings cover a full restyle and forced layout read, excluding paint. The candidate won 9, 9 and 8 of 9 deep-tree rounds respectively. The [decorated fixture](transfer.md#focused-comparison) remains a stress test. Its Firefox regression can matter for applications with many generated boxes.

A separate Chromium trace recorded 10,961 selector attempts for alpha.16 and 11,508 for alpha.17. The new universal initialization added 547 simple checks. Both generated box selectors now avoid repeating the native list and the ancestor exclusions. Moving the marker declaration inside its own nested feature query raised the total to 12,055. The final stylesheet keeps that declaration beside element sizing.

## Reproduction

Use the [local html+ build and references](../README.md#comparing-two-versions). The WebKit repeat ran separately with no Preflight sheet. The [verification notes](../../docs/browser-tests.md#generated-boxes) cover the compatibility path.

```sh
mkdir -p .fixtures/alpha17
out=.fixtures/alpha17
git show a3c9327:reset.css > "$out/alpha.16.css"
export BASELINE="$out/alpha.16.css"
npm run inventory -- "$out/inventory.json"
OUTPUT="$out/verify.json" npm run benchmark:transfer -- --paint --verify
REFERENCES=.fixtures/resets RUNS=21 OUTPUT="$out/playground.json" npm run benchmark:playground
REFERENCES=.fixtures/resets OUTPUT="$out/trace.json" npm run benchmark:playground -- --trace
REFERENCES=.fixtures/resets VARIANTS=current,baseline,preflight CASES=wide,deep RUNS=9 OUTPUT="$out/dom.json" npm run benchmark
ENGINES=webkit OMIT=origin RUNS=29 OUTPUT="$out/repeat.json" npm run benchmark:playground
npm run benchmark:report -- "$out/dom.json"
```

# What changes when one reset rule is removed?

The 2026-12-28 comparison uses CSS Plus alpha.15 (`bd04e1e`), [html+](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b) and the [pinned Preflight](../sources.json). We ran Node 24.22.3 and Playwright 1.62.0 on Linux. See the [complete results](omissions.csv) for quartiles, measured geometry changes and the number of rounds faster than the full reset. [ADR-0018](../../docs/adr/0018-selector-order.md) records the decision.

## Playground

Each new variant started with the complete reset. The first run omitted each of 30 blocks individually, then considered five groups and six selector controls in the same shuffled panel. The second run repeated the most promising cases in a smaller panel. Each sample averaged six synchronous theme changes after installing the sheet. All variants kept the measured page dimensions, field padding, border and submitted value. The document sheet cannot measure the effect of `:host` in an adopting shadow root.

| Chromium 156.0.8078.79, median ms per change | Screen, 15 rounds | Repeat, 31 rounds | Faster rounds in repeat |
| --- | ---: | ---: | ---: |
| Full reset | 12.17 | 12.22 | — |
| Identical copy | 12.18 | 11.55 | 17 |
| Replace native element list with `*` | 9.57 | 9.62 | 26 |
| Remove the whole box rule | 9.52 | 10.05 | 22 |
| Remove box sizing on both pseudo-elements | 9.58 | 10.32 | 22 |
| Remove ancestor checks, keep direct exclusions | 10.00 | 10.37 | 23 |
| Remove both box rule and ancestor checks | 8.13 | 8.95 | 28 |
| Remove text group | 10.27 | 11.23 | 20 |
| Remove control group | 11.07 | 11.62 | 19 |
| Remove control font rule alone | 10.65 | 12.18 | 15 |
| Preflight | 7.03 | 7.37 | 30 |

The most consistent differences involve the broad element list, generated boxes and ancestor checks. The universal selector reaches custom hosts. Removing ancestor checks resets descendants inside opt-outs. Removing the box rule changes how widths and borders interact. None is a drop-in replacement. The control font result illustrates why a promising first measurement needs a repeat. The control group retains shared margin, padding and border rules that also affect other elements. See [group membership](../omissions.mjs).

## Does the effect depend on depth?

Median milliseconds for a full restyle of 8,192 elements in Chromium. The `guard` run used 11 shuffled rounds per tree. All these variants kept the same tree height.

| Variant | 8 levels | 128 levels |
| --- | ---: | ---: |
| Full reset | 77.5 | 185.7 |
| Identical copy | 77.9 | 182.9 |
| Without box sizing | 51.3 | 90.3 |
| Without ancestor checks | 62.8 | 66.8 |
| Without both | 45.5 | 46.1 |

At 128 levels, removing the ancestor check saved 118.9 ms with the box rule present and 44.2 ms with it absent. The shared parent is used by the element, `::before` and `::after`. The two effects overlap. Adding the savings from separate removals would overestimate the joint effect. Changing depth at a fixed node count also changes the number of branches.

In the broader `trees` run, removing margins or the text group changed the measured height. For example, on the eight-level tree the full reset produced 65,536 px and removing margins produced 131,056 px. Such variants change layout work and cannot isolate selector costs. The HTML report marks them with an asterisk.

## Can both opt-outs survive a faster selector?

We kept the direct exclusions and replaced only `:is([is], [data-reset-skip]) *` with `[is] *, [data-reset-skip] *` inside the same negation. This experimental sheet is `baseline` in the CSV. The single-attribute controls also remove the `:is()` wrapper, so they cannot isolate the cost of one attribute.

The alternative passed all 210 [browser tests](../../docs/browser-tests.md) in a separate checkout with html+ at `abbd1c4`. Its computed inventory matched the original for all 152 samples per engine. We also verified the full omission panel on the small DOM fixture in all three engines, including the expected loss of exclusions for diagnostic controls.

| Engine | 128 levels, full → separate, ms | Playground, full → separate, ms |
| --- | ---: | ---: |
| Chromium 156.0.8078.79 | 195.0 → 160.7 | 11.80 → 12.32 |
| Firefox 153.0 | 124 → 96 | 5.00 → 5.00 |
| WebKit 26.5 | 102 → 119 | 28.50 → 30.83 |

The separate selectors were faster in all nine deep-tree rounds for Chromium and Firefox and in one of nine for WebKit. A 21-round WebKit repeat measured 96 → 121 ms, with 97 ms for the identical copy. The 15-round playground comparison showed no consistent improvement. Keep the grouped check. Absolute times vary on shared hardware. Compare within each panel, especially when the identical copy drifts.

## Reproduce

Follow the [setup](../README.md#comparing-two-versions) through the playground build. Run the following in a fresh shell in cssplus with the htmlplus checkout in the sibling directory. The experiment writes only to the ignored fixture directory. Each command discards one warm-up round.

```sh
out=.fixtures/omissions
mkdir -p "$out"
sed 's/:is(\[is\], \[data-reset-skip\]) \*/[is] *, [data-reset-skip] */' reset.css > "$out/separate.css"

ENGINES=chromium REFERENCES=.fixtures/resets OMIT=rules,groups,guards RUNS=15 OUTPUT="$out/screen.json" npm run benchmark:playground
ENGINES=chromium CASES=wide,deep OMIT=Boxes,Pseudos,Ancestors,IsAncestor,SkipAncestor,NativeList,BoxesOrAncestors,Margins,Wrapping,Text,Controls RUNS=9 OUTPUT="$out/trees.json" npm run benchmark

export BASELINE="$out/separate.css"
ENGINES=chromium REFERENCES=.fixtures/resets OMIT=Boxes,Pseudos,Ancestors,BoxesOrAncestors,NativeList,Text,Controls,Wrapping,ControlFonts RUNS=31 OUTPUT="$out/repeat.json" npm run benchmark:playground
ENGINES=chromium CASES=wide,deep OMIT=Ancestors,Boxes,BoxesOrAncestors RUNS=11 OUTPUT="$out/guard.json" npm run benchmark
CASES=wide,deep OMIT=Ancestors RUNS=9 OUTPUT="$out/compare.json" npm run benchmark
ENGINES=webkit CASES=deep OMIT=Ancestors RUNS=21 OUTPUT="$out/webkit.json" npm run benchmark
OMIT=Ancestors RUNS=15 OUTPUT="$out/playground.json" npm run benchmark:playground
npm run inventory -- "$out/inventory.json"
unset BASELINE

npm run benchmark:report -- "$out/screen.json" "$out/repeat.json" "$out/trees.json" "$out/guard.json" "$out/compare.json" "$out/webkit.json" "$out/playground.json"
```

Open `.fixtures/omissions/screen.html` to change workload or phase. The [method](../README.md#workloads) explains what is included in each timing. Only use these recordings for the respective fixtures. No timing threshold is part of the test suite.

# Measuring CSS reset costs

Use Node 24, `npm ci` and the Playwright browser installation described in [the project README](../README.md). Run on an idle machine, with a fixed power profile. Browsers run sequentially. Programmatic browser paths use the same environment variables as the test suite.

## Running the comparison

```sh
npm run benchmark:fetch
REFERENCES=.fixtures/resets npm run benchmark
npm run benchmark:report
```

The optional fetch step downloads the six CSS files at the commits listed in [sources.json](sources.json). To use local copies, put one CSS file per key in a directory, for example `normalize.css` and `preflight.css`, and set `REFERENCES` to that directory. Omit `REFERENCES` to compare only the built-in controls. No network access is needed during timing. The HTML report opens from disk and includes the results. The CSV contains median, first and third quartile in milliseconds. The JSON retains all rounds, their order, layout heights and boundary probes.

```sh
npm run benchmark -- --diagnose
npm run benchmark:report -- diagnosis.json
```

The diagnostic run compares the current attribute check with the old tag-name check, the previous combined policy and a control without ancestor checks on the deep tree. The controls are for measurement only.

For a short local check, `ENGINES=chromium CASES=wide,deep RUNS=3 npm run benchmark` selects a subset. Defaults are one discarded warm-up and seven measured rounds per combination. Set `OUTPUT` for a different JSON destination. Pass the same path to the report command after `--`.

## Omitting rules

Set `OMIT` to remove one block at a time from the complete reset in memory. The runner includes the original (`current`) and a second identical copy (`identical`) to expose timing variation. The source and package stay unchanged. These controls can break component boundaries and native behavior.

The [available targets](omissions.mjs) include `rules` (32 individual omissions), `groups` (five groups) and `guards` (six selector controls). The two box declarations count as one omission. `Popover` and `PopoverOpen` can be removed separately. Pass comma-separated names to narrow a run. In this mode `OMIT` takes the place of `VARIANTS` for DOM runs. Use `--diagnose` separately. For the playground, build html+ as described below.

```sh
node --test benchmarks/omissions.test.mjs
ENGINES=chromium OMIT=rules,groups,guards npm run benchmark:playground
ENGINES=chromium CASES=wide,deep OMIT=Boxes,Pseudos,Ancestors,BoxesOrAncestors npm run benchmark
npm run benchmark:report -- playground.json benchmark.json
```

The last command writes the combined HTML and CSV beside the first input. Give each run a distinct filename using `OUTPUT`. Compare each variant to its own full reset. The report flags a difference in tree height or in the playground's dimensions and reference field. Equal probes cannot guarantee the same visual or component behavior. See the [alpha.15 study](results/omissions.md) for results, exact selections and the interaction between multiple rules.

## Generated boxes

Run the [paint inventory](../inventory/pseudos.mjs) with and without CSS Plus. The default command writes `pseudos.json` and a searchable `pseudos.html` beside it. Use `OUTPUT` to choose another JSON path. Pass `--verify` to replay the four selector variants and check the candidate exclusions against the current engines. This slower check is separate from the timing runs. Review any change in the observed set before changing the experiment.

Use the same html+ build and optional Preflight fixture as in the version comparison below. Run the following sequentially on an idle machine.

```sh
npm run inventory:pseudos -- --verify
OMIT=pseudos RUNS=21 REFERENCES=.fixtures/resets npm run benchmark:playground
OMIT=pseudos RUNS=11 CASES=wide,deep,icons npm run benchmark
OMIT=pseudos npm run benchmark:playground -- --trace
npm run benchmark:report -- playground.json benchmark.json
```

`OMIT=pseudos` is a standalone panel. It includes a nested exclusion, a second nested positive list, two direct lists and a control without pseudo-element sizing. See [the results](results/pseudos.md) for the exact comparison and limits of the pixel probes.

## Reusing the element decision

The [transfer experiment](results/transfer.md) used the alpha.16 CSS and html+ checkout. Use commit `a3c9327` for the historical panels. In [alpha.17](results/alpha17.md) the default reset already uses the variable on supporting browsers. The controls derive earlier approaches from the same source.

```sh
mkdir -p .fixtures/transfer
out=.fixtures/transfer
OUTPUT="$out/transfer.json" npm run benchmark:transfer -- --paint --verify
OMIT=transfer RUNS=23 REFERENCES=.fixtures/resets OUTPUT="$out/playground.json" npm run benchmark:playground
OMIT=transfer RUNS=11 CASES=wide,deep,decorated OUTPUT="$out/trees.json" npm run benchmark
OMIT=transfer OUTPUT="$out/trace.json" npm run benchmark:playground -- --trace
OMIT=origin RUNS=25 OUTPUT="$out/origin.json" npm run benchmark:playground
OMIT=origin RUNS=11 CASES=wide,deep,undecorated,decorated OUTPUT="$out/pair.json" npm run benchmark
OMIT=origin OUTPUT="$out/rule-trace.json" npm run benchmark:playground -- --trace
npm run benchmark:report -- "$out/origin.json" "$out/pair.json" "$out/playground.json" "$out/trees.json"
```

`npm run benchmark:transfer` compares the computed box model of the originating element and each pseudo-element against the current reset. It records the reference values and only the differences for each variant. The three counts per row cover a standalone shadow root, the document and a shadow root with the document also opted in. Pass `BASELINE` to use an earlier stylesheet for `directBox`. Otherwise the runner reconstructs the direct selectors. Use `--paint` to repeat the comparison with the [pixel probes](#generated-boxes). Add `--verify` to fail on differences from the direct selectors, the forced fallback and, on supporting engines, the unguarded variable strategy. Run elapsed-time comparisons separately. Each panel has its own control and shuffled order.

## Comparing two versions

Use a checkout containing the baseline commit. For the alpha.16 comparison, fetch the references as above and build the [html+ playground](https://github.com/sebastian-software/htmlplus/tree/abbd1c4435ef66a448845e472d6a4ef403dd360b) in a separate checkout at that revision. Run these commands from cssplus.

```sh
export HTMLPLUS_DIR=../htmlplus
(cd "$HTMLPLUS_DIR" && npm ci && npm run build:demo)
git show a76eb7f31d0bb8f66bcd138b868b355d20d249da:reset.css > .fixtures/alpha.15.css
export BASELINE=.fixtures/alpha.15.css REFERENCES=.fixtures/resets
npm run inventory
VARIANTS=current,baseline,preflight npm run benchmark
npm run benchmark:report
RUNS=15 npm run benchmark:playground -- --boxes
npm run benchmark:playground -- --boxes --trace
```

`BASELINE` is an optional path to a stylesheet with the same intended behavior. The inventory compares the computed values of every sample against that file. The DOM benchmark checks the same boundaries and heights for both versions. It uses the baseline filename and package version in the report. The separate `--diagnose` mode always uses its own controls.

The [playground runner](playground.mjs) loads local assets from `HTMLPLUS_DIR/site` and switches the application theme. It writes the shuffled samples and field geometry to `playground.json`. Set `RUNS`, `ENGINES` or `OUTPUT` to change the defaults. Without `BASELINE` or `REFERENCES`, it compares the app with and without the current reset. With `REFERENCES`, it also includes Preflight in its own layer. The optional `--boxes` flag adds five controls. `directBox` restores the alpha.16 strategy. [Alpha.16](results/native-list.md) uses `nestedBox` to restore one declaration for all three boxes. The other three [controls](results/selector-order.md#box-sizing) intentionally break the contract.

`--trace` runs separately in Chromium and writes per-selector statistics for a single change per sheet to `selectors.json`. It relies on Chromium's DevTools tracing events, which may change between builds. Keep instrumentation out of the elapsed-time run.

## Workloads

| ID | Elements | Structure | Stylesheets |
| --- | ---: | --- | --- |
| small | 1,024 | 64 branches of 8 levels | Built-ins |
| wide | 8,192 | 512 branches of 8 levels | All |
| medium | 8,192 | 128 branches of 32 levels | Built-ins |
| deep | 8,192 | 32 branches of 128 levels | All |
| mixed | 8,192 | 128 branches of 32 levels, every fourth branch starts with a shadow host | Built-ins |
| catalog | 16,384 | 1,024 articles with headings, links, lists and footers | All |
| icons | 8,192 | 2,048 articles each containing one inline SVG, br and paragraph | `OMIT=pseudos` |
| undecorated | 8,192 | 128 branches of 32 levels, split evenly between ordinary, slotted, skipped and customized roots | `OMIT=origin` or `transfer` |
| decorated | 8,192 | Same tree, with a pair of inline-block decorations on each paragraph | `OMIT=origin` or `transfer` |

Element counts exclude the common main wrapper, text nodes and the 32 shadow slots in the mixed case. Each chain level contributes a div and a paragraph. The next level is a sibling of the paragraph inside the div. The mixed case substitutes an x-item host with a default slot at the top of selected branches. This holds light DOM element counts fixed while introducing slot assignments. The mixed tree and catalog are synthetic layouts.

Each round shuffles the stylesheet order with a deterministic seed. Each sample starts from a fresh clone. CSS installation, CSS parsing, tree construction, collecting patch targets and teardown are outside the timed regions. Samples execute three operations in a fixed order.

1. **Mount** inserts the detached subtree and reads its height, including initial style calculation and layout.
2. **Restyle** applies a class on the wrapper with an outline-color declaration targeting every descendant, then reads the height. This stresses widespread style recalculation without deliberately changing geometry.
3. **Patch** replaces 512 evenly distributed paragraphs with prebuilt copies and reads the height. This is a batch update of constant size. It includes mutation and layout overhead.

Each metric measures elapsed time using `performance.now()` around synchronous operations. Results exclude painting, frame presentation, network and HTML parsing. Browser scheduling, garbage collection, font caches and machine load affect timings. There is no frame-rate or end-user latency claim.

## Controls and interpretation

- **current** is [reset.css](../reset.css). The document resets slotted paragraphs and excludes subtrees marked with `is` or `data-reset-skip`.
- **baseline** is the optional previous version supplied via `BASELINE`.
- **simple** retains only the two direct attribute exclusions. Descendants lose the opt-out. The layer, target elements and declarations are unchanged.
- **legacy** uses the alpha.13 ancestor and slot exclusions with the current declarations. It protects all light DOM below unknown tags. Only this variant changes the geometry of the mixed tree among the matched controls. Compare the plain trees or article list for equal geometry.
- **scoped** places the two attribute exclusions in a document-only `@scope (:root) to (...)` rule. This experiment does not support isolated shadow roots.
- **native** includes the common application rule and no reset.
- **tags** in diagnostic mode keeps only the old ancestor name check alongside the current direct exclusions.

Before timing, a computed-style probe checks ordinary paragraphs, default and named light DOM children and both kinds of excluded subtree. The runner verifies matching heights for controls that should produce the same layout.

The six reference files have different typography, list and spacing behavior. Their measured heights may differ. The Tailwind source is raw Preflight without theme compilation. The two Effective references use only their reset entry points. Use the matched controls for attributing overhead to selectors. Use the external files for context.

Ratios in the report divide the median of the current CSS by the median of the baseline for the same operation, engine and tree. Without a baseline the report uses the legacy control, then the simple control if needed. Quartiles use linear interpolation over sorted samples. Seven measurements reveal large differences here but provide weak evidence for small differences. Check the spread and rerun before a release.

## Recorded measurements

### Native element list in alpha.16

The [study](results/native-list.md) compares alpha.15 and alpha.16. Use the instructions above to repeat it. For the historical selector order and rule omission studies, use the benchmark code and CSS at commit `a76eb7f` with `5d01b1f` as the alpha.14 baseline.

### Selector order in alpha.15

The [measurements and traces](results/selector-order.md) compare alpha.14 and alpha.15 in the html+ playground and the synthetic DOM fixtures. [ADR-0018](../docs/adr/0018-selector-order.md) records the source convention and why the box rule stayed intact.

### Light DOM in alpha.14

On 2026-12-28 we compared the reset against alpha.13 (`79c7bc6`) in the html+ playground. The new policy keeps only the two attribute exclusions. We loaded each sheet before the app styles, including html+ native styles, at 1280 × 900 with reduced motion. The document contained 663 elements, or 1,146–1,157 including open shadow roots. The reference editor kept its 1px border, 8px by 12px padding and submitted value. Page dimensions were unchanged across variants within each engine.

Each cell is the median time per theme change in milliseconds. One warm-up round preceded nine measured rounds with rotating stylesheet order. Each sample averaged six synchronous changes between the base and dark themes with a forced layout read. The measurement includes application JavaScript and excludes paint. Preflight ran in its own layer.

| Engine on Linux | App alone | Alpha.13 | Alpha.14 | Preflight |
| --- | ---: | ---: | ---: | ---: |
| Chromium 156.0.8078.79 | 8.67 | 41.42 | 25.88 | 9.57 |
| Firefox 153.0 | 5.33 | 5.67 | 5.50 | 5.50 |
| WebKit 26.5 | 19.50 | 32.83 | 29.33 | 25.00 |

Chromium showed the clearest reduction. The Firefox quartile ranges overlapped. Chromium and WebKit still spent more time on this interaction with CSS Plus than with Preflight. These are measurements of one application in a shared environment. They cannot establish a general cost per page.

The separate 8,192-element, 128-level stress test also showed lower median restyle times with the new selector in all three engines. Some synthetic rounds overlapped with other tests. Rerun on idle hardware for performance budgets. The playground comparison ran separately.

### First alpha

The historical `current` variant used both ancestor checks. The `attrs` diagnostic control retained the slot exclusion at that time. The [results summary](results/README.md) covers the original alpha at commit `68c0f74`. The [main measurements](results/benchmark.json) combine the chain and mixed cases from one run and the article list from a separate run. Both used the same reference files and browser versions. [Diagnostic measurements](results/diagnosis.json) were collected separately. They repeat the full reset and simple control so that estimates within this run have their own baseline.

```sh
npm run benchmark:report -- benchmarks/results/benchmark.json
npm run benchmark:report -- benchmarks/results/diagnosis.json
```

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

The diagnostic run isolates the two ancestor clauses on the deep tree. The controls that remove one or both clauses break some boundary guarantees. They are only for measurement.

For a short local check, `ENGINES=chromium CASES=wide,deep RUNS=3 npm run benchmark` selects a subset. Defaults are one discarded warm-up and seven measured rounds per combination. Set `OUTPUT` for a different JSON destination. Pass the same path to the report command after `--`.

## Workloads

| ID | Elements | Structure | Stylesheets |
| --- | ---: | --- | --- |
| small | 1,024 | 64 branches of 8 levels | Built-ins |
| wide | 8,192 | 512 branches of 8 levels | All |
| medium | 8,192 | 128 branches of 32 levels | Built-ins |
| deep | 8,192 | 32 branches of 128 levels | All |
| mixed | 8,192 | 128 branches of 32 levels, every fourth branch starts with a shadow host | Built-ins |
| catalog | 16,384 | 1,024 articles with headings, links, lists and footers | All |

Element counts exclude the common main wrapper, text nodes and the 32 shadow slots in the mixed case. Each chain level contributes a div and a paragraph. The next level is a sibling of the paragraph inside the div. The mixed case substitutes an x-item host with a default slot at the top of selected branches. This holds light-DOM element counts fixed while changing boundaries. The mixed tree and catalog are synthetic layouts.

Each round shuffles the stylesheet order with a deterministic seed. Each sample starts from a fresh clone. CSS installation, CSS parsing, tree construction, collecting patch targets and teardown are outside the timed regions. Samples execute three operations in a fixed order.

1. **Mount** inserts the detached subtree and reads its height, including initial style calculation and layout.
2. **Restyle** applies a class on the wrapper with an outline-color declaration targeting every descendant, then reads the height. This stresses widespread style recalculation without deliberately changing geometry.
3. **Patch** replaces 512 evenly distributed paragraphs with prebuilt copies and reads the height. This is a batch update of constant size. It includes mutation and layout overhead.

Each metric measures elapsed time using `performance.now()` around synchronous operations. Results exclude painting, frame presentation, network and HTML parsing. Browser scheduling, garbage collection, font caches and machine load affect timings. There is no frame-rate or end-user latency claim.

## Controls and interpretation

- **current** is [reset.css](../reset.css).
- **simple** removes both ancestor checks but retains the direct attribute exclusions, layer, target elements and declarations. The runner checks matching total heights against the current reset on plain trees and cards. Mixed trees differ in geometry due to the missing component protection.
- **scoped** places the boundaries in a document-only `@scope (:root) to (...)` rule. This is an experiment for these fixtures. It does not support isolated shadow roots.
- **native** includes the common application rule and no reset.
- **tags** and **attrs** keep only the corresponding ancestor clause. A computed-style probe verifies each expected behavior before timing.

The six reference files have different typography, list and spacing behavior. Their measured heights may differ. The Tailwind source is raw Preflight without theme compilation. The two Effective references use only their reset entry points. Use the matched controls for attributing overhead to selectors. Use the external files for context.

Ratios in the report divide the median of the current CSS by the median of the control for the same operation, engine and tree. Quartiles use linear interpolation over sorted samples. Seven measurements reveal large differences here but provide weak evidence for small differences. Check the spread and rerun before a release.

## Recorded measurements

The [results summary](results/README.md) covers the original alpha at commit `68c0f74`. The [main measurements](results/benchmark.json) combine the chain and mixed cases from one run and the article list from a separate run. Both used the same reference files and browser versions. [Diagnostic measurements](results/diagnosis.json) were collected separately. They repeat the full reset and simple control so that estimates within this run have their own baseline.

```sh
npm run benchmark:report -- benchmarks/results/benchmark.json
npm run benchmark:report -- benchmarks/results/diagnosis.json
```

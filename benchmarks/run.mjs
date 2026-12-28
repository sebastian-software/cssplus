import { chromium, firefox, webkit } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { basename } from "node:path";
import { prepare } from "./fixture.mjs";
import { omissions, pseudoVariants, transferVariants } from "./omissions.mjs";
import { styles } from "./variants.mjs";

const engines = { chromium, firefox, webkit };
const shapes = [
  { id: "small", count: 1024, levels: 8 },
  { id: "wide", count: 8192, levels: 8 },
  { id: "medium", count: 8192, levels: 32 },
  { id: "deep", count: 8192, levels: 128 },
  { id: "mixed", count: 8192, levels: 32, mixed: true },
  { id: "catalog", count: 16384, levels: 5 },
];
const diagnose = process.argv.includes("--diagnose");
const omit = process.env.OMIT;
if (omit === "pseudos") shapes.push({ id: "icons", count: 8192, levels: 3 });
if (omit === "transfer" || omit === "origin") {
  for (const id of ["undecorated", "decorated"]) {
    shapes.push({ id, count: 8192, levels: 32, mixed: true, exclusions: true });
  }
}
if (omit && diagnose) throw Error("Run OMIT and --diagnose separately");
const controls = await styles(omit ? undefined : process.env.REFERENCES, diagnose);
const css = omit ? { current: controls.current, ...omissions(controls.current, omit) } : controls;
if (process.env.BASELINE && !diagnose) css.baseline = await readFile(process.env.BASELINE, "utf8");
const runs = Number(process.env.RUNS ?? 7);
const warmup = Number(process.env.WARMUP ?? 1);
const selected = (list, filter) => filter ? list.filter(id => filter.split(",").includes(id)) : list;
const ids = omit ? Object.keys(css) : selected(Object.keys(css), process.env.VARIANTS);
const cases = diagnose ? ["deep"] : selected(shapes.map(s => s.id), process.env.CASES);
const browsers = selected(Object.keys(engines), process.env.ENGINES);
if (!ids.length || !cases.length || !browsers.length || !Number.isInteger(runs) || runs < 1 ||
    !Number.isInteger(warmup) || warmup < 0) throw Error("Invalid benchmark selection");

const viewport = { width: 1280, height: 900 };
const report = { cpu: cpus()[0].model, node: process.version, platform: process.platform, viewport,
  runs, warmup, ids, shapes: shapes.filter(s => cases.includes(s.id)), engines: {} };
if (ids.includes("baseline")) {
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url)));
  report.comparison = { current: version, baseline: basename(process.env.BASELINE, ".css") };
}
const output = process.env.OUTPUT ?? (diagnose ? "diagnosis.json" : "benchmark.json");
let seed = 173;
function shuffle(list) {
  const order = [...list];
  for (let i = order.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = Math.floor(seed / 2147483647 * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
for (const name of browsers) {
  const browser = await engines[name].launch({ executablePath: process.env[name.toUpperCase() + "_PATH"] });
  try {
    const results = report.engines[name] = { version: browser.version(), samples: {} };
    for (const shape of report.shapes) {
      const page = await browser.newPage({ offline: true, viewport });
      await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
      results.checks = await page.evaluate(prepare, { styles: css, shape });
      // Include all six reference stylesheets on the two extremes and the card list.
      const panel = (omit || ["wide", "deep", "catalog"].includes(shape.id)) ? ids : ids.filter(id =>
        ["current", "baseline", "simple", "legacy", "scoped", "native"].includes(id));
      if (!panel.length) { await page.close(); continue; }
      const rounds = results.samples[shape.id] = [];
      for (let r = -warmup; r < runs; ++r) {
        const round = {};
        for (const id of shuffle(panel)) {
          round[id] = await page.evaluate(key => window.runSample(key), id);
        }
        if (round.current && ["identical", "baseline", "simple", "scoped", "legacy", "tags", ...pseudoVariants, ...transferVariants].some(key =>
          !(shape.mixed && key === "legacy") &&
          round[key] && round.current.height !== round[key].height)) {
          throw Error("Control geometry diverged");
        }
        if (r >= 0) rounds.push(round);
      }
      console.log(name, shape.id, rounds.length, "rounds complete");
      await page.close();
      await writeFile(output, JSON.stringify(report, null, 2) + "\n");
    }
  } finally {
    await browser.close();
  }
}

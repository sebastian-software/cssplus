import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { chromium, firefox, webkit } from "@playwright/test";
import { omissions } from "./omissions.mjs";

// Keep selector tracing separate from wall-clock measurements. See ADR-0018.
const trace = process.argv.includes("--trace");
const site = resolve(process.env.HTMLPLUS_DIR ?? "../htmlplus", "site");
if (!existsSync(join(site, "demo/index.html"))) throw Error("Run npm run build:demo in HTMLPLUS_DIR first");
const engines = { chromium, firefox, webkit };
const names = trace ? ["chromium"] : (process.env.ENGINES ?? "chromium,firefox,webkit").split(",");
const runs = Number(process.env.RUNS ?? 13);
if (!Number.isInteger(runs) || runs < 1 || names.some(name => !Object.hasOwn(engines, name))) {
  throw Error("Invalid RUNS or ENGINES");
}

const current = await readFile(new URL("../reset.css", import.meta.url), "utf8");
const sheets = {};
if (process.env.BASELINE) sheets.baseline = await readFile(process.env.BASELINE, "utf8");
sheets.current = current;
if (process.env.OMIT) Object.assign(sheets, omissions(current, process.env.OMIT));
if (process.argv.includes("--boxes")) {
  const block = /&, &::before, &::after \{\s*box-sizing: border-box;\s*\}/;
  assert.match(current, block, "Update the box controls for reset.css");
  sheets.directBox = current.replace(block, "box-sizing: border-box; &::before, &::after { box-sizing: border-box; }");
  // These three controls deliberately break the box contract. Never distribute them.
  sheets.withoutPseudos = current.replace(block, "& { box-sizing: border-box; }");
  sheets.withoutBoxes = current.replace(block, "");
  sheets.universal = sheets.withoutBoxes + "\n@layer cssplus.reset { *, *::before, *::after { box-sizing: border-box; } }";
}
if (process.env.REFERENCES) {
  const preflight = await readFile(join(process.env.REFERENCES, "preflight.css"), "utf8");
  sheets.preflight = "@layer preflight {" + preflight + "}";
}
if (!trace) sheets.app = "";

async function playground(browser) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", colorScheme: "light", serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const origin = "https://htmlplus.local";
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = resolve(site, "." + url.pathname);
    if (url.origin !== origin || !path.startsWith(site + sep) || !existsSync(path)) return route.abort();
    return route.fulfill({ path });
  });
  await page.goto(origin + "/demo/index.html");
  await page.waitForFunction(() => customElements.get("hplus-field") &&
    document.querySelector("#theme-code")?.textContent.length > 100);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const style = document.createElement("style");
    document.head.prepend(style);
    const picker = document.getElementById("theme");
    const main = document.querySelector("main");
    const field = document.getElementById("reference");
    window.installSheet = async css => {
      style.textContent = css;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const height = document.body.offsetHeight;
      const width = document.documentElement.scrollWidth;
      const { borderWidth, padding } = getComputedStyle(field);
      return { height, width, borderWidth, padding, value: new FormData(field.form).get("reference") };
    };
    window.changeTheme = () => {
      picker.value = picker.value === "dark" ? "base" : "dark";
      picker.dispatchEvent(new Event("change", { bubbles: true }));
      if (document.documentElement.dataset.theme !== picker.value) throw Error("Theme did not change");
      void document.body.offsetHeight;
      void getComputedStyle(main).color;
    };
  });
  return { page, errors };
}

async function measure(browser) {
  const { page, errors } = await playground(browser);
  const rounds = await page.evaluate(async ({ sheets, runs }) => {
    const rounds = [];
    let seed = 367;
    for (let i = 0; i <= runs; i++) {
      const order = Object.keys(sheets);
      for (let j = order.length - 1; j > 0; j--) {
        seed = seed * 16807 % 2147483647;
        const k = Math.floor(seed / 2147483647 * (j + 1));
        [order[j], order[k]] = [order[k], order[j]];
      }
      const round = {};
      for (const id of order) {
        const shape = await window.installSheet(sheets[id]);
        const start = performance.now();
        for (let step = 0; step < 6; step++) window.changeTheme();
        const ms = (performance.now() - start) / 6;
        round[id] = { ms, shape };
      }
      if (i > 0) rounds.push(round);
    }
    return rounds;
  }, { sheets, runs });
  assert.deepEqual(errors, []);
  const shape = rounds[0].current.shape;
  assert.equal(shape.borderWidth, "1px");
  assert.equal(shape.padding, "8px 12px");
  assert.ok(shape.value);
  for (const round of rounds) {
    for (const id of ["current", "identical", "baseline", "directBox"]) {
      if (round[id]) assert.deepEqual(round[id].shape, shape, id + " changed the reference field or geometry");
    }
  }
  await page.close();
  return rounds;
}

async function selectors(browser, css) {
  const { page, errors } = await playground(browser);
  const session = await page.context().newCDPSession(page);
  let sheetId;
  session.on("CSS.styleSheetAdded", ({ header }) => {
    if (header.sourceURL.endsWith("/measured.css")) sheetId = header.styleSheetId;
  });
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  await page.evaluate(async css => {
    await window.installSheet(css + "\n/*# sourceURL=https://htmlplus.local/measured.css */");
    window.changeTheme();
    window.changeTheme();
  }, css);
  assert.ok(sheetId, "Missing stylesheet ID");
  const rows = [];
  session.on("Tracing.dataCollected", ({ value }) => {
    for (const event of value) {
      if (event.name === "SelectorStats") {
        rows.push(...event.args.selector_stats.selector_timings.filter(row => row.style_sheet_id === sheetId));
      }
    }
  });
  const done = new Promise(resolve => session.once("Tracing.tracingComplete", resolve));
  await session.send("Tracing.start", {
    categories: "devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-blink.debug,blink,blink_style",
  });
  await page.evaluate(() => window.changeTheme());
  await session.send("Tracing.end");
  await done;
  assert.deepEqual(errors, []);
  assert.ok(rows.length, "No selector statistics available in this Chromium build");
  await page.close();
  return rows;
}

const output = process.env.OUTPUT ?? (trace ? "selectors.json" : "playground.json");
const report = { node: process.version, platform: process.platform, engines: {} };
for (const name of names) {
  const browser = await engines[name].launch({ executablePath: process.env[name.toUpperCase() + "_PATH"] });
  try {
    const result = report.engines[name] = { version: browser.version() };
    if (trace) {
      result.selectors = {};
      for (const [id, css] of Object.entries(sheets)) {
        const rows = result.selectors[id] = await selectors(browser, css);
        console.log(id, rows.reduce((n, row) => n + row.match_attempts, 0), "match attempts");
      }
    } else {
      result.rounds = await measure(browser);
      for (const id of Object.keys(sheets)) {
        const sorted = result.rounds.map(round => round[id].ms).sort((a, b) => a - b);
        const median = (sorted[Math.floor((runs - 1) / 2)] + sorted[Math.floor(runs / 2)]) / 2;
        console.log(name, id, median.toFixed(2), "ms per change");
      }
    }
    await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

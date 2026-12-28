import { chromium, firefox, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { cases, names, painted, viewport, checkControls } from "./pseudos.mjs";
import { omissions, pseudoVariants, unpainted } from "../benchmarks/omissions.mjs";

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");
const verify = process.argv.includes("--verify");
const output = process.env.OUTPUT ?? "pseudos.json";
const out = {};
for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch({ executablePath: process.env[name.toUpperCase() + "_PATH"] });
  try {
    const page = await browser.newPage({ offline: true, viewport, deviceScaleFactor: 1 });
    const native = await painted(page, "");
    checkControls(native, false);
    const results = await painted(page, css);
    out[name] = { version: browser.version(), results, native };
    checkControls(results);
    console.log(name, browser.version(), cases.length, "cases");
    if (verify) {
      const sheets = omissions(css, "pseudos");
      for (const id of pseudoVariants) {
        const actual = await painted(page, sheets[id]);
        for (const key of cases) assert.deepEqual(actual[key], results[key], [name, id, key].join(" "));
        console.log(name, id, "matched");
      }
      const control = await painted(page, sheets.noPseudos, ["div"]);
      assert.deepEqual(control.div.flow, [16, 16]);
    }
  } finally {
    await browser.close();
  }
}
const visible = new Set();
for (const { results, native } of Object.values(out)) {
  for (const measurements of [results, native]) {
    for (const [key, modes] of Object.entries(measurements)) {
      if (Object.values(modes).some(pair => pair.some(Boolean))) visible.add(key.split(":")[0]);
    }
  }
}
const missing = names.filter(tag => !visible.has(tag)).sort();
console.log("No painted markers in this run:", missing.join(", "));
const template = await readFile(new URL("pseudos.html", import.meta.url), "utf8");
const data = JSON.stringify({ out, names }).replaceAll("<", "\\u003c");
await writeFile(output, JSON.stringify(out) + "\n");
await writeFile(output.replace(/\.json$/, "") + ".html", template.replace("/*DATA*/", () => data));
if (verify) assert.deepEqual(missing, unpainted, "Revisit the selector experiment for these browser builds");

import { chromium, firefox, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { measure, tags } from "./measure.mjs";

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");
const baseline = process.env.BASELINE && await readFile(process.env.BASELINE, "utf8");
const out = {};
for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch({executablePath: process.env[name.toUpperCase() + "_PATH"]});
  try {
    const page = await browser.newPage({offline: true, viewport: {width: 1280, height: 900}});
    const samples = await measure(page, css);
    if (baseline) {
      const previous = await measure(page, baseline);
      assert.equal(samples.length, previous.length);
      for (const [index, sample] of samples.entries()) {
        assert.deepEqual(sample, previous[index], name + " inventory changed for " + sample.label);
      }
      console.log(name, "matches", process.env.BASELINE);
    }
    const missing = tags.filter(tag => !samples.some(row => row.tag === tag));
    if (missing.length) throw Error("Missing cases " + missing.join(", "));
    out[name] = { version: browser.version(), samples };
    console.log(name, browser.version(), tags.length, "HTML elements,", samples.length, "cases");
  } finally { await browser.close(); }
}
await writeFile(process.argv[2] || "inventory.json", JSON.stringify(out, null, 2) + "\n");
const template = await readFile(new URL("report.html", import.meta.url), "utf8");
const data = JSON.stringify({ out, css, tagCount: tags.length }).replaceAll("<", "\\u003c");
const report = template.replace("/*DATA*/", () => data);
await writeFile((process.argv[2] || "inventory.json").replace(/\.json$/, "") + ".html", report);

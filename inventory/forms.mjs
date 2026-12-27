import { chromium, firefox, webkit } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { references } from "../benchmarks/variants.mjs";

// Keep the control palette light even on a dark panel to expose partial color resets.
const fixture = `<!doctype html><meta charset="utf-8">
  <style>
    #panel {
      color-scheme: light;
      color: #f8fafc;
      background: #182534;
      font: 500 18px/24px sans-serif;
      letter-spacing: 1px;
      font-feature-settings: "kern" 0;
      font-variation-settings: "wght" 550;
    }
  </style>
  <form id="panel">
    <input id="text" value="Sample"><input id="empty" placeholder="Hint">
    <input id="disabled" disabled value="Sample"><input id="readonly" readonly value="Sample">
    <button id="button" type="button">Save</button><input id="submit" type="submit">
    <textarea id="textarea">Sample</textarea>
    <select id="select"><option>One</option></select>
    <select id="multiple" multiple><optgroup id="group" label="Group"><option id="option">One</option></optgroup></select>
    <input id="checkbox" type="checkbox" checked><input id="radio" type="radio" checked>
    <input id="range" type="range"><input id="color" type="color">
    <input id="number" type="number"><input id="search" type="search" value="Find">
    <input id="date" type="date"><input id="time" type="time">
    <input id="datetime" type="datetime-local"><input id="month" type="month">
    <input id="week" type="week"><input id="file" type="file">
  </form>`;

function measure() {
  const properties = [
    "appearance", "margin", "padding", "borderWidth", "borderRadius", "backgroundColor",
    "color", "opacity", "fontSize", "lineHeight", "fontWeight", "letterSpacing",
    "fontFeatureSettings", "fontVariationSettings", "resize"
  ];
  function stylesFor(node, pseudo) {
    const style = getComputedStyle(node, pseudo);
    return Object.fromEntries(properties.map(key => [key, style[key]]));
  }
  const result = {};
  for (const node of document.querySelectorAll("[id]")) {
    const { width, height } = node.getBoundingClientRect();
    result[node.id] = { width, height, ...stylesFor(node) };
  }
  result.placeholder = stylesFor(document.querySelector("#empty"), "::placeholder");
  result.fileButton = stylesFor(document.querySelector("#file"), "::file-selector-button");
  return result;
}

// Compare a diagonal drag with the same gesture on a freely resizable textarea.
// A stationary control run makes the result inconclusive on this platform.
async function dragTextarea(page, css, writingMode, resize) {
  await page.setContent('<!doctype html><textarea>Sample</textarea>');
  await page.addStyleTag({ content: css });
  const field = page.locator("textarea");
  await field.evaluate((node, styles) => Object.assign(node.style, styles), {
    position: "absolute", left: "120px", top: "80px", width: "210px", height: "120px",
    writingMode, ...(resize === "cssplus" ? {} : { resize })
  });
  const start = await field.boundingBox();
  // The bottom corner with the handle depends on the engine and writing mode.
  for (const direction of [1, -1]) {
    const x = start.x + (direction === 1 ? start.width - 5 : 5);
    const y = start.y + start.height - 5;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + direction * 45, y + 40, { steps: 6 });
    await page.mouse.up();
    const end = await field.boundingBox();
    if (end.width !== start.width || end.height !== start.height) {
      return { widthChange: end.width - start.width, heightChange: end.height - start.height };
    }
  }
  return null;
}

const sheets = {
  native: "",
  cssplus: await readFile(new URL("../reset.css", import.meta.url), "utf8"),
  ...await references(process.env.REFERENCES || ".fixtures/resets")
};
const out = {};
for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch({ executablePath: process.env[name.toUpperCase() + "_PATH"] });
  try {
    const page = await browser.newPage({ offline: true });
    const samples = {};
    for (const [id, content] of Object.entries(sheets)) {
      await page.setContent(fixture);
      if (content) await page.addStyleTag({ content });
      samples[id] = await page.evaluate(measure);
    }
    const supportsResizeBlock = await page.evaluate(() => CSS.supports("resize", "block"));
    const drags = {};
    for (const mode of ["horizontal-tb", "vertical-rl"]) {
      drags[mode] = {};
      for (const resize of ["both", "cssplus", "vertical"]) {
        drags[mode][resize] = await dragTextarea(page, sheets.cssplus, mode, resize);
      }
    }
    out[name] = { version: browser.version(), supportsResizeBlock, drags, samples };
    console.log(name, browser.version(), "input / button / select padding",
      ...["text", "button", "select"].map(id => `[${samples.cssplus[id].padding}]`));
  } finally { await browser.close(); }
}
await writeFile(process.argv[2] || "forms.json", JSON.stringify(out, null, 2) + "\n");

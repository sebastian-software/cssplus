import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "@playwright/test";
import { boxControls, omissions, transferVariants } from "./omissions.mjs";
import { cases, painted, checkControls, viewport } from "../inventory/pseudos.mjs";

// A fresh document per sheet keeps @property registrations out of other runs.
// Test shadow-only adoption before installing the document sheet.
function probe(css) {
  customElements.define("x-card", class extends HTMLElement {});
  const markup = `
    <div id="parent">
      <div id="ordinary" class="earlier"></div>
      <div id="content" style="box-sizing:content-box"></div>
      <div id="override"></div>
      <x-unknown id="unknown"></x-unknown>
      <x-card id="host"><span id="assigned"></span><span id="exempt" data-reset-skip></span></x-card>
      <section id="skip" data-reset-skip style="box-sizing:border-box">
        <p id="descendant"></p>
        <span id="earlier" class="earlier"></span>
        <span id="same"></span>
      </section>
      <div id="builtIn" is="x-panel"><p id="inside"></p></div>
      <div id="dynamic"><span id="child"></span></div>
    </div>`;
  const base = `
    @layer widget { .earlier::before { box-sizing: border-box } .earlier::after { box-sizing: content-box } }
    @layer cssplus.reset { :where(#same)::before { box-sizing: border-box } }
    [id]::before, [id]::after { content: ""; display: inline-block; width: 12px; padding-inline: 2px }
    #override::after { box-sizing: content-box }
  `;
  const outer = document.body.appendChild(document.createElement("x-wrap"));
  const shadow = outer.attachShadow({ mode: "open" });
  document.body.insertAdjacentHTML("beforeend", markup);
  shadow.innerHTML = markup;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  for (const root of [document, shadow]) {
    (root.head ?? root).appendChild(document.createElement("style")).textContent = base;
    root.getElementById("host").attachShadow({ mode: "open" }).innerHTML = `
      <style>
        :host { box-sizing: border-box }
        :host::before { box-sizing: content-box }
        :host::after, ::slotted(#exempt)::before { box-sizing: border-box }
      </style><slot></slot>`;
  }
  const sizes = el => [null, "::before", "::after"].map(pseudo => getComputedStyle(el, pseudo).boxSizing);
  function snapshot(root) {
    const values = Object.fromEntries([...root.querySelectorAll("[id]")].map(el => [el.id, sizes(el)]));
    const dynamic = root.getElementById("dynamic");
    const child = root.getElementById("child");
    for (const attr of ["data-reset-skip", "is"]) {
      dynamic.setAttribute(attr, "x-panel");
      values[attr + "On"] = sizes(child);
      dynamic.removeAttribute(attr);
      values[attr + "Off"] = sizes(child);
    }
    root.getElementById("skip").append(child);
    values.moved = sizes(child);
    dynamic.append(child);
    values.restored = sizes(child);
    return values;
  }
  shadow.adoptedStyleSheets = [sheet];
  const shadowOnly = snapshot(shadow);
  document.adoptedStyleSheets = [sheet];
  return { shadowOnly, document: snapshot(document), both: snapshot(shadow) };
}

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");
const sheets = {
  ...omissions(css, "transfer"), ...omissions(css, "origin"),
  directBox: process.env.BASELINE ? await readFile(process.env.BASELINE, "utf8") : boxControls(css).directBox,
  fallback: css.replaceAll("(box-sizing: revert-rule)", "(box-sizing: unsupported-test-value)"),
};
assert.notEqual(sheets.fallback, css);
const out = {};
for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch({ executablePath: process.env[name.toUpperCase() + "_PATH"] });
  try {
    const result = out[name] = { version: browser.version(), differences: {} };
    for (const id of ["current", "directBox", "fallback", ...transferVariants, "noPseudos"]) {
      const page = await browser.newPage({ offline: true });
      await page.setContent("<!doctype html><body></body>");
      if (id === "current") result.revertRule = await page.evaluate(() => CSS.supports("box-sizing", "revert-rule"));
      const actual = await page.evaluate(probe, id === "current" ? css : sheets[id]);
      await page.close();
      if (id === "current") {
        result.reference = actual;
        for (const values of Object.values(actual)) {
          assert.deepEqual(values.content, ["content-box", "border-box", "border-box"]);
          assert.deepEqual(values.override, ["border-box", "border-box", "content-box"]);
          assert.deepEqual(values.skip, ["border-box", "content-box", "content-box"]);
          assert.deepEqual(values.earlier, ["content-box", "border-box", "content-box"]);
          assert.deepEqual(values.same, values.earlier);
          assert.deepEqual(values.moved, Array(3).fill("content-box"));
          assert.deepEqual(values.restored, Array(3).fill("border-box"));
        }
        continue;
      }
      const differences = result.differences[id] = {};
      for (const [tree, observed] of Object.entries(actual)) {
        const changes = Object.entries(observed).filter(([label, values]) =>
          values.some((value, i) => value !== result.reference[tree][label][i]));
        differences[tree] = Object.fromEntries(changes);
      }
      console.log(name, id, ...Object.values(differences).map(tree => Object.keys(tree).length));
    }
    if (process.argv.includes("--paint")) {
      const page = await browser.newPage({ offline: true, viewport, deviceScaleFactor: 1 });
      const reference = await painted(page, css);
      checkControls(reference);
      result.paint = {};
      for (const id of ["directBox", "fallback", "pseudoRule"]) {
        const candidate = await painted(page, sheets[id]);
        const changed = [];
        for (const key of cases) {
          for (const [mode, pair] of Object.entries(reference[key])) {
            const after = candidate[key][mode];
            if (pair.some((n, i) => n !== after[i])) changed.push({ key, mode, before: pair, after });
          }
        }
        result.paint[id] = changed;
        console.log(name, id, changed.length, "different marker pairs");
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
await writeFile(process.env.OUTPUT ?? "transfer.json", JSON.stringify(out, null, 2) + "\n");
if (process.argv.includes("--verify")) {
  for (const [engine, result] of Object.entries(out)) {
    for (const id of ["directBox", "fallback", ...(result.revertRule ? ["pseudoRule"] : [])]) {
      for (const [tree, changes] of Object.entries(result.differences[id])) {
        assert.deepEqual(changes, {}, engine + " " + id + " " + tree);
      }
      if (result.paint) assert.deepEqual(result.paint[id], [], engine + " " + id + " marker differences");
    }
  }
}

import assert from "node:assert/strict";
import { tags, types } from "./measure.mjs";

// A separate document per target keeps table layout, replaced elements and
// the root elements independent. Each frame has exactly one marked element.
export const names = [...tags, "svg", "math"];
export const cases = [
  ...names, ...types.map(type => "input:" + type),
  "input:image-broken", "input:checked", "img:broken", "img:missing", "img:empty-alt",
  "object:image", "audio:controls", "video:controls", "select:multiple", "select:base",
  "option:base", "optgroup:base", "selectedcontent:base", "slot:shadow",
  "col:exposed", "track:standalone", "noscript:no-script", "canvas:no-script",
  "div:skip", "div:is", "x-host", "div:negative",
];

const columns = 8, rows = 6, width = 168, height = 112;
export const viewport = { width: width * columns, height: height * rows };
const marker = `
  [data-probe]::before, [data-probe]::after {
    content: "";
    display: inline-block;
    width: 12px;
    height: 8px;
    padding: 0 2px;
    border: 0;
    vertical-align: top;
    background: rgb(219, 32, 142);
  }
  [data-probe]::after { background: rgb(20, 159, 201) }
`;
const positioned = `
  [data-probe]::before, [data-probe]::after {
    position: fixed; top: 8px; left: 8px; z-index: 999;
  }
  [data-probe]::after { left: 40px }
`;
const styled = `
  head:has([data-probe]) { display: block }
  [data-probe] {
    appearance: none;
    display: block;
    overflow: visible;
    width: 120px;
    height: 56px;
  }
`;
const modes = {
  flow: "", fixed: positioned, styled, styledFixed: styled + positioned,
  contents: positioned + "head:has([data-probe]) { display:block } [data-probe] { display:contents }",
};

async function mount(page, ids) {
  await page.setContent(`<!doctype html><style>
    body { margin: 0; display: grid; grid-template-columns: repeat(${columns}, ${width}px) }
    iframe { display: block; border: 0; width: ${width}px; height: ${height}px }
  </style>`);
  await page.evaluate(async ids => {
    const image = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'/%3E";
    const broken = "data:image/png;base64,AAAA";
    const contexts = {
      caption: "table", colgroup: "table", col: "table colgroup", thead: "table", tfoot: "table",
      tbody: "table", tr: "table tbody", th: "table thead tr", td: "table tbody tr",
      dd: "dl", dt: "dl", li: "ul", legend: "fieldset", summary: "details", figcaption: "figure",
      rp: "ruby", rt: "ruby", area: "map", source: "picture", track: "video",
      option: "select optgroup", optgroup: "select", selectedcontent: "select button",
      base: "head", title: "head", link: "head", meta: "head", style: "head", script: "head",
    };
    window.probes = ids.map(id => {
      const [tag, state] = id.split(":");
      const frame = document.createElement("iframe");
      if (state === "no-script") frame.setAttribute("sandbox", "allow-same-origin");
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      doc.open();
      doc.write("<!doctype html><html><head></head><body></body></html>");
      doc.close();
      if (tag === "x-host") {
        const win = frame.contentWindow;
        win.customElements.define(tag, class extends win.HTMLElement {});
      }
      let parent = doc.body;
      for (const name of contexts[tag]?.split(" ") ?? []) {
        if (state === "standalone") break;
        parent = name === "head" ? doc.head : parent.appendChild(doc.createElement(name));
        if (state === "exposed") parent.style.display = "block";
        if (name === "details") parent.open = true;
        if (name === "select" && state !== "base" && tag !== "selectedcontent") parent.multiple = true;
      }
      if (state === "shadow") parent = doc.body.appendChild(doc.createElement("x-wrap")).attachShadow({ mode: "open" });
      let el = doc.querySelector(tag);
      if (!el) {
        const ns = { svg: "http://www.w3.org/2000/svg", math: "http://www.w3.org/1998/Math/MathML" }[tag];
        el = ns ? doc.createElementNS(ns, tag) : doc.createElement(tag);
        if (tag === "script") el.type = "application/json";
        parent.appendChild(el);
      }
      if (state !== "negative") el.setAttribute("data-probe", "");
      if (state === "skip") el.setAttribute("data-reset-skip", "");
      if (state === "is") el.setAttribute("is", "x-box");
      if (tag === "dialog" || tag === "details") el.open = true;
      if (state === "controls") el.controls = true;
      if (tag === "input" && state) {
        el.type = state === "checked" ? "checkbox" : state === "image-broken" ? "image" : state;
        if (state === "checked") el.checked = true;
      }
      if (tag === "img" || el.type === "image") {
        el.alt = state === "empty-alt" ? "" : "Alt";
        if (state !== "missing") el.src = !state || state === "image" ? image : broken;
      }
      if (tag === "object" && state === "image") el.data = image;
      if (tag === "object" && !state) el.textContent = "Fallback";
      if (tag === "select" || tag === "optgroup") {
        el.appendChild(new Option("Item"));
        if (state === "multiple") el.multiple = true;
      }
      if (tag === "selectedcontent") doc.querySelector("select").appendChild(new Option("Item"));
      if (state === "base") doc.querySelector("select").style.appearance = "base-select";
      const sheet = (state === "shadow" ? parent : doc.head).appendChild(doc.createElement("style"));
      return { el, sheet };
    });
    await Promise.all(window.probes.map(async ({ el }, i) => {
      if (el.localName !== "img") return;
      await el.decode().catch(() => {});
      if (Boolean(el.naturalWidth) !== (ids[i] === "img")) throw Error("Unexpected image state for " + ids[i]);
    }));
  }, ids);
}

// Measure the longest horizontal run of marker pixels, independently on each
// side. With 2px padding per side a 12px box becomes 16px under content-box.
async function scan(page, count) {
  const png = await page.screenshot();
  return page.evaluate(async ({ src, columns, width, height, count }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return Array.from({ length: count }, (_, n) => {
      const result = [0, 0];
      const origin = n % columns * width + Math.floor(n / columns) * height * canvas.width;
      for (let y = 0; y < height; y++) {
        let before = 0, after = 0;
        for (let x = 0; x < width; x++) {
          const i = (origin + y * canvas.width + x) * 4;
          before = pixels[i] === 219 && pixels[i+1] === 32 && pixels[i+2] === 142 ? before + 1 : 0;
          after = pixels[i] === 20 && pixels[i+1] === 159 && pixels[i+2] === 201 ? after + 1 : 0;
          if (before > result[0]) result[0] = before;
          if (after > result[1]) result[1] = after;
        }
      }
      return result;
    });
  }, { src: png.toString("base64"), columns, width, height, count });
}

export async function painted(page, css, ids = cases) {
  const results = Object.fromEntries(ids.map(id => [id, {}]));
  for (let i = 0; i < ids.length; i += columns * rows) {
    const batch = ids.slice(i, i + columns * rows);
    await mount(page, batch);
    for (const [mode, styles] of Object.entries(modes)) {
      await page.evaluate(async text => {
        for (const { sheet } of window.probes) sheet.textContent = text;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, css + marker + styles);
      const widths = await scan(page, batch.length);
      batch.forEach((id, index) => results[id][mode] = widths[index]);
    }
  }
  return results;
}

export function checkControls(results, reset = true) {
  for (const mode of Object.keys(modes)) {
    assert.deepEqual(results.div[mode], reset ? [12, 12] : [16, 16], mode);
    assert.deepEqual(results["div:negative"][mode], [0, 0], mode);
    for (const name of ["div:skip", "div:is", "x-host"]) {
      assert.deepEqual(results[name][mode], [16, 16], name + " " + mode);
    }
  }
}

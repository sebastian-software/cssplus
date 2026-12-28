import { test, expect, css } from "./helpers.mjs";
import { measure, tags } from "../inventory/measure.mjs";
import { painted, viewport, checkControls } from "../inventory/pseudos.mjs";

test("generated boxes include padding in controls, fallback content and an opted-in shadow root", async ({ page }) => {
  await page.setViewportSize(viewport);
  const results = await painted(page, css, [
    "div", "div:negative", "div:skip", "div:is", "x-host", "slot:shadow",
    "input:checkbox", "img", "img:broken", "canvas", "canvas:no-script",
  ]);
  checkControls(results);
  expect(results["slot:shadow"].flow).toEqual([12, 12]);
  expect(results["input:checkbox"].styled).toEqual([12, 12]);
  expect(results["canvas:no-script"].flow).toEqual([12, 12]);
  expect(results.canvas.flow).toEqual([0, 0]);
  expect(results.img.flow).toEqual([0, 0]);
  // The broken-image fallback can paint generated boxes in some engines.
  for (const pair of Object.values(results["img:broken"])) {
    for (const width of pair) expect([0, 12]).toContain(width);
  }
});

test("the element inventory catches new UA defaults and residual styles", async ({ page, browserName }, testInfo) => {
  const rows = await measure(page, css);
  await testInfo.attach("inventory.json", { body: JSON.stringify(rows), contentType: "application/json" });
  expect(tags.filter(tag => !rows.some(row => row.tag === tag))).toEqual([]);
  expect(rows.filter(row => row.tag === "input")).toHaveLength(23);

  const differences = [];
  const body = rows.find(row => row.tag === "body").reset;
  expect(body.lineHeight).toBe(body.fontSize);
  // Native single selects and their parts can retain normal line height. Firefox
  // also enforces a font-dependent minimum on single-line text editors.
  const { ownMetrics, editorHeight } = await page.evaluate(isWebKit => {
    const probe = document.createElement("input");
    probe.style.font = "inherit";
    probe.style.lineHeight = "1";
    document.body.append(probe);
    const editorHeight = getComputedStyle(probe).lineHeight;
    probe.remove();
    const ownMetrics = window.samples.map(el => !document.body.contains(el) ||
      el.matches("select:not([multiple]), select:not([multiple]) *, track") ||
      (!isWebKit && el.matches("select[multiple] option")));
    return { ownMetrics, editorHeight };
  }, browserName === "webkit");
  const editors = new Set(["input", "input[text]", "input[search]", "input[tel]", "input[url]",
    "input[email]", "input[password]", "input[number]", "input[week]", "input[month]"]);
  for (const [index, { tag, label, native, reset }] of rows.entries()) {
    // A track inside video has no computed style in some engines.
    if (tag === "track" && !native.display && !reset.display) continue;
    const check = (key, expected) => {
      if (reset[key] !== expected) differences.push({ label, key, expected, actual: reset[key] });
    };
    const overlay = tag === "dialog" || label === "div#popover";
    if (!overlay) check("margin", "0px");
    const nativePadding = tag === "option" || [
      "input[hidden]", "input[range]", "input[color]", "input[checkbox]",
      "input[radio]", "input[file]", "input[image]"
    ].includes(label);
    check("padding", nativePadding ? native.padding : "0px");
    check("borderWidth", "0px");
    check("borderStyle", "none");
    // WebKit can force its native audio or non-rendered track box model.
    const nativeMedia = browserName === "webkit" && ["audio", "track"].includes(tag) &&
        reset.boxSizing === "content-box" && native.boxSizing === "content-box";
    if (!nativeMedia) check("boxSizing", "border-box");
    check("display", ["img", "video", "canvas"].includes(tag) ? "block" : native.display);
    check("appearance", native.appearance);
    if (tag === "fieldset") check("minInlineSize", "0px");
    const constrained = ["img", "video", "iframe", "audio", "embed", "object", "select", "textarea"].includes(tag) ||
      ["input", "input[text]", "input[search]", "input[tel]", "input[url]", "input[email]",
        "input[password]", "input[number]", "input[file]", "input[range]"].includes(label);
    check("maxInlineSize", constrained ? "100%" : native.maxInlineSize);
    check("tabSize", tag === "pre" ? "2" : native.tabSize);
    if (tag === "pre") {
      check("overflowX", "auto");
      check("overflowY", "auto");
    }
    check("overflowWrap", /^(p|h[1-6])$/.test(tag) ? "anywhere" : native.overflowWrap);
    check("hyphens", native.hyphens);
    if (tag === "table") {
      check("borderCollapse", "separate");
      check("borderSpacing", "0px");
      check("textIndent", "0px");
    }
    check("listStyleType", ["ul", "ol", "menu", "li"].includes(tag) ? "none" : native.listStyleType);
    if (tag !== "math") {
      for (const key of ["fontSize", "fontWeight", "fontStyle", "fontFamily"]) check(key, body[key]);
      const expectedLine = browserName === "firefox" && editors.has(label) ? editorHeight : body.lineHeight;
      check("lineHeight", ownMetrics[index] ? native.lineHeight : expectedLine);
    }
  }
  expect(differences).toEqual([]);
});

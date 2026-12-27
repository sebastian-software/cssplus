import { test, expect, css } from "./helpers.mjs";
import { measure, tags } from "../inventory/measure.mjs";

test("the element inventory catches new UA defaults and residual styles", async ({ page, browserName }, testInfo) => {
  const rows = await measure(page, css);
  await testInfo.attach("inventory.json", { body: JSON.stringify(rows), contentType: "application/json" });
  expect(tags.filter(tag => !rows.some(row => row.tag === tag))).toEqual([]);
  expect(rows.filter(row => row.tag === "input")).toHaveLength(23);

  const differences = [];
  const body = rows.find(row => row.tag === "body").reset;
  expect(body.lineHeight).toBe(body.fontSize);
  const outsideBody = new Set(["html", "head", "title", "meta", "base", "link", "style", "script", "noscript"]);
  for (const { tag, label, native, reset } of rows) {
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
      check("lineHeight", outsideBody.has(tag) ? native.lineHeight : body.lineHeight);
    }
  }
  expect(differences).toEqual([]);
});

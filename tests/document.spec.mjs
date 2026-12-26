import { readFileSync } from "node:fs";
import { test, expect, css, render } from "./helpers.mjs";

test("the text export contains the complete CSS asset", () => {
  expect(css).toBe(readFileSync(new URL("../reset.css", import.meta.url), "utf8"));
  expect(css).not.toMatch(/@import|!important/);
});

test("resets layout on both axes including RTL and vertical writing", async ({ page }) => {
  await render(page, `
    <main><h1>Title</h1><h6>Note</h6><section><p>Text</p></section>
    <pre>Code</pre><figure>Photo</figure><blockquote>Quote</blockquote>
    <dl dir="rtl"><dt>Key</dt><dd>Value</dd></dl>
    <div style="writing-mode:vertical-rl"><figure>Vertical</figure></div>
    <hr><details open><summary>More</summary><p>Text</p></details>
    <table><tr><td><p>Cell</p></td></tr></table>
    <form><fieldset><div><p>Label</p></div></fieldset></form>
    <a href="#"><article><h2>Link</h2></article></a></main>`);
  const failures = await page.evaluate(() => Array.from(
    document.querySelectorAll("body,main,h1,h2,h6,section,p,pre,figure,blockquote,dl,dt,dd,div,hr,form,article"),
    el => [el.localName, getComputedStyle(el)]
  ).filter(([, s]) => s.margin !== "0px" || s.padding !== "0px" || s.boxSizing !== "border-box")
    .map(([name]) => name));
  expect(failures).toEqual([]);
});

test("ordinary list markers and nested indents survive, layout lists opt in", async ({ page }) => {
  await render(page, `<ul dir="rtl"><li>Outer<ol><li>Inner</li></ol></li></ul>
    <ol role="list"><li>Plain</li></ol>
    <ol role="list" data-layout-list><li>Menu</li></ol>
    <ul data-layout-list><li>Missing explicit role</li></ul>`, false);
  const read = () => page.locator("ul, ol").evaluateAll(lists => lists.map(el => [
    getComputedStyle(el).paddingInlineStart, getComputedStyle(el.firstElementChild).listStyleType
  ]));
  const baseline = await read();
  await page.addStyleTag({ content: css });
  baseline[3] = ["0px", "none"];
  expect(await read()).toEqual(baseline);
  await expect(page.locator("ul").first()).toHaveCSS("margin", "0px");
});

test("preserves native controls, inline SVG, visibility, tables and typography", async ({ page }) => {
  await render(page, `<h1>Title</h1><a href="#">Link</a><button>Go</button>
    <input><input type="search"><input type="checkbox"><input type="radio">
    <select><option>First</option></select><textarea></textarea>
    <fieldset><legend>Form</legend></fieldset><svg width="12" height="12"></svg>
    <table><tr><td>Cell</td></tr></table><div hidden></div><div hidden="until-found">Find</div>`, false);
  const read = () => page.evaluate(() => [...document.querySelectorAll("body *:not(style)")].map(el => {
    const s = getComputedStyle(el);
    const properties = ["display", "contentVisibility", "fontSize", "fontFamily", "lineHeight",
      "color", "appearance", "borderWidth", "borderSpacing", "borderCollapse", "textDecorationLine"];
    if (!el.matches("h1,div")) properties.push("padding", "margin", "boxSizing");
    return properties.map(key => s[key]);
  }));
  const baseline = await read();
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(baseline);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator("button")).toBeFocused();
  await expect(page.locator("button")).not.toHaveCSS("outline-style", "none");
});

test("preserves open modal geometry, popover and all their contents", async ({ page }) => {
  await render(page, `<dialog><p>Dialog</p></dialog><div popover="manual"><p>Popover</p></div>`, false);
  await page.evaluate(() => {
    document.querySelector("[popover]").showPopover();
    document.querySelector("dialog").showModal();
  });
  const read = () => page.locator("dialog, [popover], p").evaluateAll(els => els.map(el => {
    const s = getComputedStyle(el);
    return [s.padding, s.margin, s.boxSizing, el.getBoundingClientRect().toJSON()];
  }));
  const baseline = await read();
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(baseline);
  await expect(page.locator("dialog:modal")).toBeVisible();
  await expect(page.locator(":popover-open")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toBeHidden();
});

test("earlier app rules win, even with zero specificity", async ({ page }) => {
  await render(page, `<style>:where(p) { margin: 23px; padding: 9px; box-sizing: content-box }</style><p>Test</p>`);
  const p = page.locator("p");
  await expect(p).toHaveCSS("margin", "23px");
  await expect(p).toHaveCSS("padding", "9px");
  await expect(p).toHaveCSS("box-sizing", "content-box");
});

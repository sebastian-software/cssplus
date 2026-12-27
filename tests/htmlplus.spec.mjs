import { resolve } from "node:path";
import { buildSync } from "esbuild";
import { test, expect, css, render } from "./helpers.mjs";

const checkout = process.env.HTMLPLUS_DIR;
test.skip(!checkout, "Set HTMLPLUS_DIR to the htmlplus checkout. See docs/integrations.md.");

test("html+ field and atom keep native form behavior, tokens and projected content", async ({ page }) => {
  const result = buildSync({
    stdin: {
      contents: 'import "./elements/field.ts"; import "./elements/atom.ts";',
      resolveDir: resolve(checkout, "src"),
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await render(page, `
    <form style="inline-size: 384px; font: 16px/2 sans-serif; --hp-control-height: 48px; --hp-line-height: 23px">
      <hplus-field><input name="name" value="Ada"></hplus-field>
      <hplus-atom><svg slot="icon" width="16" height="16"></svg><span>Info</span></hplus-atom>
    </form>`, false);
  await page.addScriptTag({ content: result.outputFiles[0].text });
  const field = page.locator("hplus-field");
  const input = page.locator("input");
  // Fix the available width so the body margin reset is not mistaken for a field style change.
  await expect(input).toHaveCSS("width", "384px");
  await expect(input).toHaveCSS("height", "48px");
  await expect(input).toHaveCSS("padding-inline-start", "12px");
  await expect(page.locator("svg")).toHaveCSS("display", "block");
  const read = () => page.evaluate(() => {
    const atom = document.querySelector("hplus-atom");
    const field = document.querySelector("hplus-field");
    return [field, field.querySelector("input"), atom, atom.querySelector("svg"),
      atom.shadowRoot.querySelector('[part="root"]')].map(el => {
      const s = getComputedStyle(el);
      return { padding: s.padding, margin: s.margin, boxSizing: s.boxSizing, height: s.height,
        width: s.width, font: s.font, display: s.display, color: s.color, border: s.borderWidth };
    });
  });
  const baseline = await read();
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(baseline);
  await page.evaluate(css => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    for (const host of document.querySelectorAll("hplus-field,hplus-atom")) {
      const root = host.shadowRoot;
      root.adoptedStyleSheets = [sheet, ...root.adoptedStyleSheets];
    }
  }, css);
  // Field tokens take precedence. An atom that opts in gets the compact host default.
  await expect(field).toHaveCSS("line-height", "23px");
  await expect(input).toHaveCSS("line-height", "23px");
  const atom = page.locator("hplus-atom");
  await expect(atom).toHaveCSS("line-height", "16px");
  await expect(atom.locator("span[part=root]")).toHaveCSS("line-height", "16px");
  // An inline atom can explicitly keep its surrounding typography.
  await atom.evaluate(host => {
    const style = document.createElement("style");
    style.textContent = ":host { line-height: inherit }";
    host.shadowRoot.append(style);
  });
  await expect(atom).toHaveCSS("line-height", "32px");
  const [fieldHost, editor, atomHost, icon, internalSpan] = baseline;
  expect(await read()).toEqual([fieldHost, editor, atomHost, icon,
    { ...internalSpan, boxSizing: "border-box" }]);
  await field.evaluate(el => el.focus());
  await expect(input).toBeFocused();
  await input.fill("Grace");
  expect(await page.locator("form").evaluate(form => new FormData(form).get("name"))).toBe("Grace");
});

test("inspect shadow host matching in fresh fields", async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  const result = buildSync({
    stdin: { contents: 'import "./elements/field.ts";', resolveDir: resolve(checkout, "src") },
    bundle: true, write: false, format: "iife"
  });
  await render(page, '<div style="font: 16px/2 sans-serif"></div>', false);
  await page.addScriptTag({ content: result.outputFiles[0].text });
  console.log("Field results", await page.evaluate(css => {
    const values = {};
    for (const [key, rules] of Object.entries({
      blank: "", host: ":host { line-height: 1 }", low: ":where(:host) { line-height: 1 }",
      noHost: css.replace(":host {", "nonexistent {"), raw: css,
      where: css.replace(":host {", ":where(:host) {"),
      hostLast: css.replace(":host {", "nonexistent {") + "@layer cssplus.reset { :host { line-height: 1 } }",
      onlyHostLayer: "@layer cssplus.reset { :host { line-height: 1 } }",
      isHost: css.replace(":host {", ":host(*) {"),
      unrelated: "span { color: red }"
    })) {
      const field = document.createElement("hplus-field");
      field.innerHTML = "<input>";
      document.querySelector("div").append(field);
      const root = field.shadowRoot;
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(rules);
      const before = getComputedStyle(field).boxSizing;
      root.adoptedStyleSheets = [sheet, ...root.adoptedStyleSheets];
      values[key] = [before,getComputedStyle(field).boxSizing];
    }
    return JSON.stringify(values);
  },css));
});

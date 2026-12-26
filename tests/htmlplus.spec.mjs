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
    <form style="--hp-control-height: 48px">
      <hplus-field><input name="name" value="Ada"></hplus-field>
      <hplus-atom><svg slot="icon" width="16" height="16"></svg><span>Info</span></hplus-atom>
    </form>`, false);
  await page.addScriptTag({ content: result.outputFiles[0].text });
  const field = page.locator("hplus-field");
  const input = page.locator("input");
  await expect(input).toHaveCSS("height", "48px");
  await expect(input).toHaveCSS("padding-inline-start", "12px");
  await expect(page.locator("svg")).toHaveCSS("display", "block");
  const read = () => page.evaluate(() => {
    const atom = document.querySelector("hplus-atom");
    const field = document.querySelector("hplus-field");
    return [field, field.querySelector("input"), atom, atom.querySelector("svg"),
      atom.shadowRoot.querySelector('[part="root"]')].map(el => {
      const s = getComputedStyle(el);
      return [s.padding, s.margin, s.boxSizing, s.height, s.fontSize, s.display, s.color];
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
  expect(await read()).toEqual(baseline);
  await field.evaluate(el => el.focus());
  await expect(input).toBeFocused();
  await input.fill("Grace");
  expect(await page.locator("form").evaluate(form => new FormData(form).get("name"))).toBe("Grace");
});

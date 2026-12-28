import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { transformComponent, renderDeclarativeShadowDom } from "@naos-ui/compiler";
import { buildSync } from "esbuild";
import { test, expect, css, render } from "./helpers.mjs";

const filename = fileURLToPath(new URL("./fixtures/panel.wc.tsx", import.meta.url));
const source = readFileSync(filename, "utf8");
const panel = readFileSync(new URL("./fixtures/panel.css", import.meta.url), "utf8");

function compile(code) {
  const component = transformComponent({ filename, source: code, mode: "production" });
  const result = buildSync({
    stdin: { contents: component.code, resolveDir: fileURLToPath(new URL("./fixtures", import.meta.url)) },
    loader: { ".css": "text" },
    bundle: true,
    write: false,
    define: { "import.meta.env": "{}" },
    format: "iife",
  });
  return { tag: component.tagName, script: result.outputFiles[0].text };
}

test("Naos imports the text entry and shares one sheet across mounted instances", async ({ page }) => {
  const { tag, script } = compile(source.replace("@plus/css/reset.css?inline", "@plus/css/text"));
  await render(page, `<${tag}><p>Given</p></${tag}><${tag}></${tag}>`);
  await page.addScriptTag({ content: script });
  await expect(page.locator(tag).first()).toHaveCSS("padding", "11px");
  const values = await page.evaluate(tag => {
    const [a, b] = Array.from(document.querySelectorAll(tag), host => host.shadowRoot);
    return {
      sheet: a.adoptedStyleSheets.length,
      shared: a.adoptedStyleSheets[0] === b.adoptedStyleSheets[0],
      padding: getComputedStyle(a.querySelector("article")).padding,
      margin: getComputedStyle(a.querySelector("h2")).margin,
      body: getComputedStyle(a.querySelector("p")).margin,
      slot: getComputedStyle(a.host.querySelector("p")).margin,
    };
  }, tag);
  expect(values).toEqual({ sheet: 1, shared: true, padding: "8px",
    margin: "0px 0px 6px", body: "0px", slot: "0px" });
  await page.locator(tag).first().evaluate(el => el.setAttribute("data-reset-skip", ""));
  await expect(page.getByText("Given")).toHaveCSS("margin", "15px");
  await expect(page.locator(tag).first().locator("h2")).toHaveCSS("margin", "0px 0px 6px");
});

test("Naos prerenders inline CSS and reuses the same styled nodes on hydration", async ({ page }) => {
  const { html } = renderDeclarativeShadowDom({ filename, source, inlineStyles: { reset: css, panel } });
  const { tag, script } = compile(source);
  await render(page, html, false);
  const title = page.locator(tag).locator("h2");
  await expect(title).toHaveCSS("margin", "0px 0px 6px");
  const original = await title.elementHandle();
  await page.addScriptTag({ content: script });
  await expect(page.locator(tag + ":defined")).toHaveCount(1);
  expect(await title.evaluate((current, old) => current === old, original)).toBe(true);
  await expect(title).toHaveCSS("margin", "0px 0px 6px");
  await expect(page.locator(tag).locator("article")).toHaveCSS("padding", "8px");
});

import { test, expect, css, render, verticalPixels } from "./helpers.mjs";

test("only forced colors give selected editors a border, including after a type change", async ({ page }) => {
  const editors = ["", "text", "SeArCh", "tel", "url", "email", "password", "NUMBER",
    "date", "time", "DateTime-Local", "month", "week"];
  const others = ["hidden", "checkbox", "radio", "range", "color", "image", "file",
    "button", "submit", "reset", "future"];
  const inputs = types => types.map(type => `<input type="${type}">`).join("");
  await render(page, `<section><input>${inputs(editors)}<textarea></textarea>
    <select></select><select multiple></select><input popover="manual"></section>
    <aside>${inputs(others)}<button>Save</button><button disabled>Cancel</button></aside>`);
  const checkBorders = async (selector, width, style) => {
    const controls = await page.locator(selector).evaluateAll(nodes => nodes.map(el => {
      const s = getComputedStyle(el);
      return { markup: el.outerHTML, border: [s.borderWidth, s.borderStyle] };
    }));
    expect(controls.length).toBeGreaterThan(0);
    for (const { markup, border } of controls) expect(border, markup).toEqual([width, style]);
  };
  await page.emulateMedia({ contrast: "more", forcedColors: "none" });
  expect(await page.evaluate(() => matchMedia("(prefers-contrast: more)").matches)).toBe(true);
  await checkBorders("section > *", "0px", "none");

  await page.emulateMedia({ contrast: "no-preference", forcedColors: "active" });
  await checkBorders("section > *", "1px", "solid");
  await checkBorders("aside > *", "0px", "none");
  expect(await page.locator("[type=file]").evaluate(el =>
    getComputedStyle(el, "::file-selector-button").borderWidth)).toBe("0px");
  const field = page.locator("section input").first();
  await field.evaluate(el => el.type = "file");
  await expect(field).toHaveCSS("border-width", "0px");
  await field.evaluate(el => el.type = "email");
  await expect(field).toHaveCSS("border-width", "1px");
  await page.emulateMedia({ forcedColors: "none" });
  await checkBorders("section > *", "0px", "none");
});

test("system borders follow disabled fieldsets, preserve native adjustment and yield to application CSS", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await render(page, `<style>:where(.custom) { border: 3px dotted }</style>
    <span style="border: 1px solid FieldText"></span><span style="border: 1px solid GrayText"></span>
    <input readonly><textarea disabled></textarea><fieldset disabled><select></select></fieldset>
    <input class="custom" disabled>`, false);
  const fields = page.locator("input:not(.custom), textarea, select");
  const native = () => fields.evaluateAll(nodes => nodes.map(el => {
    const s = getComputedStyle(el);
    return [s.appearance, s.getPropertyValue("forced-color-adjust"), s.color, s.backgroundColor, s.opacity];
  }));
  const before = await native();
  await page.addStyleTag({ content: css });
  expect(await native()).toEqual(before);
  // Resolve the system colors in this engine instead of assuming a fixed RGB palette.
  const [enabled, disabled] = await page.locator("span").evaluateAll(nodes =>
    nodes.map(el => getComputedStyle(el).borderTop));
  const borders = () => fields.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).borderTop));
  expect(await borders()).toEqual([enabled, disabled, disabled]);
  await page.locator("fieldset").evaluate(el => el.disabled = false);
  expect(await borders()).toEqual([enabled, disabled, enabled]);
  await expect(page.locator(".custom")).toHaveCSS("border-width", "3px");
  await expect(page.locator(".custom")).toHaveCSS("border-style", "dotted");
});

test("an empty field paints a one-pixel edge before Tab and keeps a separate focus ring", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await render(page, `<style>
    body { background: Canvas }
    input { position: absolute; top: 20px; left: 20px; width: 80px; height: 32px }
  </style><input aria-label="City">`);
  const field = page.locator("input");
  await expect(field).not.toBeFocused();
  // At x=60 the top edge is y=20. The focus ring covers y=16–17 and leaves y=18–19 clear.
  const pixels = await verticalPixels(page, 60, 22);
  const surface = pixels[10], edge = pixels[20];
  expect(edge).not.toEqual(surface);
  expect(edge).not.toEqual(pixels[21]);
  await page.keyboard.press("Tab");
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS("outline-style", "solid");
  await expect(field).toHaveCSS("outline-width", "2px");
  await expect(field).toHaveCSS("outline-offset", "2px");
  const focused = await verticalPixels(page, 60, 21);
  expect(focused[16]).not.toEqual(surface);
  expect(focused.slice(17)).toEqual([focused[16], surface, surface, edge]);
});

test("forced colors respect reset boundaries and shadow adoption", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await render(page, `<section data-reset-skip><input></section><input is="x-field">
    <x-panel><input slot="name"><input></x-panel><input id="plain">`, false);
  const host = page.locator("x-panel");
  await host.evaluate(el => {
    el.attachShadow({ mode: "open" }).innerHTML = "<slot name=name></slot><slot></slot><input id=inside>";
  });
  const borders = () => page.evaluate(() =>
    [...document.querySelectorAll("input")].map(el => getComputedStyle(el).borderTop));
  const inside = host.locator("#inside");
  const native = await borders();
  const baseline = await inside.evaluate(el => getComputedStyle(el).borderTop);
  await page.addStyleTag({ content: css });
  const reset = await page.locator("#plain").evaluate(el => getComputedStyle(el).borderTop);
  expect(reset).toMatch(/^1px solid /);
  const expected = [native[0], native[1], reset, reset, reset];
  expect(await borders()).toEqual(expected);
  await expect(inside).toHaveCSS("border-top", baseline);
  await host.evaluate((el, source) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(source);
    el.shadowRoot.adoptedStyleSheets = [sheet];
  }, css);
  await expect(inside).toHaveCSS("border-width", "1px");
  expect(await borders()).toEqual(expected);
});

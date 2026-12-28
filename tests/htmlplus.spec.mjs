import { resolve } from "node:path";
import { buildSync } from "esbuild";
import { test, expect, css, render } from "./helpers.mjs";

const checkout = process.env.HTMLPLUS_DIR;
test.skip(!checkout, "Set HTMLPLUS_DIR to the htmlplus checkout. See docs/integrations.md.");

function bundle(contents = 'import "./elements/field.ts"; import "./elements/atom.ts"; import "./elements/switch.ts";') {
  return buildSync({
    stdin: {
      contents,
      resolveDir: resolve(checkout, "src"),
    },
    bundle: true,
    write: false,
    format: "iife",
  }).outputFiles[0].text;
}

// Use the same CSS export as the html+ package build, even in a source-only CI checkout.
async function addNativeStyles(page) {
  await page.addScriptTag({ content: bundle(`
    import { nativeStyles } from "./native-styles.ts";
    const style = document.createElement("style");
    style.textContent = nativeStyles;
    document.head.append(style);
  `) });
}

test("html+ editors follow the document reset unless opted out or styled in the document", async ({ page }) => {
  await render(page, `<form>
    <input id="plain">
    <hplus-field><input name="name" value="Ada"></hplus-field>
    <hplus-field><textarea></textarea></hplus-field>
    <hplus-field><select><option>One</option></select></hplus-field>
    <hplus-field data-reset-skip><input></hplus-field>
  </form>`);
  await page.addScriptTag({ content: bundle() });
  const editors = page.locator("hplus-field:not([data-reset-skip]) > :is(input, textarea, select)");
  const boxes = () => editors.evaluateAll(nodes => nodes.map(node => {
    const s = getComputedStyle(node);
    return [s.borderWidth, s.padding];
  }));
  expect(await boxes()).toEqual(Array(3).fill(["0px", "0px"]));
  await expect(page.locator("[data-reset-skip] input")).toHaveCSS("padding", "8px 12px");
  await editors.first().fill("Grace");
  await addNativeStyles(page);
  expect(await boxes()).toEqual(Array(3).fill(["1px", "8px 12px"]));
  await expect(page.locator("#plain")).toHaveCSS("padding", "0px");
  expect(await page.locator("form").evaluate(form => new FormData(form).get("name"))).toBe("Grace");
  await page.addStyleTag({ content: ":where(hplus-field > input) { padding: 3px }" });
  await expect(editors.first()).toHaveCSS("padding", "3px");
});

test("a native input and an html+ field share a ring and retain independent defaults", async ({ page }) => {
  await render(page, `<form>
    <input id="plain"><hplus-field><input id="projected"></hplus-field>
  </form>`);
  await page.addScriptTag({ content: bundle() });
  await addNativeStyles(page);
  const form = page.locator("form");
  const plain = page.locator("#plain");
  const projected = page.locator("#projected");
  const field = page.locator("hplus-field");
  await page.keyboard.press("Tab");
  await expect(plain).toBeFocused();
  const accent = await plain.evaluate(el => getComputedStyle(el).outlineColor);
  await form.evaluate(el => el.style.setProperty("--plus-ring", "#005e50"));
  await expect(plain).toHaveCSS("outline-color", "rgb(0, 94, 80)");
  await page.keyboard.press("Tab");
  await expect(projected).toBeFocused();
  await expect(projected).toHaveCSS("outline-color", "rgb(0, 94, 80)");
  await field.evaluate(el => el.style.setProperty("--plus-ring", "#7834ac"));
  await expect(projected).toHaveCSS("outline-color", "rgb(120, 52, 172)");
  await field.evaluate(el => el.style.removeProperty("--plus-ring"));
  await expect(projected).toHaveCSS("outline-color", "rgb(0, 94, 80)");
  await form.evaluate(el => el.style.removeProperty("--plus-ring"));
  await expect(projected).toHaveCSS("outline-color", "rgb(115, 115, 115)");
  await page.keyboard.press("Shift+Tab");
  await expect(plain).toHaveCSS("outline-color", accent);
});

test("html+ field and atom keep native form behavior, tokens and projected content", async ({ page }) => {
  await render(page, `
    <form style="inline-size: 384px; font: 16px/2 sans-serif; --plus-control-height: 48px; --plus-line-height: 23px; --plus-ring: #126abc">
      <hplus-field><input name="name" value="Ada"></hplus-field>
      <hplus-atom><svg slot="icon" width="16" height="16"></svg><span>Info</span></hplus-atom>
    </form>`, false);
  await page.addScriptTag({ content: bundle() });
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
  await addNativeStyles(page);
  const [fieldHost, editor, atomHost, svg, internalSpan] = baseline;
  const icon = { ...svg, boxSizing: "border-box" };
  expect(await read()).toEqual([fieldHost, editor, atomHost, icon, internalSpan]);
  await page.evaluate(css => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    for (const host of document.querySelectorAll("hplus-field,hplus-atom")) {
      const root = host.shadowRoot;
      root.adoptedStyleSheets = [sheet, ...root.adoptedStyleSheets];
    }
  }, css);
  // Field tokens take precedence. An atom that opts in gets the compact host default.
  // Using :where(:host) for the reset also changed this host's box model in WebKit.
  await expect(field).toHaveCSS("box-sizing", baseline[0].boxSizing);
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
  expect(await read()).toEqual([fieldHost, editor, atomHost, icon,
    { ...internalSpan, boxSizing: "border-box" }]);
  await field.evaluate(el => el.focus());
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("outline-color", "rgb(18, 106, 188)");
  await input.fill("Grace");
  expect(await page.locator("form").evaluate(form => new FormData(form).get("name"))).toBe("Grace");
});

test("an html+ switch keeps its motion preference and value after shadow adoption", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await render(page, '<form><hplus-switch name="updates" aria-label="Updates"></hplus-switch></form>');
  await page.addScriptTag({ content: bundle() });
  const host = page.locator("hplus-switch");
  const thumb = host.locator("[part=thumb]");
  await expect(thumb).toHaveCSS("transition-property", "transform");
  await host.evaluate((el, source) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(source);
    el.shadowRoot.adoptedStyleSheets = [sheet, ...el.shadowRoot.adoptedStyleSheets];
  }, css);
  await expect(thumb).toHaveCSS("transition-property", "transform");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(thumb).toHaveCSS("transition-property", "none");
  await host.press("Space");
  await expect(host).toBeFocused();
  expect(await thumb.evaluate(el => el.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(thumb).toHaveCSS("transition-property", "transform");
  expect(await page.locator("form").evaluate(form => new FormData(form).get("updates"))).toBe("on");
});

test("an opted-in form coordinates native colors and slotted html+ tokens", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await render(page, `<form>
    <input id="plain" aria-label="Plain">
    <hplus-field><input name="city" aria-label="City"></hplus-field>
  </form>`);
  await page.addScriptTag({ content: bundle() });
  await addNativeStyles(page);
  await page.addStyleTag({ content: `form {
    color-scheme: light dark;
    --plus-background: light-dark(#fff, #171717);
    --plus-foreground: light-dark(#171717, #fafafa);
  }` });
  const plain = page.locator("#plain");
  const field = page.locator("hplus-field input");
  await field.fill("Berlin");
  await expect(field).toHaveCSS("background-color", "rgb(23, 23, 23)");
  await expect(field).toHaveCSS("color", "rgb(250, 250, 250)");
  const native = await plain.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.locator("hplus-field").evaluate(el => el.style.setProperty("color-scheme", "light"));
  await expect(field).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(field).toHaveCSS("color", "rgb(23, 23, 23)");
  await expect(plain).toHaveCSS("background-color", native);
  await expect(field).toBeFocused();
  expect(await page.locator("form").evaluate(el => new FormData(el).get("city"))).toBe("Berlin");
});

test("html+ native.css preserves disabled editor styles in forced colors", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await render(page, `<input id="plain"><hplus-field><input disabled></hplus-field>`, false);
  await page.addScriptTag({ content: bundle() });
  const field = page.locator("hplus-field input");
  await expect(field).toHaveCSS("padding-inline-start", "12px");
  const styles = () => field.evaluate(el => {
    const s = getComputedStyle(el);
    return [s.border, s.borderRadius, s.padding, s.height, s.color, s.opacity];
  });
  const baseline = await styles();
  await page.addStyleTag({ content: css });
  await addNativeStyles(page);
  expect(await styles()).toEqual(baseline);
  await expect(page.locator("#plain")).toHaveCSS("border-width", "1px");
});

import { test, expect, css, render } from "./helpers.mjs";

const ring = ["solid", "2px", "2px"];
const outline = locator => locator.evaluate(el => {
  const s = getComputedStyle(el);
  return [s.outlineStyle, s.outlineWidth, s.outlineOffset];
});

test("Tab moves the ring between native controls, links and focusable containers", async ({ page }) => {
  await render(page, `<button>Save</button><button disabled>Disabled</button><a href="#">Help</a>
    <input><input type="checkbox"><select><option>One</option></select>
    <textarea></textarea><div tabindex="0">Panel</div>`);
  const targets = page.locator("button:enabled, a, input, select, textarea, div");
  const boxes = () => targets.evaluateAll(nodes => nodes.map(el =>
    [el.offsetWidth, el.offsetHeight, getComputedStyle(el).appearance]));
  const before = await boxes();
  for (const target of await targets.all()) {
    await expect(target).toHaveCSS("outline-style", "none");
    await page.keyboard.press("Tab");
    await expect(target).toBeFocused();
    expect(await target.evaluate(el => el.matches(":focus-visible"))).toBe(true);
    expect(await outline(target)).toEqual(ring);
  }
  expect(await boxes()).toEqual(before);
  const button = page.locator("button:enabled");
  await expect(button).toHaveCSS("outline-style", "none");
  await button.click();
  // Browsers and user preferences can differ on pointer focus.
  const visible = await button.evaluate(el => el.matches(":focus-visible"));
  await expect(button).toHaveCSS("outline-style", visible ? "solid" : "none");
});

test("the painted ring has two rows of accent and a two-pixel gap in both schemes", async ({ page }) => {
  // Compare to an independent color swatch in this browser, without assuming a fixed palette.
  await render(page, `<style>
    body { background: Canvas; color: CanvasText }
    button { position: absolute; top: 20px; left: 20px; width: 80px; height: 40px; color: CanvasText }
    span { position: absolute; left: 50px; width: 20px; height: 6px;
      background: currentColor; background: AccentColor }
  </style><span></span><button>Save</button>`);
  await page.keyboard.press("Tab");
  for (const scheme of ["light", "dark"]) {
    await page.evaluate(value => document.documentElement.style.colorScheme = value, scheme);
    const strip = await page.screenshot({ clip: { x: 60, y: 0, width: 1, height: 20 }, scale: "css" });
    const pixels = await page.evaluate(async data => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.drawImage(image, 0, 0);
      return Array.from({ length: 20 }, (_, y) => [...ctx.getImageData(0, y, 1, 1).data]);
    }, strip.toString("base64"));
    const accent = pixels[2], surface = pixels[10];
    expect(accent).not.toEqual(surface);
    expect(pixels.slice(15)).toEqual([surface, accent, accent, surface, surface]);
  }
});

test("the optional ring token follows the nearest theme without declaring a palette", async ({ page }) => {
  await render(page, `<section><button>Save</button></section>`);
  const button = page.locator("button");
  await page.keyboard.press("Tab");
  const original = await button.evaluate(el => getComputedStyle(el).outlineColor);
  expect(await button.evaluate(el => getComputedStyle(el).getPropertyValue("--plus-ring"))).toBe("");
  await page.addStyleTag({ content: ":root { --plus-primary: #005e50; --plus-secondary: #7834ac }" });
  await expect(button).toHaveCSS("outline-color", original);
  await page.addStyleTag({ content: ":root { --plus-ring: var(--plus-primary) }" });
  await expect(button).toHaveCSS("outline-color", "rgb(0, 94, 80)");
  await page.locator("section").evaluate(el => el.style.setProperty("--plus-ring", "var(--plus-secondary)"));
  await expect(button).toHaveCSS("outline-color", "rgb(120, 52, 172)");
  await button.evaluate(el => el.style.setProperty("--plus-ring", "initial"));
  await expect(button).toHaveCSS("outline-color", original);
  expect(await outline(button)).toEqual(ring);
  await expect(button).toBeFocused();
});

test("application overrides win and revert restores the native ring", async ({ page }) => {
  await render(page, "<button>Save</button>", false);
  const button = page.locator("button");
  await page.keyboard.press("Tab");
  const native = await outline(button);
  await page.addStyleTag({ content: css });
  expect(await outline(button)).toEqual(ring);
  await page.addStyleTag({ content: ":where(:focus-visible) { outline: 3px dashed red; outline-offset: 5px }" });
  expect(await outline(button)).toEqual(["dashed", "3px", "5px"]);
  await page.addStyleTag({ content: ":where(:focus-visible) { outline: revert; outline-offset: revert }" });
  expect(await outline(button)).toEqual(native);
});

test("a shadow root opts in independently and owns the focus of projected content", async ({ page }) => {
  await render(page, `<section data-reset-skip><button>Skip</button></section>
    <x-card style="--plus-ring: #126abc"><button>Slot</button></x-card>`, false);
  const host = page.locator("x-card");
  await host.evaluate(el => {
    el.attachShadow({ mode: "open" }).innerHTML = `
      <style>::slotted(button:focus-visible) { outline: 4px dotted red; outline-offset: 1px }</style>
      <slot></slot><button>Inside</button>`;
  });
  const skipped = page.getByText("Skip");
  await page.keyboard.press("Tab");
  const native = await outline(skipped);
  await page.addStyleTag({ content: css });
  expect(await outline(skipped)).toEqual(native);
  await page.keyboard.press("Tab");
  expect(await outline(page.getByText("Slot"))).toEqual(["dotted", "4px", "1px"]);
  await page.keyboard.press("Tab");
  const inside = page.getByText("Inside");
  await expect(inside).toBeFocused();
  expect(await outline(inside)).toEqual(native);
  await host.evaluate((el, text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    el.shadowRoot.adoptedStyleSheets = [sheet];
  }, css);
  expect(await outline(inside)).toEqual(ring);
  await expect(inside).toHaveCSS("outline-color", "rgb(18, 106, 188)");
  await page.keyboard.press("Shift+Tab");
  expect(await outline(page.getByText("Slot"))).toEqual(["dotted", "4px", "1px"]);
  await expect(page.getByText("Slot")).toHaveCSS("outline-color", "rgb(255, 0, 0)");
});

test("the focus rule leaves forced color adjustment under browser control", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await render(page, "<button>Save</button>", false);
  await page.keyboard.press("Tab");
  const button = page.locator("button");
  // WebKit can emulate the media query without exposing the CSS property.
  const adjustment = () => button.evaluate(el => getComputedStyle(el).getPropertyValue("forced-color-adjust"));
  const native = await adjustment();
  await page.addStyleTag({ content: css });
  expect(await outline(button)).toEqual(ring);
  expect(await adjustment()).toBe(native);
});

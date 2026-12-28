import { test, expect, css } from "./helpers.mjs";

async function load(page, { meta = "", reset = true } = {}) {
  await page.setContent(`<!doctype html><html><head>
    ${meta ? `<meta name="color-scheme" content="${meta}">` : ""}
    <style>${reset ? css : ""}</style>
    </head><body>
      <section><input aria-label="Document"><x-panel></x-panel></section>
      <input id="light" style="color-scheme: light" aria-label="Light reference">
      <input id="dark" style="color-scheme: dark" aria-label="Dark reference">
    </body></html>`);
  await page.locator("x-panel").evaluate((host, source) => {
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = '<input aria-label="Shadow">';
    if (source) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(source);
      root.adoptedStyleSheets = [sheet];
    }
  }, reset ? css : "");
}

// A meta tag can activate dark colors while the computed scheme remains normal.
// Compare actual native colors with this engine's own light and dark controls.
async function colors(page) {
  return page.evaluate(() => {
    const read = el => {
      const style = getComputedStyle(el);
      return [style.color, style.backgroundColor];
    };
    return {
      light: read(document.querySelector("#light")),
      dark: read(document.querySelector("#dark")),
      field: read(document.querySelector("section input")),
      shadow: read(document.querySelector("x-panel").shadowRoot.querySelector("input")),
    };
  });
}

async function expectScheme(page, mode) {
  const sample = await colors(page);
  expect(sample.light).not.toEqual(sample.dark);
  expect(sample.field).toEqual(sample[mode]);
  expect(sample.shadow).toEqual(sample[mode]);
}

test("the reset preserves the default palette without an author opt-in", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await load(page, { reset: false });
  const native = await colors(page);
  await load(page);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "normal");
  expect(await colors(page)).toEqual(native);
});

for (const source of ["HTML", "CSS"]) {
  test(`${source} opt-in follows system changes and permits local overrides`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await load(page, { meta: source === "HTML" ? "light dark" : "" });
    if (source === "CSS") await page.addStyleTag({ content: ":root { color-scheme: light dark }" });
    await expectScheme(page, "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expectScheme(page, "dark");
    const scope = page.locator("section");
    await scope.evaluate(el => el.style.setProperty("color-scheme", "light"));
    await expectScheme(page, "light");
    await scope.evaluate(el => el.style.removeProperty("color-scheme"));
    await expectScheme(page, "dark");
  });
}

test("a single dark palette works on a light system and a page rule can override it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await load(page, { meta: "dark" });
  await expectScheme(page, "dark");
  await page.addStyleTag({ content: ":root { color-scheme: light }" });
  await expectScheme(page, "light");
});

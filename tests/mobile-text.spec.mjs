import { test, expect, css } from "./helpers.mjs";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  // Playwright's mobile viewport emulation is unavailable in Firefox.
  isMobile: async ({ browserName }, use) => use(browserName !== "firefox"),
});

const markup = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
  <style>html { font-size: 16px } p { font-size: 0.875rem }</style>
  <p>${"Text with an explicit size. ".repeat(120)}</p><x-label></x-label>`;

test("text adjustment starts at the document root and yields to local overrides", async ({ page }) => {
  // An unsupported declaration disappears from CSSOM, so also check both source spellings.
  expect(css).toMatch(/-webkit-text-size-adjust:\s*100%;\s*text-size-adjust:\s*100%;/);
  await page.setContent(markup);
  await page.locator("x-label").evaluate((host, css) => {
    host.attachShadow({ mode: "open" }).innerHTML = `<style>${css}</style><span>Label</span>`;
  }, css);
  const properties = ["text-size-adjust", "-webkit-text-size-adjust"];
  const read = () => page.evaluate(properties => {
    const host = document.querySelector("x-label");
    const nodes = [document.documentElement, document.body, host, host.shadowRoot.querySelector("span")];
    return properties.map(prop => nodes.map(el => getComputedStyle(el).getPropertyValue(prop)));
  }, properties);
  const supported = await page.evaluate(props => props.map(p => CSS.supports(p, "100%")), properties);
  const original = await read();
  await page.addStyleTag({ content: css });
  const expected = original.map((row, i) => supported[i] ? row.map(() => "100%") : row);
  expect(await read()).toEqual(expected);
  await page.locator("html").evaluate(el => el.setAttribute("data-reset-skip", ""));
  expect(await read()).toEqual(original);
  await page.locator("html").evaluate(el => el.removeAttribute("data-reset-skip"));
  await page.addStyleTag({ content: ":where(html) { -webkit-text-size-adjust: auto; text-size-adjust: auto }" });
  expect(await read()).toEqual(original.map((row, i) => supported[i] ? row.map(() => "auto") : row));
});

test("relative text can grow and the page permits pinch zoom", async ({ page, browserName }) => {
  await page.setContent(markup);
  await page.addStyleTag({ content: css });
  const text = page.locator("p");
  await expect(text).toHaveCSS("font-size", "14px");
  await page.addStyleTag({ content: "html { font-size: 32px }" });
  await expect(text).toHaveCSS("font-size", "28px");
  await expect(text).toHaveCSS("touch-action", "auto");

  // Chromium exposes multi-touch input through CDP. Check actual visual zoom
  // instead of forcing the scale or assuming that a change in font size is zoom.
  if (browserName === "chromium") {
    const session = await page.context().newCDPSession(page);
    const touch = (type, radius) => session.send("Input.dispatchTouchEvent", {
      type, touchPoints: radius ? [{ id: 1, x: 195 - radius, y: 300 }, { id: 2, x: 195 + radius, y: 300 }] : []
    });
    const scale = () => page.evaluate(() => visualViewport.scale);
    await expect.poll(scale).toBeCloseTo(1);
    await touch("touchStart", 40);
    for (let radius = 45; radius <= 150; radius += 5) await touch("touchMove", radius);
    await touch("touchEnd", 0);
    await expect.poll(scale).toBeGreaterThan(1);
    await expect(text).toHaveCSS("font-size", "28px");
  }
});

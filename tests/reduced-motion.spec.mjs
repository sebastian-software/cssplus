import { test, expect, css, render } from "./helpers.mjs";

for (const reducedMotion of ["no-preference", "reduce"]) {
  test(`the reset leaves motion to each owner under ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await render(page, "<button>Toggle</button><div></div><x-panel></x-panel>", false);
    await page.evaluate(() => {
      const root = document.querySelector("x-panel").attachShadow({ mode: "open" });
      root.innerHTML = "<button>Toggle</button><div></div>";
    });

    // Compare the platform defaults, including generated boxes. A global tiny
    // duration can introduce transitions on elements with no authored effect.
    const snapshot = () => page.evaluate(() => {
      const read = style => [style.transitionProperty, style.transitionDuration,
        style.transitionDelay, style.animationName, style.animationDuration,
        style.animationIterationCount, style.scrollBehavior];
      const shadow = document.querySelector("x-panel").shadowRoot;
      return [document.documentElement, document.body, ...document.body.children, ...shadow.children]
        .filter(el => el.localName !== "style")
        .map(el => [null, "::before", "::after"].map(pseudo => read(getComputedStyle(el, pseudo))));
    });
    const native = await snapshot();
    await page.addStyleTag({ content: css });
    await page.evaluate(source => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(source);
      document.querySelector("x-panel").shadowRoot.adoptedStyleSheets = [sheet];
    }, css);
    expect(await snapshot()).toEqual(native);

    // An independent app can still choose its own timing. Only the button
    // follows the recommended opt-in pattern in this fixture.
    const styles = `
      div { transition: transform 240ms linear 120ms; scroll-behavior: smooth; }
      div::before { content: ""; animation: pulse 800ms infinite; }
      @keyframes pulse { from { opacity: .5 } to { opacity: 1 } }
      button { transition: none; }
      @media (prefers-reduced-motion: no-preference) {
        button { transition: transform 240ms linear 120ms; }
      }`;
    await page.addStyleTag({ content: styles });
    await page.evaluate(source => {
      const root = document.querySelector("x-panel").shadowRoot;
      const style = document.createElement("style");
      style.textContent = source;
      root.append(style);
    }, styles);
    const moving = reducedMotion === "no-preference";
    await expect(page.locator("button")).toHaveCount(2);
    for (const button of await page.locator("button").all()) {
      await expect(button).toHaveCSS("transition-property", moving ? "transform" : "none");
      await expect(button).toHaveCSS("transition-duration", moving ? "0.24s" : "0s");
      await expect(button).toHaveCSS("transition-delay", moving ? "0.12s" : "0s");
    }
    await expect(page.locator("div")).toHaveCount(2);
    for (const panel of await page.locator("div").all()) {
      await expect(panel).toHaveCSS("transition-duration", "0.24s");
      await expect(panel).toHaveCSS("transition-delay", "0.12s");
      await expect(panel).toHaveCSS("scroll-behavior", "smooth");
      expect(await panel.evaluate(el => {
        const pseudo = getComputedStyle(el, "::before");
        return [pseudo.animationName, pseudo.animationDuration, pseudo.animationIterationCount];
      })).toEqual(["pulse", "0.8s", "infinite"]);
    }
  });
}

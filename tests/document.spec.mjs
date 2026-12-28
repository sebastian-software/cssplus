import { readFileSync } from "node:fs";
import { test, expect, css, render } from "./helpers.mjs";

test("the text export contains the complete CSS asset", () => {
  expect(css).toBe(readFileSync(new URL("../reset.css", import.meta.url), "utf8"));
  expect(css).not.toMatch(/@import/i);
  // ADR-0018. Keep the local filter first without introducing a descendant combinator.
  const rules = css.replace(/\/\*[^]*?\*\//g, "");
  expect(rules).not.toMatch(/&\s*:where\(|\)\s+&/);
  expect(rules).toContain(":where(table)&");
  // ADR-0010 reserves the only important declaration for the hidden attribute.
  expect(css.match(/!\s*important\b/gi)).toHaveLength(1);
  expect(css).toMatch(/display:\s*none\s*!important/);
});

test("hidden wins over ordinary layout styles until the attribute is removed", async ({ page }) => {
  await render(page, `<style>.grid { display: grid }</style>
    <div class="grid" hidden>Grid</div><button hidden="hidden" style="display:flex">Button</button>
    <section hidden="false" class="grid">Still hidden</section><canvas hidden class="grid"></canvas>`);
  const displays = () => page.locator("div, button, section, canvas").evaluateAll(nodes =>
    nodes.map(n => getComputedStyle(n).display));
  expect(await displays()).toEqual(["none", "none", "none", "none"]);
  await page.locator("[hidden]").evaluateAll(nodes => nodes.forEach(n => n.removeAttribute("hidden")));
  expect(await displays()).toEqual(["grid", "flex", "grid", "grid"]);
  await page.locator("div").evaluate(node => node.hidden = true);
  await expect(page.locator("div")).toBeHidden();
});

test("until-found keeps its native box and fragment navigation reveals the target", async ({ page }) => {
  await render(page, `<a href="#answer">Find answer</a>
    <section hidden="UNTIL-FOUND"><p id="answer">The answer</p></section>`, false);
  const section = page.locator("section");
  const visibility = () => section.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.display, style.contentVisibility];
  });
  const native = await visibility();
  await page.addStyleTag({ content: css });
  expect(await visibility()).toEqual(native);
  await page.locator("a").click();
  await expect(section).not.toHaveAttribute("hidden");
  await expect(page.locator("#answer")).toBeVisible();
});

test("the cssplus.reset layer respects the application's declared order", async ({ page }) => {
  await render(page, `<style>
    @layer cssplus.reset, app;
    @layer app { :where(p) { margin: 11px } }
  </style><p>Styled</p><h2>Reset</h2>`);
  await expect(page.locator("p")).toHaveCSS("margin", "11px");
  await expect(page.locator("h2")).toHaveCSS("margin", "0px");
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

test("unset clears margins while revert restores the browser's style", async ({ page }) => {
  await render(page, '<section style="margin:31px"><p>Text</p></section>', false);
  const values = await page.locator("p").evaluate(el => {
    const read = () => getComputedStyle(el).marginBlockStart;
    const result = { native: read() };
    for (const value of ["0", "initial", "unset", "revert", "inherit"]) {
      el.style.margin = value;
      result[value] = read();
    }
    return result;
  });
  expect(values.native).not.toBe("0px");
  expect(values).toMatchObject({ "0": "0px", initial: "0px", unset: "0px",
    revert: values.native, inherit: "31px" });
});

test("clears list markers and indentation and lets authors restore numbering", async ({ page }) => {
  await render(page, `<main>
    <ul dir="rtl"><li>Outer<ul><li>Inner</li></ul></li></ul>
    <ol><li>First</li></ol><ul role="list"><li>Plain</li></ul>
    <menu><li>Action</li></menu>
  </main><x-card><ol><li>Projected</li></ol></x-card>`);
  const lists = await page.locator("main :is(ul, ol, menu)").evaluateAll(els => els.map(el => {
    const list = getComputedStyle(el);
    const item = getComputedStyle(el.firstElementChild);
    return [list.margin, list.padding, item.display, item.listStyleType, item.listStyleImage, item.listStylePosition];
  }));
  expect(lists).toEqual(Array(5).fill(["0px", "0px", "list-item", "none", "none", "outside"]));
  await expect(page.locator("x-card li")).toHaveCSS("list-style-type", "none");
  await page.addStyleTag({ content: ":where(main ol) { list-style: decimal; padding-inline-start: 2em }" });
  await expect(page.locator("main ol > li")).toHaveCSS("list-style-type", "decimal");
  await expect(page.locator("main ol")).toHaveCSS("padding-inline-start", "32px");
});

test("controls lose borders but keep keyboard focus, visibility and native appearance", async ({ page }) => {
  await render(page, `<button>Go</button><input><input type="checkbox">
    <select><option>First</option></select><textarea></textarea>
    <div hidden></div><div hidden="until-found">Find</div>`, false);
  const state = () => page.locator("button,input,textarea,select,div").evaluateAll(els =>
    els.map(el => {
      const s = getComputedStyle(el);
      return [s.display, s.contentVisibility, s.appearance];
    }));
  const before = await state();
  await page.addStyleTag({ content: css });
  expect(await state()).toEqual(before);
  await page.keyboard.press("Tab");
  await expect(page.locator("button")).toBeFocused();
  await expect(page.locator("button")).not.toHaveCSS("outline-style", "none");
  await page.keyboard.press("Tab");
  await expect(page.locator("input").first()).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.locator("[type=checkbox]")).toBeChecked();
});

test("normalizes overlay spacing and restores centering without opening hidden elements", async ({ page }) => {
  await render(page, '<dialog><p>Dialog</p></dialog><div popover="manual"><p>Popover</p></div>');
  const dialog = page.locator("dialog");
  const popover = page.locator("[popover]");
  await expect(dialog).toBeHidden();
  await expect(popover).toBeHidden();
  for (const [locator, method] of [[dialog, "show"], [dialog, "showModal"], [popover, "showPopover"]]) {
    const offsets = await locator.evaluate((el, method) => {
      el[method]();
      const rect = el.getBoundingClientRect();
      return [rect.left + rect.width / 2 - innerWidth / 2, rect.top + rect.height / 2 - innerHeight / 2];
    }, method);
    await expect(locator).toBeVisible();
    await expect(locator).toHaveCSS("border-width", "0px");
    await expect(locator).toHaveCSS("padding", "0px");
    await expect(locator.locator("p")).toHaveCSS("margin", "0px");
    expect(Math.abs(offsets[0])).toBeLessThan(1);
    if (method !== "show") expect(Math.abs(offsets[1])).toBeLessThan(1);
    if (method === "showModal") await page.keyboard.press("Escape");
    else await locator.evaluate(el => el.localName === "dialog" ? el.close() : el.hidePopover());
    await expect(locator).toBeHidden();
  }
});

test("a declared image width includes the border unless the author opts out", async ({ page }) => {
  await render(page, `<style>img { border: 8px solid }</style>
    <img alt="" width="100" height="50" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='50'/%3E">`);
  const widths = await page.locator("img").evaluate(async el => {
    await el.decode();
    const before = el.getBoundingClientRect().width;
    el.style.boxSizing = "content-box";
    return [el.naturalWidth, before, el.getBoundingClientRect().width];
  });
  expect(widths).toEqual([100, 100, 116]);
});

test("body uses a unitless line height and respects local typography and opt-out", async ({ page }) => {
  await render(page, `<style>
    html { font-size: 16px; line-height: 2 }
    nav { font-size: 20px }
    article { line-height: 1.5 }
  </style><nav>One<br>Two</nav><article><p>One<br>Two</p></article>`);
  const body = page.locator("body");
  await expect(page.locator("html")).toHaveCSS("line-height", "32px");
  await expect(body).toHaveCSS("line-height", "16px");
  await expect(page.locator("nav")).toHaveCSS("line-height", "20px");
  await expect(page.locator("nav")).toHaveCSS("height", "40px");
  await expect(page.locator("p")).toHaveCSS("height", "48px");
  await body.evaluate(node => node.setAttribute("data-reset-skip", ""));
  await expect(body).toHaveCSS("line-height", "32px");
  await body.evaluate(node => node.removeAttribute("data-reset-skip"));
  await page.addStyleTag({ content: ":where(body) { line-height: 1.25 }" });
  await expect(page.locator("nav")).toHaveCSS("line-height", "25px");
  await expect(page.locator("p")).toHaveCSS("line-height", "24px");
});

test("type follows the parent independently of HTML rank and application overrides win", async ({ page }) => {
  await render(page, `<style>
    article { font: italic 500 21px/32px sans-serif }
    :where(p) { margin: 23px; padding: 9px; box-sizing: content-box }
    :where(h2) { font-size: 15px }
  </style><article><h1>Title</h1><h2>Section</h2><h3>Item</h3><strong>Strong</strong>
    <pre>Code</pre><p>Text</p><button>Go</button><a href="#">Link</a></article>`);
  const values = await page.locator("h1,h3,strong,pre,button").evaluateAll(els =>
    els.map(el => {
      const s = getComputedStyle(el);
      return [s.fontFamily, s.fontSize, s.fontWeight, s.fontStyle, s.lineHeight];
    }));
  expect(values).toEqual(Array(5).fill(["sans-serif", "21px", "500", "italic", "32px"]));
  await expect(page.locator("h2")).toHaveCSS("font-size", "15px");
  await expect(page.locator("h1")).toHaveRole("heading");
  await expect(page.locator("a")).toHaveCSS("text-decoration-line", "underline");
  const p = page.locator("p");
  await expect(p).toHaveCSS("margin", "23px");
  await expect(p).toHaveCSS("padding", "9px");
  await expect(p).toHaveCSS("box-sizing", "content-box");
});

for (const fallback of [false, true]) {
  const mode = fallback ? "forced fallback" : "native feature detection";
  test("elements and generated boxes share the same reset boundary with " + mode, async ({ page }) => {
    const sheet = fallback ? css.replaceAll("(box-sizing: revert-rule)", "(box-sizing: unsupported-test-value)") : css;
    if (fallback) expect(sheet).not.toBe(css);
    await render(page, `<style>
      @layer widget { .widget::before { box-sizing: border-box } }
      @layer cssplus.reset { :where(.shared)::after { box-sizing: border-box } }
      *::before, *::after { content: "x" }
      .override::after { box-sizing: content-box }
    </style>
      <div></div><x-badge><span></span></x-badge>
      <div is="x-panel"><span></span></div><div data-reset-skip><span></span></div>
      <div style="box-sizing:content-box"></div><div class="override"></div>
      <div data-reset-skip style="box-sizing:border-box">
        <span class="widget"></span><span class="shared"></span>
      </div>`, false);
    await page.addStyleTag({ content: sheet });
    const sizes = await page.locator("div, x-badge, span").evaluateAll(nodes =>
      nodes.map(el => [null, "::before", "::after"].map(pseudo => getComputedStyle(el, pseudo).boxSizing)));
    const reset = Array(3).fill("border-box");
    const native = Array(3).fill("content-box");
    // Sizing the originating element and either decoration are independent.
    // Excluded boxes must retain earlier declarations even in the same layer.
    expect(sizes).toEqual([
      reset, native, reset, native, native, native, native,
      ["content-box", "border-box", "border-box"], ["border-box", "border-box", "content-box"],
      ["border-box", "content-box", "content-box"], ["content-box", "border-box", "content-box"],
      ["content-box", "content-box", "border-box"],
    ]);
  });
}

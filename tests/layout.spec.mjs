import { test, expect, css, render } from "./helpers.mjs";

const poster = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360'/%3E";

test("fieldsets shrink around wide controls in horizontal and vertical writing", async ({ page }) => {
  await render(page, `<style>
    form { inline-size: 180px; font: 16px/24px sans-serif }
    input, select { max-inline-size: 100% }
  </style>
  <form><fieldset><input size="40"></fieldset>
    <fieldset><select><option>Versicherungsnummer des Hauptversicherungsnehmers</option></select></fieldset>
  </form>
  <form style="writing-mode: vertical-rl"><fieldset><input size="40"></fieldset></form>`);
  const sizes = await page.locator("fieldset").evaluateAll(nodes => nodes.map(n => {
    const vertical = getComputedStyle(n).writingMode === "vertical-rl";
    const size = el => vertical ? el.offsetHeight : el.offsetWidth;
    return [size(n.parentElement), size(n), size(n.firstElementChild)];
  }));
  for (const [available, group, control] of sizes) {
    expect(available).toBe(180);
    expect(group).toBe(available);
    expect(control).toBeLessThanOrEqual(group);
  }
});

test("pre scrolls long lines locally and renders a leading tab like two spaces", async ({ page }) => {
  await render(page, `<div style="width: 180px; font: 16px/24px monospace">
    <pre><code>\t<span>first</span>\n  <span>second</span>\nconst options = { keepEveryCharacter: true };</code></pre>
    <pre class="custom">Other</pre></div>`);
  const pre = page.locator("pre").first();
  const layout = await pre.evaluate(node => {
    const [tab, spaces] = [...node.querySelectorAll("span")].map(el =>
      el.getBoundingClientRect().left - node.getBoundingClientRect().left);
    node.scrollLeft = 32;
    return {
      outer: node.parentElement.scrollWidth, inner: node.scrollWidth, scroll: node.scrollLeft,
      tab, spaces, whiteSpace: getComputedStyle(node).whiteSpace
    };
  });
  expect(layout.outer).toBe(180);
  expect(layout.inner).toBeGreaterThan(180);
  expect(layout.scroll).toBe(32);
  expect(layout.tab).toBeGreaterThan(0);
  expect(layout.tab).toBeCloseTo(layout.spaces, 0);
  expect(layout.whiteSpace).toBe("pre");
  await page.addStyleTag({ content: ":where(.custom) { overflow: visible; tab-size: 4 }" });
  await expect(page.locator(".custom")).toHaveCSS("tab-size", "4");
  await expect(page.locator(".custom")).toHaveCSS("overflow-x", "visible");
});

test("images and videos shrink proportionally without stretching small media", async ({ page }) => {
  await render(page, `<div style="width: 240px">
    <picture><img width="640" height="360" src="${poster}" alt=""></picture>
    <video width="640" height="360" poster="${poster}"></video>
    <img width="80" height="45" src="${poster}" alt="">
    <canvas width="320" height="180"></canvas><svg width="16" height="16"></svg>
  </div>`);
  const sizes = await page.evaluate(async () => {
    await Promise.all([...document.images].map(image => image.decode()));
    return [...document.querySelectorAll("img,video,canvas,svg")].map(el => {
      const { width, height } = el.getBoundingClientRect();
      return [getComputedStyle(el).display, width, height];
    });
  });
  expect(sizes).toEqual([
    ["block", 240, 135], ["block", 240, 135], ["block", 80, 45],
    ["block", 320, 180], ["inline", 16, 16],
  ]);
});

test("embedded media fit a narrow column without stretching or losing their block size", async ({ page }) => {
  // A local PNG gives both embed and object a rendered box in all three engines.
  const png = await page.evaluate(() => document.createElement("canvas").toDataURL());
  await render(page, `<div style="width: 800px">
    <iframe title="Example" srcdoc="Hello" width="640" height="360"></iframe>
    <audio controls></audio>
    <embed type="image/png" src="${png}" width="350" height="80">
    <object type="image/png" data="${png}" width="350" height="80"></object>
  </div>`);
  const sizes = () => page.locator("div > *").evaluateAll(nodes =>
    nodes.map(node => [node.offsetWidth, node.offsetHeight]));
  const wide = await sizes();
  expect(wide[0]).toEqual([640, 360]);
  expect(wide[1][0]).toBeGreaterThan(180);
  expect(wide[1][1]).toBeGreaterThan(0);
  expect(wide.slice(2)).toEqual([[350, 80], [350, 80]]);
  await page.locator("div").evaluate(node => node.style.width = "180px");
  expect(await sizes()).toEqual(wide.map(([, height]) => [180, height]));
  await page.addStyleTag({ content: ":where(iframe, audio, embed, object) { max-inline-size: none }" });
  expect(await sizes()).toEqual(wide);
});

test("media use the inline axis, and author sizing and display take precedence", async ({ page }) => {
  await render(page, `<style>:where(.icon) { display: inline; block-size: 24px; max-inline-size: none }</style>
    <div style="writing-mode: vertical-rl; height: 90px">
      <img width="640" height="360" src="${poster}" alt="">
      <iframe title="Vertical" width="320" height="240"></iframe>
    </div><img class="icon" src="${poster}" alt="">`);
  const size = await page.locator("div img").evaluate(async el => {
    await el.decode();
    return [el.offsetWidth, el.offsetHeight];
  });
  expect(size).toEqual([160, 90]);
  expect(await page.locator("iframe").evaluate(el => [el.offsetWidth, el.offsetHeight])).toEqual([320, 90]);
  const icon = page.locator(".icon");
  await expect(icon).toHaveCSS("display", "inline");
  await expect(icon).toHaveCSS("block-size", "24px");
  await expect(icon).toHaveCSS("max-inline-size", "none");
});

test("the block rule never reveals hidden media or closed popovers", async ({ page }) => {
  await render(page, `<img hidden src="${poster}" alt=""><canvas hidden="until-found"></canvas>
    <video hidden></video><canvas popover></canvas>`, false);
  const visibility = () => page.locator("img,canvas,video").evaluateAll(els => els.map(el => {
    const s = getComputedStyle(el);
    return [s.display, s.contentVisibility];
  }));
  const before = await visibility();
  await page.addStyleTag({ content: css });
  expect(await visibility()).toEqual(before);
  const popup = page.locator("[popover]");
  await expect(popup).toBeHidden();
  await popup.evaluate(el => el.showPopover());
  await expect(popup).toHaveCSS("display", "block");
  await popup.evaluate(el => el.hidePopover());
  await expect(popup).toBeHidden();
});

test("tables keep independent borders, remove gaps and indentation, and inherit border colors", async ({ page }) => {
  await render(page, `<section style="border-color: rgb(5, 65, 75); text-indent: 2em">
    <table><tr><td>A</td><td>B</td></tr></table>
  </section>`);
  const table = page.locator("table");
  await expect(table).toHaveCSS("border-collapse", "separate");
  await expect(table).toHaveCSS("border-color", "rgb(5, 65, 75)");
  await expect(page.locator("td").first()).toHaveCSS("text-indent", "0px");
  const gap = () => table.evaluate(el => {
    const [a, b] = el.rows[0].cells;
    return b.getBoundingClientRect().left - a.getBoundingClientRect().right;
  });
  expect(await gap()).toBe(0);
  await page.addStyleTag({ content: ":where(table) { border-spacing: 8px }" });
  expect(await gap()).toBe(8);
  await page.addStyleTag({ content: ":where(table) { border-collapse: collapse }" });
  await expect(table).toHaveCSS("border-collapse", "collapse");
  expect(await gap()).toBe(0);
});

test("a sticky header keeps its painted bottom border when table rows scroll", async ({ page }) => {
  await render(page, `<style>
    div { height: 100px; overflow: auto }
    th { position: sticky; top: 0; height: 40px; background: white; border-bottom: 6px solid red }
    td { height: 32px }
  </style><div><table>
    <thead><tr><th>Title</th></tr></thead>
    <tbody>${"<tr><td>Sample</td></tr>".repeat(10)}</tbody>
  </table></div>`);
  const top = await page.locator("div").evaluate(el => {
    el.scrollTop = 74;
    return el.querySelector("th").getBoundingClientRect().top;
  });
  expect(top).toBe(0);
  // The computed border stays red even if the engine paints it with the scrolled grid.
  const png = await page.screenshot({ clip: { x: 8, y: 36, width: 4, height: 4 }, scale: "css" });
  const pixel = await page.evaluate(async data => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(image, 0, 0);
    return [...ctx.getImageData(1, 1, 1, 1).data];
  }, png.toString("base64"));
  expect(pixel).toEqual([255, 0, 0, 255]);
});

test("long words and unmarked or linked URLs fit flex items across scripts", async ({ page }) => {
  const url = "https://example.org/" + "q".repeat(80);
  await render(page, `<style>section { display: flex; width: 140px }</style>
    <section><p lang="de">Donaudampfschifffahrtsgesellschaft</p></section>
    <section><p>URL ${url}</p></section>
    <section><h2><a href="${url}">${url}</a></h2></section>
    <section><p lang="ar" dir="rtl">اللغةالعربيةاللغةالعربيةاللغةالعربيةاللغةالعربية</p></section>
    <section><p lang="ja">日本語の文章では単語の間に空白がなくても改行できます。</p></section>`);
  const rows = page.locator("section");
  const fits = await rows.evaluateAll(els => els.map(el => {
    const item = el.firstElementChild;
    const range = document.createRange();
    range.selectNodeContents(item);
    const lines = new Set([...range.getClientRects()].map(rect => rect.top));
    return el.scrollWidth <= el.clientWidth && lines.size > 1;
  }));
  expect(fits).toEqual(Array(5).fill(true));
  expect((await rows.allTextContents()).slice(1, 3)).toEqual([`URL ${url}`, url]);
  await expect(page.locator("a")).toHaveAttribute("href", url);
  await expect(page.locator("a")).toHaveCSS("overflow-wrap", "anywhere");
});

test("normal opportunities, soft hyphens and explicit no-wrap styles still work", async ({ page }) => {
  await render(page, `<style>
    main { font: 20px/24px monospace; width: 6.5ch }
    h3 { hyphens: auto }
    .single { white-space: nowrap }
  </style><main lang="de">
    <p>Rot <span>Blau</span></p>
    <p>Sil&shy;<span>ben</span>&shy;tren&shy;nung</p>
    <h3>Donaudampfschifffahrtsgesellschaft</h3>
    <p class="single">Donaudampfschifffahrtsgesellschaft</p>
    <pre>Donaudampfschifffahrtsgesellschaft</pre>
  </main>`);
  const secondLines = await page.locator("span").evaluateAll(els => els.map(el =>
    el.getClientRects()[0].top - el.parentElement.getBoundingClientRect().top));
  for (const offset of secondLines) expect(offset).toBeGreaterThanOrEqual(20);
  await expect(page.locator("h3")).toHaveCSS("hyphens", "auto");
  const overflows = await page.locator("h3,.single,pre").evaluateAll(els =>
    els.map(el => el.scrollWidth > el.clientWidth));
  expect(overflows).toEqual([false, true, true]);
});

import { test, expect, css, render } from "./helpers.mjs";

test("the padding list handles implicit and mixed-case types and leaves other widgets alone", async ({ page }) => {
  // Give even zero-padding controls a visible default in a lower layer.
  await render(page, `<form style="letter-spacing: 2px">
    <input><input type=""><input type="SeArCh"><input type="NUMBER"><input type="DateTime-Local">
    <input type="file"><input type="color"><input type="range"><input type="future">
    <input class="custom" type="number">
  </form>`, false);
  await page.addStyleTag({ content: `
    @layer defaults, cssplus.reset;
    @layer defaults { input { padding: 9px } }
    :where(.custom) { padding: 7px; letter-spacing: 3px }
  ` });
  const padding = () => page.locator("input").evaluateAll(nodes => nodes.map(n => getComputedStyle(n).padding));
  const native = await padding();
  await page.addStyleTag({ content: css });
  expect(await padding()).toEqual([...Array(5).fill("0px"), ...native.slice(5, 9), "7px"]);
  await expect(page.locator(".custom")).toHaveCSS("letter-spacing", "3px");
  const field = page.locator("input").first();
  await field.evaluate(input => input.type = "file");
  await expect(field).toHaveCSS("padding", native[5]);
  await field.evaluate(input => input.removeAttribute("type"));
  await expect(field).toHaveCSS("padding", "0px");
});

test("controls inherit tracking and preserve native colors and states on light and dark surfaces", async ({ page }) => {
  const controls = `<input placeholder="Hint"><input disabled><input readonly>
    <button>Save</button><textarea></textarea><select><optgroup label="City"><option>Lima</option></optgroup></select>
    <input type="file">`;
  await render(page, `<style>form { font: 500 18px/24px sans-serif; letter-spacing: 1px }</style>
    <form style="color-scheme:light; background:#182534; color:#f8fafc">${controls}</form>
    <form style="color-scheme:dark; background:white; color:black">${controls}</form>`, false);
  const read = () => page.locator("form *").evaluateAll(nodes => nodes.map(node => {
    const palette = pseudo => {
      const s = getComputedStyle(node, pseudo);
      return [s.color, s.backgroundColor, s.opacity, s.appearance];
    };
    const pseudo = node.type === "file" ? "::file-selector-button" : "::placeholder";
    return [palette(), node.matches("[placeholder], [type=file]") && palette(pseudo)];
  }));
  const before = await read();
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(before);
  const tracking = await page.locator("form *").evaluateAll(nodes => nodes.map(n => getComputedStyle(n).letterSpacing));
  expect(new Set(tracking)).toEqual(new Set(["1px"]));
});

test("search, number and calendar fields support editing, stepping and submission", async ({ page, browserName }) => {
  await render(page, `<form style="font: 18px/32px sans-serif">
    <input type="search" name="query"><input type="number" step="2" name="count" value="4">
    <input type="date" name="day"><input type="time" name="time"><input disabled name="skip">
  </form>`);
  const [search, number, date] = await page.locator("input").evaluateAll(nodes =>
    nodes.map(n => n.getBoundingClientRect().height));
  expect(number).toBe(search);
  // Verify the visible effect of resetting Chromium's inner date wrapper.
  if (browserName === "chromium") expect(date).toBe(search);
  await page.keyboard.press("Tab");
  await expect(page.locator("[name=query]")).toBeFocused();
  await page.keyboard.type("cssplus");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowUp");
  await page.locator("[name=day]").fill("2026-03-16");
  await page.locator("[name=time]").fill("09:45");
  expect(await page.locator("form").evaluate(form => Object.fromEntries(new FormData(form)))).toEqual({
    query: "cssplus", count: "6", day: "2026-03-16", time: "09:45"
  });
});

test("single selects have room for a line while listboxes keep their rows and groups", async ({ page }) => {
  const items = `<optgroup label="City"><option>Lima</option><option>Rome</option><option>Oslo</option></optgroup>`;
  await render(page, `<form style="font: 18px/36px sans-serif">
    <select>${items}</select><select size="1">${items}</select>
    <select size="4">${items}</select><select multiple>${items}</select></form>`, false);
  const listboxes = page.locator("select[size='4'], select[multiple]");
  const minimums = () => listboxes.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).minBlockSize));
  const before = await minimums();
  await page.addStyleTag({ content: css });
  const sizes = await page.locator("select").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().height));
  for (const height of sizes.slice(0, 2)) expect(height).toBeGreaterThanOrEqual(36);
  expect(await minimums()).toEqual(before);
  for (const height of sizes.slice(2)) expect(height).toBeGreaterThan(sizes[0]);
  await page.locator("select").first().selectOption("Rome");
  await expect(page.locator("select").first()).toHaveValue("Rome");
  await listboxes.last().selectOption(["Lima", "Oslo"]);
  await expect(listboxes.last()).toHaveValues(["Lima", "Oslo"]);
});

test("the native file button follows typography and keeps a gap before the filename in both directions", async ({ page }) => {
  await render(page, `<form style="font: 500 20px/32px sans-serif; letter-spacing: 1px">
    <input type="file" name="upload"><input type="file" dir="rtl"><button>Save</button>
  </form>`);
  const files = page.locator("input");
  expect((await files.first().boundingBox()).height).toBe((await page.locator("button").boundingBox()).height);
  expect(await files.evaluateAll(nodes => nodes.map(node => {
    const s = getComputedStyle(node, "::file-selector-button");
    return [s.fontSize, s.fontWeight, s.letterSpacing, s.padding, s.borderWidth, s.marginLeft, s.marginRight];
  }))).toEqual([
    ["20px", "500", "1px", "0px", "0px", "0px", "5px"],
    ["20px", "500", "1px", "0px", "0px", "5px", "0px"]
  ]);
  await files.first().setInputFiles({ name: "sample.txt", mimeType: "text/plain", buffer: Buffer.from("sample") });
  const uploaded = await page.locator("form").evaluate(form => new FormData(form).get("upload").name);
  expect(uploaded).toBe("sample.txt");
  await page.addStyleTag({ content: "input::file-selector-button { padding: 6px }" });
  expect(await files.first().evaluate(n => getComputedStyle(n, "::file-selector-button").padding)).toBe("6px");
});

test("textarea resizing follows the block axis, respects rows and yields to author rules", async ({ page }) => {
  await render(page, `<style>:where(.fixed) { resize: none; padding: 8px }</style>
    <textarea rows="1"></textarea><textarea rows="4"></textarea>
    <textarea style="writing-mode: vertical-rl"></textarea><textarea class="fixed"></textarea>`);
  const areas = page.locator("textarea");
  const [short, tall, vertical, fixed] = await areas.evaluateAll(nodes => nodes.map(n => ({
    resize: getComputedStyle(n).resize, height: n.getBoundingClientRect().height
  })));
  // Firefox reports the resolved physical direction.
  expect(["block", "vertical"]).toContain(short.resize);
  expect(["block", "horizontal"]).toContain(vertical.resize);
  expect(tall.height).toBeGreaterThan(short.height * 3);
  expect(fixed.resize).toBe("none");
  await expect(areas.last()).toHaveCSS("padding", "8px");
});

test("form rules respect projected content, skipped subtrees and shadow-root adoption", async ({ page }) => {
  const fields = '<input type="search"><textarea></textarea><input type="file">';
  await render(page, `<x-edit>${fields}</x-edit><section data-reset-skip>${fields}</section>`, false);
  await page.locator("x-edit").evaluate((host, fields) => {
    host.attachShadow({ mode: "open" }).innerHTML = `<slot></slot>${fields}`;
  }, fields);
  const read = () => page.evaluate(() => {
    const styles = root => {
      const [editor, file] = root.querySelectorAll("input");
      return [getComputedStyle(editor).padding, getComputedStyle(root.querySelector("textarea")).resize,
        getComputedStyle(file, "::file-selector-button").padding];
    };
    const host = document.querySelector("x-edit");
    return [styles(host), styles(document.querySelector("section")), styles(host.shadowRoot)];
  });
  const before = await read();
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(before);
  await page.locator("x-edit").evaluate((host, css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    host.shadowRoot.adoptedStyleSheets = [sheet];
  }, css);
  expect(await read()).toEqual([before[0], before[1], ["0px", expect.stringMatching(/^(block|vertical)$/), "0px"]]);
});

import { test, expect, css, render } from "./helpers.mjs";

test("only planned properties change across the native HTML inventory", async ({ page }, testInfo) => {
  await render(page, `<main>
    <section><h1>Title</h1><h2>Section</h2><p>Text</p></section>
    <blockquote>Quote</blockquote><figure>Photo</figure><pre>Code</pre><hr>
    <ol><li>First</li></ol><ul><li>Second</li></ul><menu><li>Item</li></menu>
    <dl><dt>Term</dt><dd>Description</dd></dl>
    <details open><summary>More</summary>Body</details>
    <table><tr><th>Title</th><td>Value</td></tr></table>
    <form><fieldset><legend>Form</legend>
      <input type="text"><input type="search"><input type="checkbox">
      <input type="radio"><input type="date"><input type="file"><input type="range">
      <button>Next</button><textarea>Text</textarea><select><option>Option</option></select>
    </fieldset></form>
  </main>`, false);

  const read = () => page.evaluate(() => {
    const props = ["margin", "padding", "boxSizing", "display", "fontSize", "lineHeight",
      "borderWidth", "listStyleType", "borderSpacing", "appearance", "fontFamily"];
    return [...document.querySelectorAll("body,main,main *")].map(el => {
      const style = getComputedStyle(el);
      return {
        tag: el.localName,
        type: el.getAttribute("type"),
        values: Object.fromEntries(props.map(k => [k, style[k]])),
      };
    });
  });
  const native = await read();
  await page.addStyleTag({ content: css });
  const after = await read();
  await testInfo.attach("inventory.json", {
    body: JSON.stringify({ native, after }, null, 2),
    contentType: "application/json",
  });
  const expected = structuredClone(native);
  const blocks = new Set("body main section h1 h2 p blockquote figure pre hr li dl dt dd form".split(" "));
  for (const { tag, values } of expected) {
    if (blocks.has(tag) || ["ol", "ul", "menu"].includes(tag)) {
      values.margin = "0px";
      values.boxSizing = "border-box";
      if (blocks.has(tag)) values.padding = "0px";
    }
  }
  expect(after).toEqual(expected);
});

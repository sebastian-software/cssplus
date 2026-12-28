import { readFileSync } from "node:fs";

const markup = readFileSync(new URL("elements.html", import.meta.url), "utf8");

// The WHATWG index also lists SVG, MathML and autonomous custom elements separately.
export const tags = `a abbr address area article aside audio b base bdi bdo blockquote body br button
  canvas caption cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed
  fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img
  input ins kbd label legend li link main map mark menu meta meter nav noscript object ol optgroup
  option output p picture pre progress q rp rt ruby s samp script search section select selectedcontent
  slot small source span strong style sub summary sup table tbody td template textarea tfoot th thead
  time title tr track u ul var video wbr`.split(/\s+/);

export const types = `hidden text search tel url email password date month week time datetime-local number
  range color checkbox radio file submit image reset button`.split(/\s+/);

export async function measure(page, css) {
  await page.setContent(markup);
  await page.evaluate(types => {
    const fieldset = document.querySelector("fieldset");
    for (const type of types) {
      const input = document.createElement("input");
      input.type = type;
      input.alt = "Sample";
      fieldset.append(input);
    }
    // Use DOM construction so an engine with an older select parser retains the tag.
    const select = document.createElement("select");
    const button = document.createElement("button");
    button.append(document.createElement("selectedcontent"));
    select.append(button, new Option("Choice"));
    fieldset.append(select);
    document.querySelector("#normal").show();
    document.querySelector("#modal").showModal();
    document.querySelector("#popover").showPopover();
    window.samples = [...document.querySelectorAll("*")];
  }, types);
  const read = () => page.evaluate(() => {
    const props = ["display", "margin", "padding", "boxSizing", "borderWidth", "borderStyle",
      "fontSize", "fontFamily", "fontWeight", "fontStyle", "lineHeight", "verticalAlign",
      "textDecorationLine", "textAlign", "listStyleType", "borderSpacing", "appearance",
      "minInlineSize", "maxInlineSize", "borderCollapse", "borderColor", "textIndent",
      "overflowWrap", "hyphens", "overflowX", "overflowY", "tabSize"];
    return window.samples.map(el => {
      const s = getComputedStyle(el);
      const type = el.getAttribute("type");
      const key = el.id ? "#" + el.id : type ? "[" + type + "]" :
        el.multiple ? "[multiple]" : "";
      return { tag: el.localName, label: el.localName + key,
        values: Object.fromEntries(props.map(prop => [prop, s[prop]])) };
    });
  });
  const native = await read();
  await page.addStyleTag({ content: css });
  const after = await read();
  return native.map(({ tag, label, values }, i) => ({ tag, label, native: values, reset: after[i].values }));
}

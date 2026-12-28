import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Keep the pre-alpha.14 container check here solely for matched comparisons.
const unknown = `:not(
      html, body, main, header, footer, nav, aside, section, article, search, dialog,
      div, address, form, hgroup, h1, h2, h3, h4, h5, h6, p, pre, blockquote,
      figure, figcaption, dl, dt, dd, li, ul, ol, menu, details, summary, head,
      table, caption, colgroup, thead, tbody, tfoot, tr, td, th, fieldset, legend, picture,
      a, span, button, label, slot, ins, del, map, object, canvas, noscript,
      abbr, b, bdi, bdo, cite, code, data, dfn, em, i, kbd, mark, q, ruby,
      rp, rt, s, samp, small, strong, sub, sup, time, u, var, output, video, audio,
      datalist, select, optgroup, option, selectedcontent
    )`;

// Derive controls from the same declarations. Stop if the CSS structure changes.
export function variants(css, diagnose = false) {
  const clean = css.replace(/\/\*[^]*?\*\//g, "");
  const guard = clean.match(/:not\(:where\(\s*(\[is\], \[data-reset-skip\]),\s*:is\(\1\) \*\s*\)\)/);
  if (!guard) throw Error("Update the benchmark controls for reset.css");
  const [boundary, exclusions] = guard;
  const replace = selectors => clean.replace(boundary, `:not(:where(${selectors}))`);
  const simple = replace(exclusions);
  const old = "[is], [slot], [data-reset-skip]";
  const legacy = replace(`${unknown} *, ${old}, :is(${old}) *`);
  if (diagnose) {
    return { current: css, simple, legacy, tags: replace(`${unknown} *, ${exclusions}`) };
  }
  const scoped = `@scope (:root) to (${exclusions}) { ${simple} }`;
  return { current: css, simple, legacy, scoped, native: "" };
}

export async function references(dir) {
  const sources = JSON.parse(await readFile(new URL("sources.json", import.meta.url)));
  const sheets = {};
  for (const id of Object.keys(sources)) {
    sheets[id] = (await readFile(join(dir, id + ".css"), "utf8")).trim();
  }
  return sheets;
}

export async function styles(dir, diagnose) {
  const local = variants(await readFile(new URL("../reset.css", import.meta.url), "utf8"), diagnose);
  return dir && !diagnose ? { ...local, ...await references(dir) } : local;
}

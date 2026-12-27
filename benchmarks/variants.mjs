import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Derive controls from the same declarations. Stop if the CSS structure changes.
export function variants(css, diagnose = false) {
  const clean = css.replace(/\/\*[^]*?\*\//g, "");
  const guard = clean.match(/:not\(:where\(\s*:not\(([^)]+)\) \*,\s*([^\n]+),\s*:is\(([^)]+)\) \*\s*\)\)/);
  if (!guard || guard[2] !== guard[3]) throw Error("Update the benchmark controls for reset.css");
  const [, containers, exclusions] = guard;
  const replace = extra => clean.replace(guard[0], `:not(:where(${exclusions}${extra}))`);
  const simple = replace("");
  if (diagnose) {
    return {
      current: css,
      simple,
      tags: replace(`, :not(${containers}) *`),
      attrs: replace(`, :is(${exclusions}) *`),
    };
  }
  const scoped = `@scope (:root) to (:not(${containers}), ${exclusions}) { ${clean.replace(guard[0], "")} }`;
  return { current: css, simple, scoped, native: "" };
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

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { omissions } from "./omissions.mjs";

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");

test("each single omission removes exactly one complete rule from the original sheet", () => {
  const { identical, ...variants } = omissions(css, "rules");
  assert.equal(identical, css);
  assert.equal(Object.keys(variants).length, 30);
  assert.equal(new Set(Object.values(variants)).size, 30);
  const blocks = text => text.match(/^    }$|^  :host/gm).length;
  for (const [id, variant] of Object.entries(variants)) {
    assert.equal(blocks(variant), blocks(css) - 1, id);
    assert.equal(variant.split("{").length, variant.split("}").length, id);
  }
  assert.doesNotMatch(variants.noFieldPadding, /@media \(forced-colors/);
  assert.match(variants.noFieldWidth, /@media \(forced-colors/);
  assert.match(variants.noMargins, /margin:\s*auto/);
  assert.doesNotMatch(variants.noMargins, /margin:\s*unset/);
});

test("omit the box rule and ancestor check separately and together", () => {
  const { noBoxes, noAncestors, noBoxesOrAncestors, noPseudos } = omissions(css, "Boxes,guards");
  assert.equal(noAncestors, css.replace(/,\s*:is\(\[is\], \[data-reset-skip\]\) \*/, ""));
  assert.equal(noBoxesOrAncestors, noBoxes.replace(/,\s*:is\(\[is\], \[data-reset-skip\]\) \*/, ""));
  assert.doesNotMatch(noBoxes, /box-sizing:/);
  assert.equal(noPseudos, css.replace("&, &::before, &::after", "&"));
});

test("fail loudly on an unknown selection or a changed rule inventory", () => {
  assert.throws(() => omissions(css, "Missing"), /Unknown omission/);
  assert.throws(() => omissions(css.replace(":where(table)&", ":where(article)&"), "rules"), /Tables/);
  assert.throws(() => omissions(css + "\n    :where(div)& {\n    }\n", "groups"), /inventory/);
});

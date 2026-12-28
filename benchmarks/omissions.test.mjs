import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { boxControls, omissions, transferVariants, unpainted } from "./omissions.mjs";
import { names } from "../inventory/pseudos.mjs";

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");

test("the transfer controls leave both filters on elements and remove them from pseudo-elements", () => {
  const sheets = { ...omissions(css, "transfer"), ...omissions(css, "origin") };
  assert.equal(sheets.pseudoRule.replace("revert-rule", "revert-layer"), sheets.pseudoMarker);
  assert.equal(sheets.identical, css);
  assert.doesNotMatch(sheets.noPseudos, /::before|::after/);
  for (const id of transferVariants) {
    const sheet = sheets[id];
    assert.doesNotMatch(sheet, /&::before|&::after/);
    assert.equal(sheet.match(/::before|::after/g).length, 2);
    assert.match(sheet, /^  ::before, ::after \{ [^{}]*box-sizing:/m);
    const keys = sheet.match(/--_plus-[\w-]+: border-box;/g) ?? [];
    assert.equal(keys.length, Number(["pseudoMarker", "pseudoRegistered", "pseudoRule"].includes(id)));
    const element = sheet.slice(sheet.indexOf("  :not(:where(")).replace(/\n      --_plus-[\w-]+: border-box;/, "");
    assert.equal(element, sheets.noPseudos.slice(sheets.noPseudos.indexOf("  :not(:where(")));
  }
});

test("the pseudo experiment changes only the two generated box selectors", () => {
  const { identical, pseudoExclude, pseudoNested, pseudoAll, pseudoAllow, noPseudos } = omissions(css, "pseudos");
  assert.equal(identical, css);
  const filter = ":not(:where(" + unpainted.join(", ") + "))";
  assert.equal(pseudoExclude.replaceAll(filter, ""), boxControls(css).directBox);
  const reduced = names.filter(name => !unpainted.includes(name));
  const fullList = css.match(/:where\(\s*(a, abbr,[^()]+)\)&/)[1].trim().split(/,\s*/);
  assert.deepEqual(fullList, names);
  for (const [variant, tags] of [[pseudoAll, names], [pseudoAllow, reduced], [pseudoNested, reduced]]) {
    const target = ":where(" + tags.join(", ") + ")&";
    const selector = variant === pseudoNested
      ? target + " { &::before, &::after { box-sizing: border-box; } }"
      : target + "::before, " + target + "::after { box-sizing: border-box; }";
    assert.equal(variant.replace("    " + selector + "\n\n", ""), noPseudos);
  }
});

test("the native list is limited to boxes, hidden, focus and popover states", () => {
  const { noNativeList } = omissions(css, "NativeList");
  const group = noNativeList.match(/^    & \{([^]*?)^    }/m);
  assert.ok(group);
  assert.match(group[1], /box-sizing: border-box/);
  const nested = [...group[1].matchAll(/^      (\S.*) \{$/gm)].map(match => match[1]);
  assert.deepEqual(nested, [
    "@supports not (box-sizing: revert-rule)",
    ':where([hidden]:not([hidden="until-found" i]))&',
    ":where(:focus-visible)&",
    ":where([popover])&",
    ":where(:popover-open)&",
  ]);
  assert.match(noNativeList.replace(group[0], ""), /:where\(table\)&/);
});

test("each single omission removes exactly one complete rule from the original sheet", () => {
  const { identical, ...variants } = omissions(css, "rules");
  assert.equal(identical, css);
  assert.equal(Object.keys(variants).length, 32);
  assert.equal(new Set(Object.values(variants)).size, 32);
  const blocks = text => text.match(/^    }$|^      }$|^  :host/gm).length -
    (text.match(/^      @media /gm) ?? []).length;
  for (const [id, variant] of Object.entries(variants)) {
    // The box treatment spans the global and nested feature queries.
    assert.equal(blocks(variant), blocks(css) - (id === "noBoxes" ? 2 : 1), id);
    assert.equal(variant.split("{").length, variant.split("}").length, id);
  }
  assert.doesNotMatch(variants.noFieldPadding, /@media \(forced-colors/);
  assert.match(variants.noFieldWidth, /@media \(forced-colors/);
  assert.match(variants.noMargins, /margin:\s*auto/);
  assert.equal(variants.noMargins.match(/margin:\s*unset/g).length, 1);
  assert.match(variants.noMargins, /:where\(\[popover\]\)& \{\s*margin: unset/);
  assert.doesNotMatch(variants.noPopover, /:where\(\[popover\]\)&/);
});

test("omit the box rule and ancestor check separately and together", () => {
  const { noBoxes, noAncestors, noBoxesOrAncestors, noPseudos } = omissions(css, "Boxes,guards");
  assert.equal(noAncestors, css.replace(/,\s*:is\(\[is\], \[data-reset-skip\]\) \*/, ""));
  assert.equal(noBoxesOrAncestors, noBoxes.replace(/,\s*:is\(\[is\], \[data-reset-skip\]\) \*/, ""));
  assert.doesNotMatch(noBoxes, /box-sizing:/);
  assert.doesNotMatch(noPseudos, /&::before/);
  assert.doesNotMatch(noPseudos, /--_plus-pseudo-box|revert-rule|::before|::after/);
  assert.doesNotMatch(noBoxes, /--_plus-pseudo-box|revert-rule|::before|::after/);
  assert.match(noPseudos, /box-sizing: border-box/);
});

test("fail loudly on an unknown selection or a changed rule inventory", () => {
  assert.throws(() => omissions(css, "Missing"), /Unknown omission/);
  assert.throws(() => omissions(css.replace(":where(table)&", ":where(article)&"), "rules"), /Tables/);
  assert.throws(() => omissions(css + "\n    :where(div)& {\n    }\n", "groups"), /inventory/);
});

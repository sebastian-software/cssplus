import assert from "node:assert/strict";

// Source-level controls only. Keep the author's exact nesting and unsupported
// selectors intact, including the forced-colors block inside FieldPadding.
const targets = {
  Hidden: "[hidden]", Fieldset: "fieldset)", Margins: "body, h1",
  Padding: "html, body", Borders: "hr, iframe", FieldPadding: ["textarea, select, input:is(", "padding"],
  MediaDisplay: "img, video, canvas", MediaWidth: "img, video, iframe", MediaHeight: "img, video)",
  Tables: "table)", Wrapping: "p, h1", Code: "pre)", TextSize: "html:root)", LineHeight: "body)",
  Fonts: "h1, h2", Focus: ":focus-visible", ControlFonts: "button, input",
  FieldWidth: ["textarea, select, input:is(", "max-inline-size"], SelectHeight: "select:not",
  DatePadding: "input)&::-webkit-", FileButton: "input[type=file", Resize: "textarea)",
  Scripts: "sub, sup", Decoration: "s, del", Alignment: "caption, th", Lists: "ul, ol",
  Dialog: "dialog)", Modal: "dialog:modal", Popover: "[popover]", PopoverOpen: ":popover-open",
};

const groups = {
  Spacing: ["Margins", "Padding", "Borders", "Popover"],
  Controls: ["Fieldset", "FieldPadding", "ControlFonts", "FieldWidth", "SelectHeight", "DatePadding", "FileButton", "Resize"],
  Media: ["MediaDisplay", "MediaWidth", "MediaHeight"],
  Text: ["Wrapping", "Code", "TextSize", "LineHeight", "Fonts", "Scripts", "Decoration", "Alignment", "Lists"],
  Overlays: ["Dialog", "Modal", "PopoverOpen"],
};

// Remove the complete transfer, including initialization and the fallback,
// before reconstructing the direct controls. Leave the native wrapper intact.
export function boxControls(css) {
  const setup = /^  \* \{\s*--_plus-pseudo-box: initial;\s*\}\s*@supports \(box-sizing: revert-rule\) \{\s*::before, ::after \{\s*box-sizing: var\(--_plus-pseudo-box, revert-rule\);\s*\}\s*\}/m;
  const native = /^      box-sizing: border-box;\s*--_plus-pseudo-box: border-box;\s*@supports not \(box-sizing: revert-rule\) \{\s*&::before, &::after \{\s*box-sizing: border-box;\s*\}\s*\}/m;
  assert.match(css, setup, "Update the pseudo-element controls for reset.css");
  assert.match(css, native, "Update the native box controls for reset.css");
  const replace = rule => css.replace(setup, "").replace(native, rule);
  const element = "      box-sizing: border-box;";
  return {
    directBox: replace(element + "\n\n      &::before, &::after {\n        box-sizing: border-box;\n      }"),
    nestedBox: replace("      &, &::before, &::after { box-sizing: border-box; }"),
    withoutPseudos: replace(element),
    withoutBoxes: replace(""),
  };
}

// No painted marker in the three-engine inventory. This is a measurement
// hypothesis, not a normative list of replaced elements.
export const unpainted = ["audio", "br", "iframe", "svg", "textarea", "video", "wbr"];
export const pseudoVariants = ["pseudoExclude", "pseudoNested", "pseudoAll", "pseudoAllow"];

// Only the originating element checks the native list and both opt-outs.
// The two marker strategies prevent an excluded child from inheriting a
// parent's decision. The registered version explicitly inherits on pseudos.
export const transferVariants = ["pseudoGlobal", "pseudoInherit", "pseudoMarker", "pseudoRegistered", "pseudoRule"];

function transferControls(css, selection) {
  const { withoutPseudos } = boxControls(css);
  const layer = "@layer cssplus.reset {";
  assert.ok(css.includes(layer));
  const transfer = (rule, marker = "", setup = "") => {
    const sheet = withoutPseudos.replace(layer, layer + "\n" + setup + "  ::before, ::after { " + rule + " }");
    const element = "box-sizing: border-box;";
    return marker ? sheet.replace(element, element + "\n      " + marker + ": border-box;") : sheet;
  };
  const local = "--_plus-pseudo-box";
  const registered = "--_plus-registered-box";
  const marker = transfer("box-sizing: var(" + local + ", revert-layer);", local,
    "  * { " + local + ": initial; }\n");
  if (selection === "origin") {
    return { identical: css, pseudoMarker: marker,
      pseudoRule: marker.replace(", revert-layer)", ", revert-rule)"), noPseudos: withoutPseudos };
  }
  return {
    identical: css,
    pseudoGlobal: transfer("box-sizing: border-box;"),
    pseudoInherit: transfer("box-sizing: inherit;"),
    pseudoMarker: marker,
    pseudoRegistered: "@property " + registered + " { syntax: \"*\"; inherits: false; }\n" +
      transfer(registered + ": inherit; box-sizing: var(" + registered + ", revert-layer);", registered),
    noPseudos: withoutPseudos,
  };
}

function pseudoControls(css, list) {
  const { directBox, withoutPseudos } = boxControls(css);
  const tags = css.match(list)[0].trim().slice(":where(".length, -1).trim().split(/,\s*/);
  const reduced = tags.filter(tag => !unpainted.includes(tag));
  assert.equal(tags.length - reduced.length, unpainted.length);
  const both = target => target + "::before, " + target + "::after";
  // Keep the component exclusions in the outer block. Control for the
  // different nesting of the second list by also testing all native names.
  const separate = names => withoutPseudos.replace(list, match =>
    "    " + both(":where(" + names.join(", ") + ")&") + " { box-sizing: border-box; }\n\n" + match);
  return {
    identical: css,
    pseudoExclude: directBox.replace(both("&"), both(":not(:where(" + unpainted.join(", ") + "))&")),
    pseudoNested: withoutPseudos.replace(list, match =>
      "    :where(" + reduced.join(", ") + ")& { " + both("&") + " { box-sizing: border-box; } }\n\n" + match),
    pseudoAll: separate(tags),
    pseudoAllow: separate(reduced),
    noPseudos: withoutPseudos,
  };
}

// This intentionally targets the indentation of reset.css. Fail if rules are
// added or cease to match their selector and first declaration.
export function omissions(css, selection) {
  const list = /^    :where\(\s*a, abbr,[^{}]*?\)(?=& \{)/m;
  assert.match(css, list, "Update the native element list control");
  if (selection === "pseudos") return pseudoControls(css, list);
  if (selection === "transfer" || selection === "origin") return transferControls(css, selection);
  const leaves = css.replace(list, "");
  const blocks = [...leaves.matchAll(/^(    |      )(?:&|:where\()[^{}]*\{[^]*?^\1\}/gm)].map(match => match[0]);
  assert.equal(blocks.length, Object.keys(targets).length, "Update the reset rule inventory");
  const rules = {};
  for (const [id, prefix] of Object.entries(targets)) {
    const [selector, property] = Array.isArray(prefix) ? prefix : [prefix];
    const hits = blocks.filter(block => {
      const normalized = block.trim().replace(/^:where\(\s*/, "").replace(/\s+/g, " ");
      return normalized.startsWith(selector) && (!property || normalized.includes("{ " + property + ":"));
    });
    assert.equal(hits.length, 1, "Check the omission for " + id);
    rules[id] = hits[0];
  }
  assert.equal(new Set(Object.values(rules)).size, blocks.length);
  const omit = ids => ids.reduce((sheet, id) => {
    assert.ok(rules[id], "Unknown block " + id);
    return sheet.replace(rules[id], "");
  }, css);
  const replace = (pattern, replacement) => {
    const variant = css.replace(pattern, replacement);
    assert.notEqual(variant, css, "Check the control for " + pattern);
    return variant;
  };
  const singles = { Host: replace(/^  :host \{[^{}]*\}/m, "") };
  for (const id of Object.keys(rules)) singles[id] = omit([id]);
  const { withoutBoxes, withoutPseudos } = boxControls(css);
  singles.Boxes = withoutBoxes;
  const combined = Object.fromEntries(Object.entries(groups).map(([id, ids]) => [id, omit(ids)]));
  const ancestors = /,\s*:is\(\[is\], \[data-reset-skip\]\) \*/;
  const guards = {
    Ancestors: replace(ancestors, ""),
    IsAncestor: replace(ancestors, ", [data-reset-skip] *"),
    SkipAncestor: replace(ancestors, ", [is] *"),
    NativeList: replace(list, "    "),
    Pseudos: withoutPseudos,
    BoxesOrAncestors: singles.Boxes.replace(ancestors, ""),
  };
  const options = { ...singles, ...combined, ...guards };
  const sets = { rules: Object.keys(singles), groups: Object.keys(combined), guards: Object.keys(guards) };
  const variants = { identical: css };
  for (const id of selection.split(",").flatMap(key => Object.hasOwn(sets, key) ? sets[key] : [key])) {
    if (!Object.hasOwn(options, id)) throw Error("Unknown omission " + id);
    variants["no" + id] = options[id];
  }
  return variants;
}

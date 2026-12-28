// Runs in the browser. Build everything outside each timed interval.
export function prepare({ styles, shape }) {
  const { count, levels, mixed } = shape;
  const target = document.createElement("style");
  const app = document.createElement("style");
  document.head.append(target, app);
  app.textContent = `
    x-item { display: block }
    .tone * { outline-color: rgb(10 20 30) }
  `;
  if (shape.id === "decorated") {
    app.textContent += `
      main p::before, main p::after {
        content: ""; display: inline-block; width: 12px; height: 8px; padding-inline: 2px;
        background: currentColor;
      }
    `;
  }
  const template = document.createElement("main");
  if (shape.id === "catalog") {
    // Two plain paragraphs per card keep the patch cost comparable.
    const card = document.createElement("article");
    card.innerHTML = `
      <header><h2><a href="#detail">Sample title</a></h2><span>Category</span></header>
      <section><p>A description with a few words</p><ul><li>Size</li><li>Color</li></ul></section>
      <footer><p>Available now</p><nav><a href="#detail"><span>Details</span></a></nav><small>Updated</small></footer>`;
    for (let i = 0; i < count / 16; ++i) template.append(card.cloneNode(true));
  }
  if (shape.id === "icons") {
    // Half the nodes exercise the proposed exclusion. Keep patched p elements
    // childless apart from text, like the other trees.
    const card = document.createElement("article");
    card.innerHTML = '<svg width="12" height="12"></svg>Sample<br><p>Detail</p>';
    for (let i = 0; i < count / 4; ++i) template.append(card.cloneNode(true));
  }
  const branches = template.childElementCount ? 0 : count / (levels * 2);
  for (let b = 0; b < branches; ++b) {
    let parent = template;
    for (let d = 0; d < levels; ++d) {
      const tag = mixed && !d && b % 4 === 0 ? "x-item" : "div";
      const container = document.createElement(tag);
      if (shape.exclusions && !d) {
        if (b % 4 === 1) container.setAttribute("data-reset-skip", "");
        if (b % 4 === 2) container.setAttribute("is", "x-panel");
      }
      const p = document.createElement("p");
      p.textContent = "Sample";
      container.append(p);
      parent.append(container);
      parent = container;
    }
  }
  const main = template.cloneNode(true);
  if (main.querySelectorAll("*").length !== count) throw Error("Unexpected tree size");
  const probe = document.createElement("aside");
  probe.innerHTML = `<p>A</p><x-card><p>B</p><p slot="name">C</p></x-card>
    <div data-reset-skip><p>D</p></div><section is="x-panel"><p>E</p></section>`;
  document.body.append(probe);
  const checks = {};
  for (const [id, css] of Object.entries(styles)) {
    target.textContent = css;
    const values = [...probe.querySelectorAll("p")].map(el => getComputedStyle(el).marginTop);
    if (!target.sheet.cssRules.length && css) throw Error("No rules for " + id);
    if (id.startsWith("pseudo") || ["current", "identical", "baseline", "scoped", "simple", "tags", "legacy"].includes(id)) {
      const light = ["tags", "legacy"].includes(id) ? "16px" : "0px";
      const skipped = ["tags", "simple"].includes(id) ? "0px" : "16px";
      const expected = ["0px", light, light, skipped, skipped];
      if (String(values) !== String(expected)) throw Error(id + " failed its boundary check: " + values);
    }
    if (Object.hasOwn(styles, "identical") && id.startsWith("no")) {
      const plain = ["noSpacing", "noMargins"].includes(id) ? "16px" : "0px";
      const both = ["noAncestors", "noBoxesOrAncestors"].includes(id);
      const skip = both || id === "noSkipAncestor" ? "0px" : "16px";
      const builtIn = both || id === "noIsAncestor" ? "0px" : "16px";
      const expected = [plain, plain, plain, skip, builtIn];
      if (String(values) !== String(expected)) throw Error(id + " failed its boundary check: " + values);
    }
    checks[id] = values;
  }
  probe.remove();

  window.runSample = id => {
    target.textContent = styles[id];
    const root = template.cloneNode(true);
    for (const host of root.querySelectorAll("x-item")) {
      host.attachShadow({mode: "open"}).append(document.createElement("slot"));
    }
    const items = root.querySelectorAll("p");
    const patches = Array.from({length: 512}, (_, index) => {
      const p = items[Math.floor((index + 0.5) * items.length / 512)];
      return [p, p.cloneNode(true)];
    });
    // Flush changes in the empty document before timing attachment.
    void document.body.offsetHeight;
    const start = performance.now();
    document.body.append(root);
    const height = root.offsetHeight;
    const attached = performance.now();
    root.classList.add("tone");
    void root.offsetHeight;
    const styled = performance.now();
    for (const [p, replacement] of patches) p.replaceWith(replacement);
    const finalHeight = root.offsetHeight;
    const patched = performance.now();
    if (height < 1 || height !== finalHeight ||
        getComputedStyle(root.querySelector("p")).outlineColor !== "rgb(10, 20, 30)") {
      throw Error("Unexpected layout or style in " + id);
    }
    root.remove();
    void document.body.offsetHeight;
    return { mount: attached - start, restyle: styled - attached, patch: patched - styled, height };
  };
  return checks;
}

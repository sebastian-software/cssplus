import { test, expect, css, render } from "./helpers.mjs";

test("typed and general rules respond to the same live exclusions in both trees", async ({ page }) => {
  const content = `<section><table></table><input><p>Text</p>
    <div hidden style="display:grid"></div><x-child hidden style="display:flex"></x-child></section>`;
  await render(page, `<x-panel>${content}</x-panel>`, false);
  const observations = await page.evaluate(({ css, content }) => {
    const root = document.querySelector("x-panel").attachShadow({ mode: "open" });
    root.innerHTML = "<slot></slot>" + content;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    const read = () => [document, root].map(tree => {
      const style = tag => getComputedStyle(tree.querySelector(tag));
      return [style("table").borderSpacing, style("input").borderWidth, style("p").marginTop,
        style("p").boxSizing, style("div").display, style("x-child").display];
    });
    const native = read();
    document.adoptedStyleSheets = [sheet];
    root.adoptedStyleSheets = [sheet];
    const reset = read();
    const changes = [];
    for (const attr of ["is", "data-reset-skip"]) {
      for (const tree of [document, root]) tree.querySelector("section").setAttribute(attr, "x-panel");
      changes.push(read());
      for (const tree of [document, root]) tree.querySelector("section").removeAttribute(attr);
      changes.push(read());
    }
    return { native, reset, changes };
  }, { css, content });
  const { native, reset, changes } = observations;
  for (const [spacing, ...rest] of reset) {
    expect(["0px", "0px 0px"]).toContain(spacing);
    expect(rest).toEqual(["0px", "0px", "border-box", "none", "flex"]);
  }
  expect(changes).toEqual([native, reset, native, reset]);
});

test("native popovers reset and center while custom hosts and excluded popovers retain their styles", async ({ page }) => {
  await render(page, `<x-card><p popover="manual">Native</p></x-card>
  <x-popup popover="manual">Custom</x-popup>
  <section data-reset-skip><p popover="manual">Skipped</p></section>
  <div is="x-panel" popover="manual">Customized</div>`, false);
  await page.addStyleTag({ content: `
    @layer probe { :where([popover]) { margin: 13px; padding: 7px; border: 3px solid } }
    ${css}` });
  const panels = page.locator("[popover]");
  const boxes = await panels.evaluateAll(nodes => {
    customElements.define("x-popup", class extends HTMLElement {});
    return nodes.map(el => {
      const style = getComputedStyle(el);
      const read = () => [style.paddingTop, style.borderTopWidth, style.marginTop];
      const closed = read();
      el.showPopover();
      const open = read();
      const rect = el.getBoundingClientRect();
      const centered = Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 1 &&
        Math.abs(rect.top + rect.height / 2 - innerHeight / 2) < 1;
      el.hidePopover();
      return { closed, open, centered };
    });
  });
  expect(boxes[0].closed).toEqual(["0px", "0px", "0px"]);
  expect(boxes[0].open.slice(0, 2)).toEqual(["0px", "0px"]);
  expect(boxes[0].centered).toBe(true);
  for (const box of boxes.slice(1)) {
    expect(box.closed).toEqual(["7px", "3px", "13px"]);
    expect(box.open).toEqual(box.closed);
  }
});

test("hidden, fieldset and pre rules stay within the adopting tree", async ({ page }) => {
  const content = `<div hidden style="display:grid">Grid</div><fieldset></fieldset><pre>Code</pre>`;
  await render(page, `<x-box hidden style="display:block">${content}</x-box>
    <section data-reset-skip>${content}</section><div slot="label" hidden style="display:flex"></div>`, false);
  const host = page.locator("x-box");
  await host.evaluate((node, content) => {
    node.attachShadow({ mode: "open" }).innerHTML = `<slot></slot>${content}`;
  }, content);
  const read = () => page.evaluate(() => {
    const styles = root => {
      const style = tag => getComputedStyle(root.querySelector(tag));
      return [style("div").display, style("fieldset").minInlineSize, style("pre").tabSize, style("pre").overflowX];
    };
    const host = document.querySelector("x-box");
    return {
      host: getComputedStyle(host).display, assigned: getComputedStyle(document.querySelector("[slot]")).display,
      light: styles(host), skipped: styles(document.querySelector("section")), inside: styles(host.shadowRoot)
    };
  });
  const before = await read();
  expect(before.host).toBe("block");
  expect(before.light[0]).toBe("grid");
  await page.addStyleTag({ content: css });
  const reset = ["none", "0px", "2", "auto"];
  expect(await read()).toEqual({ ...before, assigned: "none", light: reset });
  await host.evaluate((node, css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    node.shadowRoot.adoptedStyleSheets = [sheet];
  }, css);
  expect(await read()).toEqual({ ...before, assigned: "none", light: reset, inside: reset });
});

test("document resets named and default slots and descendants while preserving the host and internals", async ({ page }) => {
  await render(page, `<x-card><p slot="caption">Name</p><p>Body</p>
    <section><p>Nested</p></section></x-card><p>Outside</p>`, false);
  await page.evaluate(() => {
    customElements.define("x-card", class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML = `
          <style>
            :host { display: block; padding: 13px; box-sizing: content-box }
            ::slotted(p) { margin: 17px }
            p { margin: 19px }
          </style>
          <slot name="caption"></slot><slot></slot><p>Internal</p>`;
      }
    });
  });
  const read = () => page.evaluate(() => {
    const host = document.querySelector("x-card");
    return [
      getComputedStyle(host).paddingTop, getComputedStyle(host).boxSizing,
      ...[...host.querySelectorAll("p")].map(p => getComputedStyle(p).marginTop),
      getComputedStyle(host.shadowRoot.querySelector("p")).marginTop
    ];
  });
  const before = await read();
  expect(before).toEqual(["13px", "content-box", "17px", "17px", "16px", "19px"]);
  await page.addStyleTag({ content: css });
  expect(await read()).toEqual(["13px", "content-box", "0px", "0px", "0px", "19px"]);
  const host = page.locator("x-card");
  const caption = host.locator('[slot="caption"]');
  await caption.evaluate(el => el.setAttribute("data-reset-skip", ""));
  expect(await read()).toEqual(["13px", "content-box", "17px", "0px", "0px", "19px"]);
  await caption.evaluate(el => el.removeAttribute("data-reset-skip"));
  await host.evaluate(el => el.setAttribute("data-reset-skip", ""));
  expect(await read()).toEqual(before);
  await host.evaluate(el => el.removeAttribute("data-reset-skip"));
  await expect(caption).toHaveCSS("margin", "0px");
  await expect(page.locator("body > p")).toHaveCSS("margin", "0px");
  await page.addStyleTag({ content: "@layer control { :where(*) { margin:0; padding:0; box-sizing:border-box } }" });
  expect(await read()).toEqual(["0px", "border-box", "0px", "0px", "0px", "19px"]);
});

test("light DOM keeps the document reset before upgrade, on slot changes and after reparenting", async ({ page }) => {
  await render(page, `<main><p>Moving</p></main><x-late><section><p>Late</p></section></x-late>
    <x-light><figure>Light</figure></x-light>`);
  const result = await page.evaluate(() => {
    const host = document.querySelector("x-late");
    const nested = host.querySelector("p");
    const p = document.querySelector("main p");
    const margin = el => getComputedStyle(el).marginTop;
    const values = [margin(nested), margin(p)];
    customElements.define("x-light", class extends HTMLElement {});
    customElements.define("x-late", class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({mode: "open"}).innerHTML = `
          <style>::slotted(p) {margin: 21px}</style>
          <slot></slot><slot name="other"></slot>`;
      }
    });
    values.push(margin(nested), margin(document.querySelector("x-light figure")));
    host.append(p);
    values.push(margin(p));
    p.slot = "other";
    values.push(margin(p), p.assignedSlot.name);
    p.removeAttribute("slot");
    document.querySelector("main").append(p);
    values.push(margin(p));
    return values;
  });
  expect(result).toEqual([...Array(6).fill("0px"), "other", "0px"]);
});

test("only is and data-reset-skip protect native hosts and their descendants", async ({ page }) => {
  await render(page, `<div id="bare"><p>Body</p></div><div data-reset-skip><p>Body</p></div>
    <section is="custom-section"><p>Body</p></section><div slot="named"><p>Body</p></div>`);
  const values = await page.evaluate(() => [...document.querySelectorAll("body > div, section")].map(el => {
    el.attachShadow({ mode: "open" }).innerHTML =
      "<style>:host {padding: 11px} ::slotted(p) {margin: 17px}</style><slot></slot>";
    return [getComputedStyle(el).paddingTop, getComputedStyle(el).boxSizing, getComputedStyle(el.querySelector("p")).marginTop];
  }));
  expect(values).toEqual([
    ["11px", "border-box", "0px"], ["11px", "content-box", "17px"],
    ["11px", "content-box", "17px"], ["11px", "border-box", "0px"],
  ]);
});

for (const mode of ["open", "closed"]) {
  test(`component opt-in with a shared sheet in ${mode} roots`, async ({ page }) => {
    await render(page, `<p>Document</p><x-one></x-one><x-two></x-two><x-three></x-three>`, false);
    await page.addStyleTag({ content: "body { font-size: 16px; line-height: 2 }" });
    const values = await page.evaluate(({ css, mode }) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      const roots = ["x-one", "x-two", "x-three"].map((name, i) => {
        const root = document.querySelector(name).attachShadow({ mode });
        root.innerHTML = `<style>:host { --brand: rgb(10, 20, 30) }
          h2 { color:var(--brand); padding:7px }</style>
          <h2>Title</h2><slot><p>Fallback</p></slot><x-child><p>Child</p></x-child>`;
        if (i < 2) root.adoptedStyleSheets = [sheet];
        return root;
      });
      const read = root => {
        const title = getComputedStyle(root.querySelector("h2"));
        return [title.marginTop, title.paddingTop, title.color,
          getComputedStyle(root.querySelector("slot p")).marginTop,
          getComputedStyle(root.querySelector("x-child p")).marginTop,
          getComputedStyle(root.host).lineHeight];
      };
      return { values: roots.map(read), outside: getComputedStyle(document.querySelector("p")).marginTop,
        shared: roots[0].adoptedStyleSheets[0] === roots[1].adoptedStyleSheets[0] };
    }, { css, mode });
    expect(values.shared).toBe(true);
    expect(values.outside).toBe("16px");
    expect(values.values[0]).toEqual(["0px", "7px", "rgb(10, 20, 30)", "0px", "0px", "16px"]);
    expect(values.values[1]).toEqual(values.values[0]);
    expect(values.values[2][0]).not.toBe("0px");
    expect(values.values[2][3]).toBe("16px");
    expect(values.values[2][5]).toBe("32px");
  });
}

test("host line height replaces inheritance and yields to component and outer styles", async ({ page }) => {
  await render(page, `<section style="font: 16px/2 sans-serif">
    <x-chip><span>Assigned</span><span slot="note" style="line-height: 1.5">Note</span></x-chip>
  </section>`);
  const values = await page.locator("x-chip").evaluate((host, css) => {
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>.fixed { line-height: 1.25 }</style>
      <span style="font-size: 20px">Label</span><slot></slot><slot name="note"></slot>
      <div class="fixed">Fixed</div>`;
    const nodes = [host, root.querySelector("span"), ...host.children, root.querySelector(".fixed")];
    const read = () => nodes.map(n => getComputedStyle(n).lineHeight);
    const inherited = read();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];
    const adopted = read();
    root.querySelector("style").sheet.insertRule(":host { line-height: 1.5 }");
    const component = read();
    const outer = document.createElement("style");
    outer.textContent = ":where(x-chip) { line-height: 1.75 }";
    document.head.append(outer);
    return { inherited, adopted, component, direct: read() };
  }, css);
  expect(values).toEqual({
    inherited: ["32px", "40px", "32px", "24px", "20px"],
    adopted: ["16px", "20px", "16px", "24px", "20px"],
    component: ["24px", "30px", "24px", "24px", "20px"],
    direct: ["28px", "35px", "28px", "24px", "20px"]
  });
});

test("document and nested shadow roots opt in independently", async ({ page }) => {
  await render(page, `<p>Outside</p><x-outer><p>Supplied</p></x-outer>`);
  const result = await page.evaluate(css => {
    const outer = document.querySelector("x-outer").attachShadow({mode: "open"});
    outer.innerHTML = `<style>${css}</style><p>Outer</p><slot></slot><x-inner><p>Projected</p></x-inner>`;
    const inner = outer.querySelector("x-inner").attachShadow({mode: "open"});
    inner.innerHTML = `<style>::slotted(p) { margin: 12px }</style><slot></slot><p>Inner</p>`;
    const read = () => [document.querySelector("p"), document.querySelector("x-outer p"),
      outer.querySelector("p"), outer.querySelector("x-inner p"), inner.querySelector("p")]
      .map(el => getComputedStyle(el).marginTop);
    const before = read();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    inner.adoptedStyleSheets = [sheet];
    return [before, read()];
  }, css);
  expect(result).toEqual([
    ["0px", "0px", "0px", "0px", "16px"],
    ["0px", "0px", "0px", "0px", "0px"],
  ]);
});

test("without a document reset a shadow rule can normalize only direct slot assignments", async ({ page }) => {
  await render(page, `<x-post>
    <p slot="body">Intro</p><section slot="body"><p>Nested</p></section>
    <p>Footer</p></x-post>`, false);
  const result = await page.evaluate(css => {
    const host = document.querySelector("x-post");
    host.attachShadow({ mode: "open" }).innerHTML = `
      <style>
        ${css}
        @layer cssplus.reset {
          slot[name="body"]::slotted(:where(p, h2, blockquote)) { margin: 0 }
        }
      </style>
      <slot name="body"></slot><slot></slot>`;
    const read = () => [...host.querySelectorAll("p")].map(p => getComputedStyle(p).marginTop);
    const before = read();
    const app = document.createElement("style");
    app.textContent = 'x-post > p[slot="body"] { margin: 9px }';
    document.head.append(app);
    return [before, read()];
  }, css);
  expect(result).toEqual([["0px", "16px", "16px"], ["9px", "16px", "16px"]]);
});

test("media, tables and wrapping apply to supplied content before shadow adoption", async ({ page }) => {
  const content = `<img alt=""><iframe title="Example"></iframe><audio controls></audio><embed><object></object>
    <table><tr><td>Cell</td></tr></table><p>Text</p>`;
  await render(page, `<x-card>${content}</x-card>`, false);
  const values = await page.evaluate(({ content, css }) => {
    const host = document.querySelector("x-card");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = content + "<slot></slot>";
    const read = tree => {
      const style = tag => getComputedStyle(tree.querySelector(tag));
      const limits = ["img", "iframe", "audio", "embed", "object"].map(tag => style(tag).maxInlineSize);
      return [style("img").display, limits, style("table").borderSpacing, style("p").overflowWrap];
    };
    const native = read(host);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [sheet];
    const before = read(root);
    root.adoptedStyleSheets = [sheet];
    return { native, before, projected: read(host), internal: read(root) };
  }, { content, css });
  expect(values.projected).toEqual(values.internal);
  expect(values.before).toEqual(values.native);
  expect(values.internal).toEqual(["block", Array(5).fill("100%"), "0px", "anywhere"]);
});

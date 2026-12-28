import { test as base, expect } from "@playwright/test";
import css from "@plus/css/text";

export { expect, css };
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

export async function render(page, markup, reset = true) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><body>${markup}`);
  if (reset) await page.addStyleTag({ content: css });
}

export async function verticalPixels(page, x, height) {
  const strip = await page.screenshot({ clip: { x, y: 0, width: 1, height }, scale: "css" });
  return page.evaluate(async data => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(image, 0, 0);
    return Array.from({ length: image.height }, (_, y) => [...ctx.getImageData(0, y, 1, 1).data]);
  }, strip.toString("base64"));
}

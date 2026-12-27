import { test as base, expect } from "@playwright/test";
import css from "@effective/cssplus/text";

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

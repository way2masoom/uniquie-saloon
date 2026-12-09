// Uses an already-running server. This script never starts a development server.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.BASE_URL || "http://127.0.0.1:5173";
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({ executablePath });
const out = "test-results/collections-review";
await fs.mkdir(out, { recursive: true });
async function checkLayout(page, label) {
  const report = await page.evaluate(() => {
    const overlaps = [];
    for (const selector of [
      ".style-grid>.style-card",
      ".collection-switcher>button",
      ".welcome-choices>button",
      ".related-looks>button",
    ]) {
      const elements = [...document.querySelectorAll(selector)].filter(
        (el) => el.getBoundingClientRect().width > 0,
      );
      for (let i = 0; i < elements.length; i++)
        for (let j = i + 1; j < elements.length; j++) {
          const a = elements[i].getBoundingClientRect(),
            b = elements[j].getBoundingClientRect();
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            overlaps.push(`${selector}: ${i}/${j}`);
        }
    }
    for (const [first, second] of [
      [".brand", ".header-actions"],
      [".search-field", ".saved-filter"],
      [".collection-heading h2", ".mobile-sort-button"],
    ]) {
      const x = document.querySelector(first),
        y = document.querySelector(second);
      if (!x || !y) continue;
      const a = x.getBoundingClientRect(),
        b = y.getBoundingClientRect();
      if (
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      )
        overlaps.push(`${first}/${second}`);
    }
    const dialog = document.querySelector("[role=dialog]");
    return {
      overlaps,
      overflow: document.documentElement.scrollWidth > innerWidth,
      dialogOverflow: dialog
        ? dialog.scrollWidth > dialog.clientWidth + 1
        : false,
    };
  });
  assert.deepEqual(report.overlaps, [], label + " overlaps");
  assert.equal(report.overflow, false, label + " page horizontal overflow");
  assert.equal(
    report.dialogOverflow,
    false,
    label + " dialog horizontal overflow",
  );
}
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      }),
      page = await context.newPage();
    await page.goto(base);
    for (const section of ["men", "beards", "women", "colours"]) {
      if (section === "women")
        await page
          .getByRole("button", { name: "Switch to Girls", exact: true })
          .click();
      if (section === "beards" || section === "colours")
        await page
          .locator(".collection-switcher button")
          .filter({
            hasText: section === "beards" ? "Beard styles" : "Hair Colour",
          })
          .click();
      await expect(page.locator(".style-card").first()).toBeVisible();
      await checkLayout(page, section + " " + width);
      await page.evaluate(() => {
        document.documentElement.style.scrollBehavior = "auto";
        scrollTo(0, 0);
      });
      await expect(page.locator(".hero-image")).toHaveCSS("opacity", "1");
      await page.screenshot({ path: `${out}/${section}-${width}.png` });
      await page.locator(".mobile-sort-button").click();
      await checkLayout(page, section + " filter " + width);
      await page
        .getByRole("button", { name: "Close filters", exact: true })
        .click();
    }
    await context.close();
    console.log("Verified all collections at", width);
  }
} finally {
  await browser.close();
}

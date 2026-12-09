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
      hasTouch: width < 600,
      isMobile: width < 600,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    await expect(page.locator(".welcome-dialog")).toBeVisible();
    await expect(page.locator(".welcome-dialog")).toHaveCSS("opacity", "1");
    await expect(page.locator(".modal-backdrop")).toHaveCSS("opacity", "1");
    await checkLayout(page, `welcome ${width}`);
    if (width === 320 || width === 390 || width === 1440)
      await page.screenshot({ path: `${out}/welcome-${width}.png` });
    await page.locator(".welcome-women").click();
    await expect(page.locator(".welcome-dialog")).toHaveCount(0);
    await expect(page.locator(".style-card")).toHaveCount(24);
    await expect(
      page.locator(".collection-switcher button.active"),
    ).toContainText("Women");
    await checkLayout(page, `women ${width}`);
    for (const name of ["Bob", "Pixie", "Layers", "Braids", "All"]) {
      const button = page
        .locator(".categories")
        .getByRole("button", { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await checkLayout(page, `women ${name} ${width}`);
    }
    await page
      .getByRole("button", { name: /View .*WH-001/, exact: false })
      .click();
    await expect(
      page.getByRole("button", { name: "Show my stylist", exact: true }),
    ).toBeVisible();
    await checkLayout(page, `women preview ${width}`);
    await page
      .getByRole("button", { name: "Save this look", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Close hairstyle preview", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    if (width === 390) {
      await page.evaluate(() => {
        document.documentElement.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);
      });
      await page.screenshot({
        path: `${out}/women-${width}.png`,
        fullPage: true,
      });
    }
    await page
      .locator(".collection-switcher button")
      .filter({ hasText: "Beards" })
      .click();
    await expect(page.locator(".style-card")).toHaveCount(17);
    await checkLayout(page, `beards ${width}`);
    await page.locator(".mobile-sort-button").click();
    await expect(
      page.getByRole("group", { name: "Beard shape", exact: true }),
    ).toBeVisible();
    await checkLayout(page, `beard filter ${width}`);
    await page
      .getByRole("button", { name: "Close filters", exact: true })
      .click();
    await page.locator(".style-card .bookmark-button").first().click();
    await page
      .getByRole("button", { name: "View 2 saved styles", exact: true })
      .click();
    await expect(page.locator(".style-card")).toHaveCount(2);
    await checkLayout(page, `saved all ${width}`);
    await page
      .locator(".collection-switcher button")
      .filter({ hasText: "Women" })
      .click();
    await expect(page.locator(".style-card")).toHaveCount(1);
    await page
      .locator(".collection-switcher button")
      .filter({ hasText: "Beards" })
      .click();
    await expect(page.locator(".style-card")).toHaveCount(1);
    await page
      .getByRole("button", { name: "Back to all styles", exact: true })
      .click();
    await page
      .locator(".collection-switcher button")
      .filter({ hasText: /^Men’s hair/ })
      .click();
    for (const name of ["Taper", "Fade", "Curly", "Short", "Taper", "All"]) {
      const button = page
        .locator(".categories")
        .getByRole("button", { name, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await checkLayout(page, `rapid men ${name} ${width}`);
    }
    await page
      .getByRole("button", { name: "All style collections", exact: true })
      .click();
    await expect(page.locator("#collection-title")).toContainText("302");
    await page
      .getByRole("button", { name: "Show 24 more styles", exact: true })
      .click();
    await expect(page.locator(".style-card")).toHaveCount(48);
    await checkLayout(page, `load more ${width}`);
    await page.reload();
    await expect(page.locator(".welcome-dialog")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "View 2 saved styles", exact: true }),
    ).toBeVisible();
    assert.deepEqual(errors, [], `runtime errors at ${width}`);
    console.log(
      `PASS ${width}px: chooser, all collections, rapid filtering, saved looks, previews, load-more, and no overlap`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}

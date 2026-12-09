import { test, expect } from "@playwright/test";
import women from "../src/data/womens-hairstyles.json" with { type: "json" };
import beards from "../src/data/beards.json" with { type: "json" };

test("Boys opens immediately and direct gender switch keeps saved looks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".welcome-dialog")).toHaveCount(0);
  await expect(page.locator(".style-card")).toHaveCount(24);
  await page
    .getByRole("button", { name: "Save Low Fade", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Switch to Girls", exact: true })
    .click();
  await expect(page.locator(".collection-switcher button")).toHaveCount(2);
  await expect(
    page.locator('.style-card:not([data-collection="women"])'),
  ).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Switch to Boys", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Switch to Boys", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Unsave Low Fade", exact: true }),
  ).toBeVisible();
});

test("women and beard filters use their own short categories and galleries", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator(".collection-switcher button")
    .filter({ hasText: "Beard styles" })
    .click();
  await expect(page.locator(".style-card")).toHaveCount(
    Math.min(24, beards.length),
  );
  await page.getByRole("searchbox").fill("L-Shape Beard");
  await page.locator(".photo-open").first().click();
  await expect(page.locator(".angle-picker")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Close hairstyle preview", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Switch to Girls", exact: true })
    .click();
  await expect(page.locator("#collection-title")).toContainText(
    String(women.length),
  );
  await page
    .locator(".categories")
    .getByRole("button", { name: "Bob", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Blunt Bob");
  await page.locator(".photo-open").first().click();
  await expect(page.locator(".angle-picker")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Show my stylist", exact: true }),
  ).toBeVisible();
});

test("hair colours support search, tone filtering, preview and saved styles", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Switch to Girls", exact: true })
    .click();
  await page
    .locator(".collection-switcher button")
    .filter({ hasText: "Hair Colour" })
    .click();
  await expect(page.locator(".style-card")).toHaveCount(24);
  await page
    .getByRole("searchbox", { name: "Search hair colours" })
    .fill("Burgundy");
  await expect(page.locator(".style-card")).toHaveCount(1);
  await page.locator(".photo-open").click();
  await expect(
    page.getByRole("button", { name: "Show my stylist", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close hairstyle preview", exact: true })
    .click();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await page.locator(".mobile-sort-button").click();
  await expect(
    page.getByRole("group", { name: "Colour tone", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Hair length", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("group", { name: "Colour tone", exact: true })
    .getByRole("button", { name: "Cool", exact: true })
    .click();
  await page.getByRole("button", { name: /^Show \d+ styles$/ }).click();
  await expect(page.locator(".style-card h3").first()).toHaveText("Burgundy");
  await page.locator(".bookmark-button").first().click();
  await page.reload();
  await page
    .getByRole("button", { name: "View 1 saved styles", exact: true })
    .click();
  await expect(page.locator(".style-card")).toHaveCount(1);
});

test("mobile layouts have no overlapping cards or header controls", async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (
      await page
        .getByRole("button", { name: "Switch to Boys", exact: true })
        .count()
    )
      await page
        .getByRole("button", { name: "Switch to Boys", exact: true })
        .click();
    for (const collection of ["men", "beards", "women", "colours"]) {
      if (collection === "women")
        await page
          .getByRole("button", { name: "Switch to Girls", exact: true })
          .click();
      if (collection === "beards" || collection === "colours")
        await page
          .locator(".collection-switcher button")
          .filter({
            hasText: collection === "beards" ? "Beard styles" : "Hair Colour",
          })
          .click();
      await expect(page.locator(".style-card").first()).toBeVisible();
      const report = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll(".style-card")].map((e) =>
          e.getBoundingClientRect(),
        );
        const overlap = boxes.some((a, i) =>
          boxes.some(
            (b, j) =>
              j > i &&
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
          ),
        );
        const a = document.querySelector(".brand")!.getBoundingClientRect(),
          b = document
            .querySelector(".header-actions")!
            .getBoundingClientRect();
        return {
          overlap,
          header: a.right > b.left + 1,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(report, `${width} ${collection}`).toEqual({
        overlap: false,
        header: false,
        overflow: false,
      });
    }
  }
});

import { test, expect } from "@playwright/test";
import women from "../src/data/womens-hairstyles.json" with { type: "json" };
import beards from "../src/data/beards.json" with { type: "json" };

test("first visit offers collections without asking for gender and remembers the choice", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".welcome-dialog")).toBeVisible();
  await expect(page.locator(".welcome-choice")).toHaveCount(3);
  await page.locator(".welcome-women").click();
  await expect(page.locator(".welcome-dialog")).toHaveCount(0);
  await expect(page.locator("#collection-title")).toContainText("women");
  await expect(page.locator(".style-card")).toHaveCount(24);
  await page.reload();
  await expect(page.locator(".welcome-dialog")).toHaveCount(0);
  await expect(
    page.locator(".collection-switcher button.active"),
  ).toContainText("Women");
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(page.locator(".welcome-dialog")).toBeVisible();
});

test("collection search, filters and previews adapt to women and beards", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".welcome-beards").click();
  await expect(page.locator(".style-card")).toHaveCount(beards.length);
  await page
    .getByRole("searchbox", { name: "Search beard styles" })
    .fill("goatee");
  await expect(page.locator(".style-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "View Classic Goatee, BS-017", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Show my barber", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".angle-picker")).toHaveCount(0);
  await expect(page.locator(".related-looks button")).toHaveCount(6);
  await page
    .getByRole("button", { name: "Close hairstyle preview", exact: true })
    .click();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await page.locator(".mobile-sort-button").click();
  await expect(
    page.getByRole("group", { name: "Beard shape", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close filters", exact: true })
    .click();
  await page
    .locator(".collection-switcher button")
    .filter({ hasText: /^Women’s hair/ })
    .click();
  await expect(page.locator("#collection-title")).toContainText(
    String(women.length),
  );
  await page.locator(".style-card .photo-open").first().click();
  await expect(
    page.getByRole("button", { name: "Show my stylist", exact: true }),
  ).toBeVisible();
});

test("style cards never overlap immediately after category changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".welcome-men").click();
  for (const name of ["Taper", "Fade", "Long", "Curly", "Taper", "All"]) {
    const category = page
      .locator(".categories")
      .getByRole("button", { name, exact: true });
    await category.click();
    await expect(category).toHaveAttribute("aria-pressed", "true");
    const overlapping = await page
      .locator(".style-card")
      .evaluateAll((cards) => {
        const boxes = cards.map((card) => card.getBoundingClientRect());
        return boxes.some((a, i) =>
          boxes.some(
            (b, j) =>
              j > i &&
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
          ),
        );
      });
    expect(overlapping).toBe(false);
  }
});

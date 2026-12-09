import { test, expect } from "@playwright/test";
import catalogue from "../src/data/hairstyles.json" with { type: "json" };
const total = catalogue.length;
// Existing catalogue checks target the men's collection; onboarding has separate checks.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("uniquie-collection", "men");
    localStorage.setItem("uniquie-audience", "boys");
  });
});

test("search and categories work together and reset an empty result", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".style-card")).toHaveCount(24);
  await page.getByRole("button", { name: "Fade", exact: true }).click();
  await expect(page.locator(".style-card")).toHaveCount(
    Math.min(
      24,
      catalogue.filter((style) => style.tags.includes("Fade")).length,
    ),
  );
  await page
    .getByRole("searchbox", { name: "Search hairstyles" })
    .fill("US-004");
  await expect(page.locator(".style-card")).toHaveCount(1);
  await expect(page.locator(".style-card h3")).toHaveText("Curly Fade");
  await page
    .getByRole("searchbox", { name: "Search hairstyles" })
    .fill("does not exist");
  await expect(page.locator(".style-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Explore all styles" }).click();
  await expect(page.locator(".style-card")).toHaveCount(24);
});

test("saved looks persist after reload", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Save Low Fade", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Unsave Low Fade", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "View 1 saved styles" }).click();
  await expect(page.locator(".style-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Unsave Low Fade", exact: true })
    .click();
  await expect(page.locator(".style-card")).toHaveCount(0);
});

test("preview, barber mode, keyboard dismissal, and direct style links", async ({
  page,
}) => {
  await page.goto("/");
  const opener = page.getByRole("button", { name: "View Low Fade, US-001" });
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/style=US-001/);
  await page.getByRole("button", { name: "Show my barber" }).click();
  await expect(
    page.getByText("Just show this screen to your barber."),
  ).toBeVisible();
  await expect(page.locator(".large-style-id")).toHaveText("US — 001");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(opener).toBeFocused();
  await page.goto("/?style=US-005");
  await expect(
    page.getByRole("heading", { name: "MODERN MULLET." }),
  ).toBeVisible();
});

test("QR code uses entered website URL and downloads", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Scan & explore", exact: true })
    .click();
  await expect(page.locator("#studio-qr")).toBeVisible();
  await page
    .getByRole("textbox", { name: "Website address for QR code" })
    .fill("https://uniquie.example");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download QR code" }).click();
  expect((await download).suggestedFilename()).toBe("uniquie-saloon-qr.svg");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const width of [320, 390, 768, 1440])
  test(`layout and photos load at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const card of await page.locator(".style-card").all())
      await card.scrollIntoViewIfNeeded();
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page
          .locator(".style-photo img")
          .evaluateAll((imgs) =>
            imgs.every(
              (img) =>
                (img as HTMLImageElement).complete &&
                (img as HTMLImageElement).naturalWidth > 0,
            ),
          ),
      )
      .toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: `test-results/uniquie-${width}.png`,
        fullPage: true,
      });
  });

test("200+ styles are searchable beyond the initial page and load progressively", async ({
  page,
}) => {
  expect(total).toBeGreaterThanOrEqual(201);
  await page.goto("/");
  await expect(page.locator(".style-card")).toHaveCount(24);
  await page.getByRole("button", { name: /Show \d+ more styles/ }).click();
  await expect(page.locator(".style-card")).toHaveCount(48);
  const last = catalogue[catalogue.length - 1];
  await page
    .getByRole("searchbox", { name: "Search hairstyles" })
    .fill(last.id);
  await expect(page.locator(".style-card")).toHaveCount(1);
  await expect(page.locator(".style-card h3")).toHaveText(last.name);
  await page
    .getByRole("button", { name: `View ${last.name}, ${last.id}`, exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("matched photo angles switch by thumbnail, arrow, keyboard and touch", async ({
  page,
}) => {
  const style = catalogue.find(
    (s) => s.source.kind === "photo" && s.images.length >= 3,
  )!;
  await page.goto("/?style=" + style.id);
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    style.images[0].src,
  );
  const group = page.getByRole("group", { name: "Haircut photo angles" });
  await group.getByRole("button").nth(1).click();
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    style.images[1].src,
  );
  await expect(group.getByRole("button").nth(1)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Next angle", exact: true }).click();
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    style.images[2].src,
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    style.images[0].src,
  );
  await page.locator(".dialog-photo").evaluate((el) => {
    const touch = (x: number, y: number) =>
      new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
    el.dispatchEvent(
      new TouchEvent("touchstart", {
        bubbles: true,
        touches: [touch(250, 200)],
      }),
    );
    el.dispatchEvent(
      new TouchEvent("touchend", {
        bubbles: true,
        changedTouches: [touch(100, 205)],
      }),
    );
  });
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    style.images[1].src,
  );
  await page.getByRole("button", { name: "Show my barber" }).click();
  await expect(group).toBeVisible();
  await page.screenshot({
    path: "test-results/multiple-angles-mobile.png",
    fullPage: false,
  });
});

test("simplified browsing keeps available back views without extra filters", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Multiple angles", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Real photos only", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Toggle navigation" }),
  ).toHaveCount(0);
  const ai = catalogue.find(
    (s) => s.source.kind === "ai" && s.images.some((i) => i.angle === "Back"),
  )!;
  await page.goto("/?style=" + ai.id);
  await expect(page.locator(".ai-reference-note")).toHaveCount(0);
  const group = page.getByRole("group", { name: "Haircut photo angles" });
  await group.getByRole("button", { name: /Back/ }).click();
  await expect(page.locator(".dialog-photo>.angle-photo")).toHaveClass(
    /panel-right/,
  );
  await expect(page.locator(".dialog-photo-label")).toHaveText("Back");
  await page.screenshot({
    path: "test-results/back-view-mobile.png",
    fullPage: false,
  });
});

test("single photo references do not invent missing angles", async ({
  page,
}) => {
  await page.goto("/?style=US-001");
  await expect(page.locator(".angle-picker")).toHaveCount(0);
  await expect(
    page.locator(".barber-notes,.style-specs,.reference-note"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Next angle", exact: true }),
  ).toHaveCount(0);
});

test("popular Nepal picks open their previews", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Popular in Nepal" }),
  ).toBeVisible();
  await expect(page.locator(".popular-look")).toHaveCount(6);
  await page
    .getByRole("button", { name: "Explore popular Low Fade", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator("#dialog-title")).toHaveText("LOW FADE.");
});

test("search handles typos, word order, compact names, and style IDs", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search hairstyles" });
  for (const term of ["low feed", "fade low", "lowfade", "low fdae", "us001"]) {
    await search.fill(term);
    await expect(page.locator(".style-card h3").first()).toHaveText("Low Fade");
  }
  await search.fill("middle tab");
  await expect(page.locator(".style-card h3").first()).toHaveText("Mid Taper");
  await search.fill("curly hair");
  await expect(
    page.getByRole("button", { name: "View Curly Fade, US-004", exact: true }),
  ).toBeVisible();
  await search.fill("फेड");
  await expect(page.locator(".style-card").first()).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
});

test("related hairstyles open in the same preview and reset the selected angle", async ({
  page,
}) => {
  const style = catalogue.find((s) => s.images.length >= 3)!;
  await page.goto("/?style=" + style.id);
  await page.getByRole("button", { name: "Next angle", exact: true }).click();
  await expect(page.locator(".related-looks button")).toHaveCount(6);
  const next = page.locator(".related-looks button").first();
  const name = (await next.getAttribute("aria-label"))!.replace(
    "View related ",
    "",
  );
  await next.click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.locator("#dialog-title")).toHaveText(
    name.toUpperCase() + ".",
  );
  await expect(page.locator(".dialog-photo img")).toHaveAttribute(
    "src",
    catalogue.find((s) => s.name === name)!.images[0].src,
  );
});

test.describe("Mobile touch controls", () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const width of [320, 390, 430])
    test(`sorting, category chips, search and saved looks work by touch at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      for (const name of [
        "Fade",
        "Taper",
        "Short",
        "Long",
        "Curly",
        "Braids",
        "All",
      ]) {
        const chip = page.getByRole("button", { name, exact: true });
        await chip.tap();
        await expect(chip).toHaveAttribute("aria-pressed", "true");
        const count =
          name === "All"
            ? catalogue.length
            : catalogue.filter((style) => style.tags.includes(name)).length;
        await expect(page.locator(".style-card")).toHaveCount(
          Math.min(count, 24),
        );
      }
      const search = page.getByRole("searchbox", { name: "Search hairstyles" });
      await search.fill("low feed");
      await expect(page.locator(".style-card h3").first()).toHaveText(
        "Low Fade",
      );
      await page
        .getByRole("button", { name: "Save Low Fade", exact: true })
        .tap();
      await page
        .getByRole("button", { name: "View 1 saved styles", exact: true })
        .tap();
      await expect(page.locator(".style-card")).toHaveCount(1);
      await page.locator(".saved-filter").tap();
      await page.locator(".mobile-sort-button").tap();
      await expect(page.getByRole("dialog", { name: "Filter" })).toBeVisible();
      await expect
        .poll(async () => {
          const bounds = await page.getByRole("dialog").boundingBox();
          return Math.round(bounds!.y + bounds!.height);
        })
        .toBe(844);
      await page.getByRole("button", { name: /Name: A – Z/ }).tap();
      await page.getByRole("button", { name: "Close filters" }).tap();
      await expect(page.locator(".mobile-sort-button")).not.toHaveClass(
        /sort-selected/,
      );
      await page.locator(".mobile-sort-button").tap();
      await page.getByRole("button", { name: /Name: A – Z/ }).tap();
      if (width === 390)
        await page.screenshot({ path: "test-results/mobile-sorting.png" });
      await page.getByRole("button", { name: /^Show \d+ styles$/ }).tap();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator(".mobile-sort-button")).toHaveClass(
        /sort-selected/,
      );
      const first = [...catalogue].sort((a, b) =>
        a.name.localeCompare(b.name),
      )[0];
      await expect(page.locator(".style-card h3").first()).toHaveText(
        first.name,
      );
      await expect(
        page.getByRole("button", {
          name: "Show 24 more styles",
          exact: true,
        }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Show 24 more styles", exact: true })
        .tap();
      await expect(page.locator(".style-card")).toHaveCount(48);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    });
  test("important phone buttons have 44px touch targets", async ({ page }) => {
    await page.goto("/");
    for (const selector of [
      ".saved-header",
      ".saved-filter",
      ".categories button",
      ".bookmark-button",
      ".mobile-sort-button",
      ".show-more-button",
    ]) {
      for (const button of await page.locator(selector).all()) {
        const box = await button.boundingBox();
        expect(
          Math.round(box!.width * 100) / 100,
          selector,
        ).toBeGreaterThanOrEqual(44);
        expect(
          Math.round(box!.height * 100) / 100,
          selector,
        ).toBeGreaterThanOrEqual(44);
      }
    }
    await page.goto("/?style=US-007");
    for (const selector of [
      ".icon-button",
      ".angle-controls button",
      ".angle-tabs>button",
      ".primary-button",
      ".dialog-actions button",
    ]) {
      for (const button of await page.locator(selector).all()) {
        const box = await button.boundingBox();
        expect(
          Math.round(box!.width * 100) / 100,
          selector,
        ).toBeGreaterThanOrEqual(44);
        expect(
          Math.round(box!.height * 100) / 100,
          selector,
        ).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

test.describe("Useful mobile filters", () => {
  test.use({ isMobile: true, hasTouch: true });
  test("length and texture combine, apply, and can be removed", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Filter", exact: true }).tap();
    const dialog = page.getByRole("dialog", { name: "Filter" });
    await expect(
      dialog.getByRole("group", { name: "Sort order" }).getByRole("button"),
    ).toHaveCount(6);
    await dialog
      .getByRole("group", { name: "Hair length", exact: true })
      .getByRole("button", { name: "Short", exact: true })
      .tap();
    await dialog
      .getByRole("group", { name: "Your hair texture", exact: true })
      .getByRole("button", { name: "Straight", exact: true })
      .tap();
    await expect(
      dialog.getByRole("group", { name: "Daily maintenance", exact: true }),
    ).toHaveCount(0);
    const expected = catalogue.filter(
      (s) => /short/i.test(s.length) && /straight/i.test(s.texture),
    );
    await expect(dialog.locator(".filter-match-count")).toHaveText(
      `${expected.length} styles match your choices`,
    );
    await dialog
      .getByRole("button", {
        name: `Show ${expected.length} styles`,
        exact: true,
      })
      .tap();
    await expect(page.locator(".style-card")).toHaveCount(
      Math.min(24, expected.length),
    );
    await expect(page.locator(".active-filters button")).toHaveCount(3);
    await page
      .getByRole("button", { name: "Remove your hair texture filter" })
      .tap();
    await expect(page.locator(".active-filters button")).toHaveCount(2);
    await page
      .getByRole("button", { name: "Clear filters", exact: true })
      .tap();
    await expect(page.locator(".style-card")).toHaveCount(24);
  });
  test("cancel preserves applied filters and reset clears the draft", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator(".mobile-sort-button").tap();
    await page
      .getByRole("group", { name: "Hair length", exact: true })
      .getByRole("button", { name: "Long", exact: true })
      .tap();
    await page.getByRole("button", { name: "Close filters" }).tap();
    await expect(page.locator(".active-filters")).toHaveCount(0);
    await page.locator(".mobile-sort-button").tap();
    await expect(
      page.getByRole("button", { name: "Any length", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("group", { name: "Hair length", exact: true })
      .getByRole("button", { name: "Long", exact: true })
      .tap();
    await page.getByRole("button", { name: "Reset", exact: true }).tap();
    await expect(
      page.getByRole("button", { name: "Any length", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: `Show ${total} styles`, exact: true }),
    ).toBeEnabled();
    await page.screenshot({ path: "test-results/mobile-filter-options.png" });
  });
  test("easy-care and length sorting produce the chosen order", async ({
    page,
  }) => {
    await page.goto("/");
    for (const option of [
      "Easiest to maintain",
      "Shortest first",
      "Longest first",
      "Nepal favourites",
    ]) {
      await page.locator(".mobile-sort-button").tap();
      await page.getByRole("button", { name: new RegExp(option) }).tap();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: `Show ${total} styles`, exact: true })
        .tap();
      await expect
        .poll(async () => {
          const first = await page
            .locator(".style-card .photo-open")
            .first()
            .getAttribute("aria-label");
          const style = catalogue.find((s) => first?.endsWith(s.id))!;
          return option === "Easiest to maintain"
            ? /low/i.test(style.maintenance)
            : option === "Shortest first"
              ? /short/i.test(style.length)
              : option === "Longest first"
                ? /long/i.test(style.length)
                : /low.*fade|low.*taper/i.test(style.name);
        })
        .toBe(true);
    }
  });
});

test("animated search suggestions pause for typing and respect reduced motion", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search hairstyles" });
  await expect(search).toHaveAttribute("placeholder", "Try “Low fade”");
  await page.clock.runFor(2500);
  await expect(search).not.toHaveAttribute("placeholder", "Try “Low fade”");
  await search.focus();
  await expect(search).toHaveAttribute("placeholder", "Search hairstyles…");
  await search.fill("middle tab");
  await page.clock.runFor(5000);
  await expect(search).toHaveValue("middle tab");
  await search.fill("curly hair");
  await expect(search).toHaveValue("curly hair");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await search.fill("");
  await search.blur();
  await expect(search).toHaveAttribute("placeholder", "Try “Low fade”");
  await page.clock.runFor(6000);
  await expect(search).toHaveAttribute("placeholder", "Try “Low fade”");
});

test.describe("Saved navigation and persistence", () => {
  test.use({ isMobile: true, hasTouch: true });
  for (const hasSaved of [false, true])
    test(`logo and back button leave Saved when ${hasSaved ? "populated" : "empty"}`, async ({
      page,
    }) => {
      await page.goto("/");
      if (hasSaved)
        await page
          .getByRole("button", { name: "Save Low Fade", exact: true })
          .tap();
      const count = hasSaved ? 1 : 0;
      await page
        .getByRole("button", {
          name: `View ${count} saved styles`,
          exact: true,
        })
        .tap();
      await expect(page.locator("#collection-title")).toContainText(
        "Your saved looks",
      );
      await expect(
        page.getByRole("button", { name: "Back to all styles", exact: true }),
      ).toBeVisible();
      await page
        .getByRole("link", { name: "Uniquie Saloon home", exact: true })
        .tap();
      await expect(page.locator("#collection-title")).toContainText(
        "Explore the collection",
      );
      await expect(page.locator(".style-card")).toHaveCount(24);
      await expect(page.locator(".saved-filter")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await page
        .getByRole("button", {
          name: `View ${count} saved styles`,
          exact: true,
        })
        .tap();
      await page
        .getByRole("button", { name: "Back to all styles", exact: true })
        .tap();
      await expect(page.locator(".style-card")).toHaveCount(24);
      await expect(
        page.getByRole("button", {
          name: `View ${count} saved styles`,
          exact: true,
        }),
      ).toBeVisible();
    });
  test("saved looks survive a reload and a new visit in the same browser", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Save Low Fade", exact: true })
      .tap();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Unsave Low Fade", exact: true }),
    ).toBeVisible();
    const revisit = await context.newPage();
    await revisit.goto("/");
    await expect(
      revisit.getByRole("button", { name: "View 1 saved styles", exact: true }),
    ).toBeVisible();
    await revisit
      .getByRole("button", { name: "View 1 saved styles", exact: true })
      .tap();
    await expect(revisit.locator(".style-card")).toHaveCount(1);
    await expect(revisit.locator(".style-card h3")).toHaveText("Low Fade");
    await revisit.evaluate(() => localStorage.removeItem("uniquie-saved"));
    await revisit.reload();
    await expect(
      revisit.getByRole("button", { name: "View 0 saved styles", exact: true }),
    ).toBeVisible();
  });
});

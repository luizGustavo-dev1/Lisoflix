import { expect, expectAccessible, test } from "./fixtures";

test.describe("browsing", () => {
  test("sends visitors to their language and shows the marquee", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/pt$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver onde assistir" })).toBeVisible();
    await expectAccessible(page);
  });

  test("switches the interface to English and keeps the page", async ({ page }) => {
    await page.goto("/pt/explore");
    await page.getByRole("navigation", { name: "Idioma" }).getByRole("link", { name: "EN" }).click();
    await expect(page).toHaveURL(/\/en\/explore$/);
    await expect(page.getByRole("heading", { name: "Explore", level: 1 })).toBeVisible();
  });

  test("title page shows where to watch and plays the trailer on demand", async ({ page }) => {
    await page.goto("/pt/title/movie/438631");
    await expect(page.getByRole("heading", { name: "Duna", level: 1 })).toBeVisible();

    const offers = page.getByRole("region", { name: "Onde assistir" });
    await expect(offers.getByRole("link", { name: /HBO Max/ })).toBeVisible();
    await expect(offers.getByRole("link", { name: /Netflix/ })).toBeVisible();
    // Checked before the player loads: its markup is YouTube's, not ours.
    await expectAccessible(page);

    await expect(page.locator("iframe")).toHaveCount(0);
    await page.getByRole("button", { name: /Assistir trailer/ }).click();
    await expect(page.locator('iframe[src*="youtube-nocookie.com"]')).toHaveCount(1);
  });

  test("unknown titles get the 404 screen", async ({ page }) => {
    await page.goto("/pt/title/movie/404");
    await expect(page.getByText("Nada em cartaz aqui")).toBeVisible();
    // The page shell streams first, so the status may stay 200 (documented
    // Next.js behaviour); the noindex tag keeps it out of search results.
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await page.getByRole("link", { name: "Voltar ao saguão" }).click();
    await expect(page).toHaveURL(/\/pt$/);
  });

  test("radar explains itself before the first snapshot", async ({ page }) => {
    // The first visit creates and migrates the local test database.
    test.slow();
    await page.goto("/pt/radar");
    await expect(page.getByRole("heading", { name: "Radar de catálogo", level: 1 })).toBeVisible();
    await expectAccessible(page);
  });
});

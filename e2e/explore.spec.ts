import type { Locator, Page } from "@playwright/test";
import { expect, expectAccessible, test } from "./fixtures";

/** The filters live in a sidebar on desktop and in a bottom sheet on phones. */
async function openFilters(page: Page, isMobile: boolean): Promise<Locator> {
  if (!isMobile) return page.getByRole("complementary", { name: "Filtros" });
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await expect(sheet).toBeVisible();
  return sheet;
}

async function closeFilters(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole("button", { name: "Ver resultados" }).click();
}

const cards = (page: Page) => page.getByRole("main").getByRole("link", { name: /teste|Duna|Breaking Bad/ });

test.describe("explore", () => {
  test("filters live in the URL", async ({ page, isMobile }) => {
    await page.goto("/pt/explore");
    await expect(cards(page).first()).toBeVisible();

    const filters = await openFilters(page, isMobile);
    await filters.getByRole("button", { name: "Séries", exact: true }).click();
    await filters.getByRole("button", { name: "Mais bem avaliados" }).click();
    await closeFilters(page, isMobile);

    await expect(page).toHaveURL(/type=tv/);
    await expect(page).toHaveURL(/sort=rating/);
    await expect(page.getByRole("link", { name: /Breaking Bad/ }).first()).toBeVisible();

    // A shared link opens with the same filters applied.
    await page.reload();
    const again = await openFilters(page, isMobile);
    await expect(again.getByRole("button", { name: "Séries", exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  test("keeps loading titles while scrolling", async ({ page }) => {
    await page.goto("/pt/explore");
    await expect(cards(page)).toHaveCount(20);
    await page.getByRole("button", { name: "Carregar mais" }).scrollIntoViewIfNeeded();
    await expect(cards(page)).toHaveCount(40);
  });

  test("my services: pick once, filter with one tap, see it on title pages", async ({ page, isMobile }) => {
    await page.goto("/pt/explore");
    let filters = await openFilters(page, isMobile);
    await filters.getByRole("button", { name: "Escolher meus streamings" }).click();

    const picker = page.getByRole("dialog", { name: "Meus streamings" });
    await picker.getByRole("button", { name: /Netflix/ }).click();
    await picker.getByRole("button", { name: /HBO Max/ }).click();
    await expect(picker.getByText("2 selecionados")).toBeVisible();
    await expectAccessible(page);
    await picker.getByRole("button", { name: "Pronto" }).click();
    await expect(picker).toBeHidden();

    filters = isMobile ? page.getByRole("dialog", { name: "Filtros" }) : filters;
    await filters.getByRole("button", { name: /Só os meus streamings/ }).click();
    await closeFilters(page, isMobile);
    await expect(page).toHaveURL(/providers=8%2C1899|providers=8,1899/);

    // The choice survives a reload, with no account.
    await page.reload();
    filters = await openFilters(page, isMobile);
    await expect(filters.getByRole("button", { name: /Só os meus streamings/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.goto("/pt/title/movie/438631");
    // Dune streams on both services the visitor picked.
    await expect(page.getByText("Você assina")).toHaveCount(2);
  });

  test("is accessible", async ({ page }) => {
    await page.goto("/pt/explore");
    await expect(cards(page).first()).toBeVisible();
    await expectAccessible(page);
  });
});

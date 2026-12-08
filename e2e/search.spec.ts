import { expect, expectAccessible, test } from "./fixtures";

test.describe("search", () => {
  test("finds titles while typing", async ({ page }) => {
    await page.goto("/pt");
    const box = page.getByRole("searchbox", { name: "Buscar" }).locator("visible=true");
    await box.fill("duna");
    await expect(page).toHaveURL(/\/pt\/search\?q=duna/);
    await expect(page.getByRole("heading", { name: /Resultados para “duna”/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Duna/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Breaking Bad/ }).first()).toBeVisible();
    await expectAccessible(page);
  });

  test("says so when nothing matches", async ({ page }) => {
    await page.goto("/pt/search?q=zzzz");
    await expect(page.getByText("Nenhum filme ou série corresponde a “zzzz”.")).toBeVisible();
  });

  test("slash focuses the search box", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard shortcut");
    await page.goto("/pt/explore");
    await page.locator("body").press("/");
    await expect(page.getByRole("searchbox", { name: "Buscar" }).locator("visible=true")).toBeFocused();
  });
});

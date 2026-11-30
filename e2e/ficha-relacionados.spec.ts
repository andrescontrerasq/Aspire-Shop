import { expect, test } from "@playwright/test";

// Catálogo de ejemplo: zapatilla (unisex, running), polo (hombre, training), short (mujer,
// training) y pelota (unisex, fútbol).

test.describe("productos relacionados en la ficha", () => {
  test("lo unisex se relaciona con todos y la ficha actual no se repite", async ({ page }) => {
    await page.goto("/producto/EJ-ZAP-001");
    const zona = page.getByRole("region", { name: "También te puede gustar" });
    await expect(zona).toBeVisible();
    await expect(zona.getByRole("link", { name: /Polo dry fit/ })).toBeVisible();
    await expect(zona.getByRole("link", { name: /Short de entrenamiento/ })).toBeVisible();
    await expect(zona.getByRole("link", { name: /Pelota de fútbol/ })).toBeVisible();
    await expect(zona.getByRole("link", { name: /Zapatilla de running/ })).toHaveCount(0);
  });

  test("un producto de hombre no ofrece lo de mujer", async ({ page }) => {
    await page.goto("/producto/EJ-POL-002");
    const zona = page.getByRole("region", { name: "También te puede gustar" });
    await expect(zona.getByRole("link", { name: /Short de entrenamiento/ })).toHaveCount(0);
    await expect(zona.getByRole("link", { name: /Zapatilla de running/ })).toBeVisible();
  });

  test("una tarjeta lleva a la ficha de ese producto", async ({ page }) => {
    await page.goto("/producto/EJ-ZAP-001");
    await page
      .getByRole("region", { name: "También te puede gustar" })
      .getByRole("link", { name: /Pelota de fútbol/ })
      .click();
    await expect(page).toHaveURL(/\/producto\/EJ-PEL-004/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pelota de fútbol");
  });

  test("no hay desplazamiento horizontal con los relacionados", async ({ page }) => {
    await page.goto("/producto/EJ-ZAP-001");
    const desborda = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desborda).toBe(false);
  });
});

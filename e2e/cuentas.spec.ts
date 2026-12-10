import { expect, test, type Page } from "@playwright/test";
import { CLIENTE_E2E } from "./datos-cuentas";

// Cuentas de clientes (W4, ADR 0007). El registro con verificación de correo y la recuperación se
// prueban en integración (el correo simulado vive en la memoria del servidor). Aquí: pantallas,
// mensajes que no revelan si existe la cuenta, cookie de sesión y la ruta pública acotada.

// Cada prueba usa su propia IP (el servidor lee el último valor de `x-forwarded-for`), así el límite
// por IP no cruza pruebas ni reintentos.
test.beforeEach(async ({ page }) => {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
});

async function ingresar(page: Page, correo: string, contrasena: string) {
  await page.goto("/cuenta/ingresar");
  await page.getByLabel("Correo electrónico").fill(correo);
  await page.getByLabel("Contraseña").fill(contrasena);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

test.describe("pantallas de cuenta", () => {
  test("ingresar, crear cuenta y recuperar contraseña tienen sus campos y no se indexan", async ({
    page,
  }) => {
    await page.goto("/cuenta/ingresar");
    await expect(page.getByRole("heading", { level: 1, name: "Ingresar" })).toBeVisible();
    await expect(page.getByLabel("Correo electrónico")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toHaveAttribute("type", "password");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await page.getByRole("link", { name: "Crea una" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Crear cuenta" })).toBeVisible();
    await expect(page.getByLabel("Nombre")).toBeVisible();
    await expect(page.getByLabel(/política de privacidad/)).not.toBeChecked();
    await expect(page.getByLabel(/ofertas y novedades/)).not.toBeChecked();

    await page.goto("/cuenta/olvide-mi-contrasena");
    await expect(
      page.getByRole("heading", { level: 1, name: "Recuperar contraseña" }),
    ).toBeVisible();
  });

  test("una cuenta anónima que abre /cuenta va a ingresar", async ({ page }) => {
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
  });

  test("el enlace para restablecer sin token válido pide uno nuevo", async ({ page }) => {
    await page.goto("/cuenta/nueva-contrasena");
    await expect(page.locator("main").getByRole("alert")).toContainText("venció");
    await page.goto("/cuenta/nueva-contrasena?token=corto");
    await expect(page.getByRole("link", { name: "Pedir un enlace nuevo" })).toBeVisible();
  });
});

test.describe("registro", () => {
  test("rechaza una contraseña común y exige aceptar la privacidad", async ({ page }) => {
    await page.goto("/cuenta/registrarse");
    await page.getByLabel("Nombre").fill("Luis Prueba");
    await page.getByLabel("Correo electrónico").fill("luis.validacion@example.com");
    await page.getByLabel("Contraseña").fill("1234567890");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    const alerta = page.locator("main").getByRole("alert");
    await expect(alerta).toContainText("muy común");
    await expect(alerta).toContainText("política de privacidad");
    await expect(page).toHaveURL(/\/cuenta\/registrarse$/);
    // No devuelve la contraseña escrita.
    await expect(page.getByLabel("Contraseña")).toHaveValue("");
  });
});

test.describe("ingreso", () => {
  test("un correo que no existe y una contraseña errónea dan el mismo mensaje", async ({
    page,
  }) => {
    await ingresar(page, `nadie.${Date.now()}@example.com`, "una clave equivocada larga");
    const sinCuenta = await page.locator("main").getByRole("alert").innerText();
    await ingresar(page, CLIENTE_E2E.correo, "otra clave equivocada larga");
    const claveMala = await page.locator("main").getByRole("alert").innerText();
    expect(claveMala).toBe(sinCuenta);
    expect(claveMala).toContain("no son correctos");
    await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
  });

  test("ingresa, muestra la cuenta, la cookie es segura y cerrar sesión la invalida", async ({
    page,
    context,
  }) => {
    await ingresar(page, CLIENTE_E2E.correo, CLIENTE_E2E.contrasena);
    await expect(page).toHaveURL(/\/cuenta$/);
    await expect(page.getByText(`Hola, ${CLIENTE_E2E.nombre}`)).toBeVisible();
    await expect(page.getByText(CLIENTE_E2E.correo)).toBeVisible();

    const sesion = (await context.cookies()).find((c) => c.name.includes("session_token"));
    expect(sesion).toBeDefined();
    expect(sesion).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
    // La cookie nunca es legible desde JavaScript de la página.
    expect(await page.evaluate(() => document.cookie)).not.toContain("session_token");

    // Con sesión, ingresar y registrarse mandan a la cuenta.
    await page.goto("/cuenta/ingresar");
    await expect(page).toHaveURL(/\/cuenta$/);

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
  });
});

test.describe("ruta pública de autenticación", () => {
  test("solo expone los enlaces del correo; lo demás da 404", async ({ request }) => {
    for (const ruta of ["/api/auth/get-session", "/api/auth/list-sessions", "/api/auth/ok"]) {
      expect((await request.get(ruta)).status()).toBe(404);
    }
    const ingreso = await request.post("/api/auth/sign-in/email", {
      data: { email: CLIENTE_E2E.correo, password: CLIENTE_E2E.contrasena },
    });
    expect(ingreso.status()).toBe(404);
    const registro = await request.post("/api/auth/sign-up/email", {
      data: { name: "X Y", email: "x@y.pe", password: "una clave larga y segura" },
    });
    expect(registro.status()).toBe(404);
  });

  test("un enlace de verificación inválido no abre sesión", async ({ request }) => {
    const r = await request.get("/api/auth/verify-email?token=falso&callbackURL=/cuenta/ingresar", {
      maxRedirects: 0,
    });
    expect([302, 400, 401]).toContain(r.status());
    expect(r.headers()["set-cookie"] ?? "").not.toContain("session_token");
  });
});

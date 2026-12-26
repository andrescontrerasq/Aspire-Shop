import { expect, test, type Page } from "@playwright/test";
import { conBase, ingresarComo, sembrarCliente, sembrarDireccion } from "./datos-cuentas";
import { sql } from "drizzle-orm";

// Área «Mi cuenta» (W4, entrega 4b): datos, direcciones, aislamiento entre cuentas y eliminar la
// cuenta. Cada prueba crea su propio cliente.

test.beforeEach(async ({ page }) => {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
});

const alerta = (page: Page) => page.locator("main").getByRole("alert");
const estado = (page: Page) => page.locator("main").getByRole("status");

async function elegirDistrito(
  page: Page,
  departamento: string,
  provincia: string,
  distrito: string,
) {
  await page.getByLabel("Departamento").selectOption({ label: departamento });
  await page.getByLabel("Provincia").selectOption({ label: provincia });
  await page.getByLabel("Distrito").selectOption({ label: distrito });
}

test.describe("sin sesión", () => {
  test("las páginas del área mandan a ingresar", async ({ page }) => {
    for (const ruta of [
      "/cuenta/datos",
      "/cuenta/direcciones",
      "/cuenta/direcciones/nueva",
      "/cuenta/eliminar",
    ]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
    }
  });
});

test.describe("mis datos", () => {
  test("cambia el nombre, guarda el documento y la preferencia de contacto", async ({ page }) => {
    const cliente = await sembrarCliente("Rosa Datos");
    await ingresarComo(page, cliente);
    await page.getByRole("link", { name: /Mis datos/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Mis datos" })).toBeVisible();

    await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Rosa María Datos");
    await page.getByRole("button", { name: "Guardar nombre" }).click();
    await expect(estado(page).first()).toContainText("Guardamos tu nombre");

    await page.locator("main").getByLabel("Número de documento").fill("1234");
    await page.getByRole("button", { name: "Guardar documento" }).click();
    await expect(alerta(page)).toContainText("no es válido");

    await page.locator("main").getByLabel("Número de documento").fill("45678912");
    await page.getByRole("button", { name: "Guardar documento" }).click();
    await expect(page.locator("main").getByText("Guardamos tu documento")).toBeVisible();

    const contacto = page.getByLabel("Quiero recibir ofertas y novedades por correo.");
    await expect(contacto).not.toBeChecked();
    await contacto.check();
    await page.getByRole("button", { name: "Guardar preferencia" }).click();
    await expect(page.locator("main").getByText("Te enviaremos ofertas")).toBeVisible();

    await page.goto("/cuenta/datos");
    await expect(page.getByRole("textbox", { name: "Nombre", exact: true })).toHaveValue(
      "Rosa María Datos",
    );
    await expect(page.locator("main").getByLabel("Número de documento")).toHaveValue("45678912");
    await expect(page.getByLabel("Quiero recibir ofertas y novedades por correo.")).toBeChecked();

    // Cada cambio de consentimiento quedó como una fila nueva.
    const filas = await conBase((db) =>
      db.execute<{ n: number }>(
        sql`select count(*)::int as n from consentimientos where cliente_id = ${cliente.id} and finalidad = 'contacto_comercial'`,
      ),
    );
    expect(filas[0]!.n).toBe(2);
  });
});

test.describe("mis direcciones", () => {
  test("agrega, cambia la predeterminada, edita y elimina", async ({ page }) => {
    const cliente = await sembrarCliente("Rosa Direcciones");
    await ingresarComo(page, cliente);
    await page.goto("/cuenta/direcciones");
    await expect(page.getByText("Aún no guardaste ninguna dirección")).toBeVisible();

    async function agregar(linea: string, predeterminada = false) {
      await page.getByRole("link", { name: "Agregar una dirección" }).click();
      await page.getByLabel("Quién recibe").fill("Rosa Pérez");
      await page.getByLabel("Dirección", { exact: true }).fill(linea);
      await elegirDistrito(page, "Lima", "Lima", "Lince");
      await page.getByLabel("Celular de contacto").fill("987 654 321");
      if (predeterminada) await page.getByLabel("Usar como mi dirección predeterminada.").check();
      await page.getByRole("button", { name: "Guardar dirección" }).click();
      await expect(page).toHaveURL(/\/cuenta\/direcciones$/);
    }

    await agregar("Av. Arequipa 1234");
    const primera = page
      .locator("main")
      .getByRole("listitem")
      .filter({ hasText: "Av. Arequipa 1234" });
    await expect(primera).toContainText("Predeterminada");
    await expect(primera).toContainText("+51987654321");

    await agregar("Jr. Cusco 456");
    const segunda = page.locator("main").getByRole("listitem").filter({ hasText: "Jr. Cusco 456" });
    await expect(segunda).not.toContainText("Predeterminada");

    await segunda.getByRole("button", { name: "Usar como predeterminada" }).click();
    await expect(segunda).toContainText("Predeterminada");
    await expect(
      page.locator("main").getByRole("listitem").filter({ hasText: "Av. Arequipa 1234" }),
    ).not.toContainText("Predeterminada");

    await segunda.getByRole("link", { name: "Editar" }).click();
    await expect(page.getByLabel("Distrito")).toHaveValue("150116");
    await page.getByLabel("Distrito").selectOption({ label: "Miraflores" });
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(
      page.locator("main").getByRole("listitem").filter({ hasText: "Jr. Cusco 456" }),
    ).toContainText("Miraflores");

    // Al eliminar la predeterminada, la que queda pasa a serlo.
    await page
      .getByRole("listitem")
      .filter({ hasText: "Jr. Cusco 456" })
      .getByRole("button", { name: "Eliminar" })
      .click();
    await expect(page.getByText("Jr. Cusco 456")).toHaveCount(0);
    await expect(page.locator("main").getByRole("listitem")).toContainText("Predeterminada");
  });

  test("rechaza un celular inválido y no guarda nada", async ({ page }) => {
    const cliente = await sembrarCliente("Rosa Celular");
    await ingresarComo(page, cliente);
    await page.goto("/cuenta/direcciones/nueva");
    await page.getByLabel("Quién recibe").fill("Rosa Pérez");
    await page.getByLabel("Dirección", { exact: true }).fill("Av. Arequipa 1234");
    await elegirDistrito(page, "Lima", "Lima", "Lince");
    await page.getByLabel("Celular de contacto").fill("12345");
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(alerta(page)).toContainText("celular peruano");
    await expect(page).toHaveURL(/\/cuenta\/direcciones\/nueva$/);
    // El distrito elegido no se pierde al rechazar el formulario.
    await expect(page.getByLabel("Distrito")).toHaveValue("150116");
    await expect(page.getByLabel("Departamento")).toHaveValue("15");
  });

  test("una dirección antigua pide elegir el distrito una vez", async ({ page }) => {
    const cliente = await sembrarCliente("Rosa Antigua");
    await sembrarDireccion(cliente.id, "Jr. Antiguo 100");
    await ingresarComo(page, cliente);
    await page.goto("/cuenta/direcciones");
    await expect(page.getByText("Elige el distrito de esta dirección")).toBeVisible();

    await page.getByRole("link", { name: "Editar" }).click();
    await expect(page.getByLabel("Distrito")).toBeDisabled();
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(alerta(page)).toContainText("Elige el distrito");

    await elegirDistrito(page, "Cusco", "Cusco", "Wanchaq");
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(page).toHaveURL(/\/cuenta\/direcciones$/);
    await expect(page.locator("main").getByRole("listitem")).toContainText("Wanchaq, Cusco, Cusco");
    await expect(page.getByText("Elige el distrito de esta dirección")).toHaveCount(0);
  });
});

test.describe("aislamiento entre cuentas", () => {
  test("una cuenta no ve ni abre las direcciones de otra", async ({ page }) => {
    const ajena = await sembrarCliente("Persona Ajena");
    const idAjeno = await sembrarDireccion(ajena.id, "Calle Secreta 999");
    const propia = await sembrarCliente("Rosa Propia");
    await ingresarComo(page, propia);

    await page.goto("/cuenta/direcciones");
    await expect(page.getByText("Calle Secreta 999")).toHaveCount(0);

    const respuesta = await page.goto(`/cuenta/direcciones/${idAjeno}`);
    expect(respuesta?.status()).toBe(404);
    await expect(page.getByText("Calle Secreta 999")).toHaveCount(0);

    // Una dirección que no existe responde igual que una ajena.
    const inexistente = await page.goto("/cuenta/direcciones/00000000-0000-4000-8000-000000000000");
    expect(inexistente?.status()).toBe(404);

    // Intentar borrar o cambiar la ajena con un formulario armado a mano no hace nada.
    await page.goto("/cuenta/direcciones/nueva");
    // Con la página ya hidratada: si no, React podría restaurar el valor del campo oculto.
    await page.waitForLoadState("networkidle");
    await page.evaluate((id) => {
      const formulario = document.querySelector("main form");
      const campo = formulario?.querySelector<HTMLInputElement>('input[name="id"]');
      if (campo) campo.value = id;
    }, idAjeno);
    await expect(page.locator('main input[name="id"]')).toHaveValue(idAjeno);
    await page.getByLabel("Quién recibe").fill("Intruso");
    await page.getByLabel("Dirección", { exact: true }).fill("Calle Hackeada 1");
    await elegirDistrito(page, "Lima", "Lima", "Lince");
    await page.getByLabel("Celular de contacto").fill("987654321");
    await page.getByRole("button", { name: "Guardar dirección" }).click();
    await expect(alerta(page)).toContainText("No encontramos esa dirección");

    const ajena2 = await conBase((db) =>
      db.execute<{ linea: string }>(
        sql`select linea from direcciones where cliente_id = ${ajena.id}`,
      ),
    );
    expect(ajena2.map((f) => f.linea)).toEqual(["Calle Secreta 999"]);
  });
});

test.describe("eliminar la cuenta", () => {
  test("pide la contraseña, borra los datos y cierra la sesión", async ({ page }) => {
    const cliente = await sembrarCliente("Rosa Eliminar");
    await sembrarDireccion(cliente.id, "Calle Temporal 1");
    await ingresarComo(page, cliente);
    await page.getByRole("link", { name: "Eliminar mi cuenta" }).click();

    await page.getByLabel("Tu contraseña").fill("una contraseña equivocada");
    await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
    await expect(alerta(page)).toContainText("contraseña no es correcta");
    const siguen = await conBase((db) =>
      db.execute<{ n: number }>(
        sql`select count(*)::int as n from clientes_web where id = ${cliente.id}`,
      ),
    );
    expect(siguen[0]!.n).toBe(1);

    await page.getByLabel("Tu contraseña").fill(cliente.contrasena);
    await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
    await expect(page).toHaveURL(/\/cuenta\/eliminada$/);

    for (const tabla of ["clientes_web", "direcciones", "consentimientos", "sesiones_web"]) {
      const columna = tabla === "clientes_web" ? "id" : "cliente_id";
      const filas = await conBase((db) =>
        db.execute<{ n: number }>(
          sql.raw(`select count(*)::int as n from ${tabla} where ${columna} = '${cliente.id}'`),
        ),
      );
      expect(filas[0]!.n, tabla).toBe(0);
    }
    await page.goto("/cuenta");
    await expect(page).toHaveURL(/\/cuenta\/ingresar$/);
  });
});

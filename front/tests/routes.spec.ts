import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

const sections = [
  ["/overview", "Resumen territorial"],
  ["/regions", "Regiones"],
  ["/indicators", "Indicadores"],
  ["/insights", "Análisis con IA"],
  ["/sources", "Fuentes de datos"],
] as const;

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test("la portada lleva al resumen y cada sección tiene una ruta en inglés", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/overview\/?$/);
  await expect(page.getByRole("heading", { level: 1, name: "Resumen territorial" })).toBeVisible();

  for (const [route, heading] of sections) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(heading));
  }
});

test("el dropdown navega a las secciones y marca la ubicación actual", async ({ page }) => {
  await page.goto("/overview");

  const trigger = page.getByRole("button", { name: "Secciones" });
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");

  const regionsLink = page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Regiones", exact: true });
  await regionsLink.click();
  await expect(page).toHaveURL(/\/regions\/?$/);
  await expect(page.getByRole("button", { name: "Secciones" })).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Secciones" }).click();
  await expect(page.getByRole("button", { name: "Secciones" })).toHaveAttribute("aria-expanded", "true");
  await expect(regionsLink).toHaveAttribute("aria-current", "page");
  await expect(page.locator("main h1")).toBeFocused();
});

test("Escape cierra el dropdown y devuelve el foco al botón", async ({ page }) => {
  await page.goto("/overview");

  const trigger = page.getByRole("button", { name: "Secciones" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("una ruta no disponible ofrece volver al resumen", async ({ page }) => {
  await page.goto("/no-such-section");
  await expect(page.getByRole("heading", { level: 1, name: "Página no encontrada" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver al resumen" })).toHaveAttribute("href", "/overview");
});

test("conserva los filtros al pasar de indicadores a regiones", async ({ page }) => {
  await page.goto("/indicators");
  const employability = page.getByRole("button", { name: "Empleabilidad", exact: true });
  await employability.click();
  const night = page.getByRole("button", { name: /Noche/ });
  await night.click();

  await page.getByRole("button", { name: "Secciones" }).click();
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Regiones", exact: true }).click();

  await expect(page.getByRole("button", { name: "Empleabilidad", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Noche/ })).toHaveAttribute("aria-pressed", "true");
});

test("una dirección desconocida ofrece volver al resumen", async ({ page }) => {
  await page.goto("/pagina-que-no-existe");
  await expect(page.getByRole("heading", { level: 1, name: "Página no encontrada" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver al resumen" })).toHaveAttribute("href", "/overview");
});

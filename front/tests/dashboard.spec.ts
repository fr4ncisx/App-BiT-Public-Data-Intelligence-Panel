import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test.describe("Dashboard de BiT.INTELLIGENCE", () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
  });

  test("carga encabezado, filtros y resumen con la API simulada", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Dimensión de análisis" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Franja horaria" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Resumen del catálogo" })).toContainText("Fuentes catalogadas");
    await expect(page.getByText("Confianza Estadística")).toHaveCount(0);
  });

  test("expone la navegación al contenido principal y la región seleccionada", async ({ page }) => {
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Ir al contenido principal" });
    await expect(skipLink).toBeFocused();
    const focusStyle = await skipLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
    });
    expect(focusStyle.outlineStyle).toBe("solid");
    expect(parseFloat(focusStyle.outlineWidth)).toBeGreaterThanOrEqual(3);

    const regionControls = page.getByRole("group", { name: "Seleccionar región del mapa" });
    const centerRegion = regionControls.getByRole("button", { name: /Centro Histórico/ });
    await centerRegion.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Centro Histórico" })).toBeVisible();
    await expect(centerRegion).toHaveAttribute("aria-pressed", "true");
  });

  test("permite seleccionar las áreas del mapa con teclado y sincroniza el control alternativo", async ({ page }) => {
    const mapShape = page.getByRole("button", { name: /Seleccionar Centro Histórico/ });
    await expect(mapShape).toBeVisible();
    const focusStates = await page.locator("path.leaflet-interactive[role='button']").evaluateAll((paths) =>
      paths.map((path) => ({
        tabIndex: path.getAttribute("tabindex"),
        hidden: path.getAttribute("aria-hidden") === "true",
      }))
    );
    expect(focusStates).toHaveLength(5);
    for (const focusState of focusStates) {
      expect(focusState.tabIndex).toBe(focusState.hidden ? "-1" : "0");
    }

    await expect(mapShape).toHaveAttribute("aria-pressed", "false");
    await mapShape.focus();
    await page.keyboard.press("Space");
    await expect(mapShape).toHaveAttribute("aria-pressed", "true");
    const regionControls = page.getByRole("group", { name: "Seleccionar región del mapa" });
    await expect(regionControls.getByRole("button", { name: /Centro Histórico/ })).toHaveAttribute("aria-pressed", "true");

    const northRegion = regionControls.getByRole("button", { name: /Norte de la Isla/ });
    await northRegion.focus();
    await page.keyboard.press("Enter");
    await expect(northRegion).toHaveAttribute("aria-pressed", "true");
    const northMapShape = page.getByRole("button", { name: /Seleccionar Norte de la Isla/ });
    await expect(northMapShape).toBeVisible();
    await expect(northMapShape).toHaveAttribute("aria-pressed", "true");
  });

  test("anuncia el estado de ingesta y muestra los datos informados por la API", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Fuentes de Datos e Ingesta" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indicadores territoriales de prueba" })).toBeVisible();
    await expect(page.getByRole("meter", { name: "Tasa de aceptación de Indicadores territoriales de prueba" }))
      .toHaveAttribute("aria-valuenow", "96");
    await expect(page.getByText("Privacidad Asegurada")).toHaveCount(0);
  });

  test("permite operar los filtros por teclado y comunica la selección", async ({ page }) => {
    const training = page.getByRole("button", { name: "Programas de Formación", exact: true });
    const employability = page.getByRole("button", { name: "Empleabilidad", exact: true });
    await expect(training).toHaveAttribute("aria-pressed", "true");
    await employability.focus();
    await page.keyboard.press("Space");
    await expect(employability).toHaveAttribute("aria-pressed", "true");
    await expect(training).toHaveAttribute("aria-pressed", "false");

    const night = page.getByRole("button", { name: /Noche/ });
    await night.focus();
    await page.keyboard.press("Space");
    await expect(night).toHaveAttribute("aria-pressed", "true");
  });
});

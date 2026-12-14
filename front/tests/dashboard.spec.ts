import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test.describe("Secciones del panel territorial", () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
  });

  test("muestra un resumen y enlaces a las tareas principales", async ({ page }) => {
    await page.goto("/overview");
    await expect(page.getByRole("heading", { level: 1, name: "Resumen territorial" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Datos disponibles" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Explorar regiones/ })).toHaveAttribute("href", "/regions");
    await expect(page.getByRole("link", { name: /Comparar indicadores/ })).toHaveAttribute("href", "/indicators");
  });

  test("permite seleccionar una región con teclado", async ({ page }) => {
    await page.goto("/regions");
    await expect(page.getByRole("heading", { level: 1, name: "Regiones" })).toBeVisible();

    const regionControls = page.getByRole("group", { name: "Seleccionar región del mapa" });
    const centerRegion = regionControls.getByRole("button", { name: /Centro Histórico/ });
    await centerRegion.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Centro Histórico" })).toBeVisible();
    await expect(centerRegion).toHaveAttribute("aria-pressed", "true");
  });

  test("sincroniza con teclado la selección del mapa y los botones de región", async ({ page }) => {
    await page.goto("/regions");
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

    await mapShape.focus();
    await page.keyboard.press("Space");
    await expect(mapShape).toHaveAttribute("aria-pressed", "true");
    const regionControls = page.getByRole("group", { name: "Seleccionar región del mapa" });
    await expect(regionControls.getByRole("button", { name: /Centro Histórico/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("muestra la ingesta en la sección de fuentes", async ({ page }) => {
    await page.goto("/sources");
    await expect(page.getByRole("heading", { level: 1, name: "Fuentes de datos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fuentes e ingesta" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indicadores territoriales de prueba" })).toBeVisible();
    await expect(page.getByRole("meter", { name: "Porcentaje de datos guardados de Indicadores territoriales de prueba" }))
      .toHaveAttribute("aria-valuenow", "96");
  });

  test("permite cambiar filtros en la sección de indicadores", async ({ page }) => {
    await page.goto("/indicators");
    await expect(page.getByRole("heading", { level: 1, name: "Indicadores" })).toBeVisible();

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

  test("renderiza el gráfico y ofrece sus valores en una tabla accesible", async ({ page }) => {
    await page.goto("/indicators");
    const chart = page.locator(".recharts-wrapper").first();
    await expect(chart).toBeVisible();
    expect(await chart.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(200);
    await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
    await expect(page.getByText("Ver valores y elegir región")).toBeVisible();
  });
});

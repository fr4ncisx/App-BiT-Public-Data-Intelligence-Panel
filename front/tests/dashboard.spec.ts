import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test.describe("Dashboard de BiT.INTELLIGENCE", () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Dimensión de análisis" })).toBeVisible();
  });

  test("carga navbar, filtros y vista principal de IA + Mapa", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Navegación principal" });
    await expect(nav.getByRole("link", { name: "Análisis IA" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Indicadores" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Fuentes" })).toBeVisible();

    await expect(page.getByRole("combobox", { name: "Dimensión de análisis" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Franja horaria" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Análisis IA" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mapa de regiones" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Confianza Estadística")).toHaveCount(0);
  });

  test("navega por las rutas dedicadas de Indicadores y Fuentes desde la navbar", async ({ page }) => {
    const nav = page.getByRole("navigation", { name: "Navegación principal" });

    await nav.getByRole("link", { name: "Indicadores" }).click();
    await expect(page).toHaveURL(/\/indicators\/?$/);
    await expect(page.getByRole("heading", { name: "Comparativa regional de indicadores" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Métricas comparativas" })).toBeVisible({ timeout: 10000 });
    await expect(nav.getByRole("link", { name: "Indicadores" })).toHaveAttribute("aria-current", "page");

    await nav.getByRole("link", { name: "Fuentes" }).click();
    await expect(page).toHaveURL(/\/sources\/?$/);
    await expect(nav.getByRole("link", { name: "Fuentes" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Fuentes de Datos e Ingesta" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indicadores territoriales de prueba" })).toBeVisible();
    await expect(page.getByRole("meter", { name: "Tasa de aceptación de Indicadores territoriales de prueba" }))
      .toHaveAttribute("aria-valuenow", "96");
  });

  test("expone la navegación al contenido principal y abre el detalle regional bajo demanda", async ({ page }) => {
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

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Centro Histórico" })).toBeVisible();
    await expect(centerRegion).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(centerRegion).toHaveAttribute("aria-pressed", "false");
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

    const closeButton = page.getByRole("button", { name: "Cerrar detalle regional" });
    await closeButton.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    const northRegion = regionControls.getByRole("button", { name: /Norte de la Isla/ });
    await northRegion.focus();
    await page.keyboard.press("Enter");
    await expect(northRegion).toHaveAttribute("aria-pressed", "true");
    const northMapShape = page.getByRole("button", { name: /Seleccionar Norte de la Isla/ });
    await expect(northMapShape).toBeVisible();
    await expect(northMapShape).toHaveAttribute("aria-pressed", "true");
  });

  test("permite operar los filtros por teclado y comunica la selección", async ({ page }) => {
    const indicatorSelect = page.getByRole("combobox", { name: "Dimensión de análisis" });
    await expect(indicatorSelect).toHaveValue("TRAINING");
    await indicatorSelect.focus();
    await page.keyboard.press("ArrowDown");
    await expect(indicatorSelect).toHaveValue("EMPLOYABILITY");

    const periodSelect = page.getByRole("combobox", { name: "Franja horaria" });
    await expect(periodSelect).toHaveValue("MANHA");
    await periodSelect.selectOption("NOITE");
    await expect(periodSelect).toHaveValue("NOITE");
  });

  test("envía el contexto activo en consultas IA, enfoca la zona en el mapa y limpia con Nueva consulta", async ({ page }) => {
    await page.getByRole("combobox", { name: "Dimensión de análisis" }).selectOption("EMPLOYABILITY");
    await page.getByRole("combobox", { name: "Franja horaria" }).selectOption("NOITE");

    const queryRequestPromise = page.waitForRequest((req) => req.url().includes("/data/queries") && req.method() === "POST");
    const input = page.getByLabel("Pregunta para análisis IA");
    await input.fill("¿Dónde priorizar empleabilidad en Centro?");
    await page.getByRole("button", { name: "Enviar pregunta" }).click();

    const queryRequest = await queryRequestPromise;
    const body = queryRequest.postDataJSON() as { query: string; indicatorType?: string; period?: string };
    expect(body.query).toBe("¿Dónde priorizar empleabilidad en Centro?");
    expect(body.indicatorType).toBe("EMPLOYABILITY");
    expect(body.period).toBe("NOITE");

    await expect(page.getByRole("status").filter({ hasText: "Enfoque para «¿Dónde priorizar empleabilidad en Centro?»" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Conversación del análisis" })).not.toContainText("indicadores_test.csv");

    await page.getByRole("button", { name: "Nueva consulta" }).click();
    await expect(page.getByText("Consultas sugeridas (hacé clic para analizar)")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Enfoque para" })).toHaveCount(0);
  });

  test("muestra error de carga inicial y permite recuperar al recargar", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failCatalog: true });
    await page.reload();

    await expect(page.getByRole("heading", { name: "No se pudieron cargar los datos" })).toBeVisible();
    await page.unrouteAll();
    await mockApi(page);
    await page.getByRole("button", { name: "Volver a cargar los datos" }).click();
    await expect(page.getByRole("combobox", { name: "Dimensión de análisis" })).toBeVisible();
  });
});

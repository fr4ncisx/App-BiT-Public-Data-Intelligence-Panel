import { expect, test } from "@playwright/test";
import axe from "axe-core";
import { expectedAnswer, mockApi } from "./fixtures";

test.describe("Accesibilidad y comportamiento de la interfaz", () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
  });

  test("ofrece una tabla de valores y controles accesibles para el gráfico", async ({ page }) => {
    await page.goto("/indicators");
    await expect(page.getByRole("heading", { level: 1, name: "Indicadores" })).toBeVisible();
    const tableDisclosure = page.getByText("Ver valores y elegir región");
    await tableDisclosure.focus();
    await page.keyboard.press("Enter");
    const table = page.getByRole("table", { name: /Valores de Programas de Formación por región/ });
    await expect(table).toBeVisible();
    await expect(table).toContainText("indicadores_test.csv");
    await expect(table).toContainText("0,82 (proporción)");

    const selectSouth = table.getByRole("button", { name: "Seleccionar" }).last();
    await selectSouth.focus();
    await page.keyboard.press("Space");
    await expect(table.getByRole("button", { name: "Seleccionada" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Secciones" }).click();
    await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Regiones", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sur de la Isla" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Seleccionar región del mapa" }).getByRole("button", { name: /Sur de la Isla/ }))
      .toHaveAttribute("aria-pressed", "true");
  });

  test("las sugerencias mantienen el foco en la entrada mientras se procesa la consulta", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { queryDelayMs: 500 });
    await page.goto("/insights");

    const question = page.getByRole("button", { name: /Qué región tiene el valor más alto/ });
    await question.click();
    await expect(page.getByLabel("Pregunta para análisis IA")).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: "Estamos preparando tu respuesta" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "La respuesta está lista" })).toBeVisible();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
  });

  test("la respuesta IA abre el mapa en la región mencionada", async ({ page }) => {
    await page.goto("/insights");
    await page.getByRole("button", { name: /Qué región tiene el valor más alto/ }).click();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    await page.getByRole("button", { name: "Ver estas zonas en el mapa" }).click();
    await expect(page).toHaveURL(/\/regions\/?$/);
    await expect(page.getByRole("heading", { name: "Centro Histórico" })).toBeVisible();
    await expect(page.getByText(/Zonas destacadas por el análisis/)).toBeVisible();
  });

  test("no desplaza la página al enviar una consulta desde una sugerencia", async ({ page }) => {
    await page.setViewportSize({ width: 795, height: 768 });
    await page.goto("/insights");

    const question = page.getByRole("button", { name: /Qué región tiene el valor más alto/ });
    await question.scrollIntoViewIfNeeded();
    const initialScrollY = await page.evaluate(() => window.scrollY);

    await question.click();
    const scrollYAfterClick = await page.evaluate(() => window.scrollY);
    await expect(page.getByRole("status").filter({ hasText: "La respuesta está lista" })).toBeVisible();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    const scrollYAfterAnswer = await page.evaluate(() => window.scrollY);

    expect(Math.abs(scrollYAfterClick - initialScrollY)).toBeLessThanOrEqual(1);
    expect(Math.abs(scrollYAfterAnswer - initialScrollY)).toBeLessThanOrEqual(1);
  });

  test("anuncia la carga inicial y después muestra el dashboard", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { catalogDelayMs: 600 });
    await page.goto("/overview");
    await expect(page.getByRole("heading", { name: "Cargando el resumen" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Estamos preparando los datos disponibles");
    await expect(page.getByRole("heading", { level: 1, name: "Resumen territorial" })).toBeVisible();
  });

  test("reintentar vuelve a enviar la consulta original después de un error", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failFirstQuery: true });
    await page.goto("/insights");

    const input = page.getByLabel("Pregunta para análisis IA");
    await input.fill("Consulta original para reintentar");
    await page.getByRole("button", { name: "Enviar pregunta" }).click();
    const conversation = page.getByRole("region", { name: "Conversación del análisis" });
    await expect(conversation.getByRole("alert")).toContainText("No pudimos preparar la respuesta");
    await expect(conversation.getByRole("alert")).not.toContainText("servidor");

    const retriedRequest = page.waitForRequest((request) => request.url().includes("/data/queries") && request.method() === "POST");
    await page.getByRole("button", { name: "Reintentar" }).click();
    const request = await retriedRequest;
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    expect(request.postData()).toContain("Consulta original para reintentar");
  });

  test("muestra un error de ingesta comprensible y anunciado", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failSources: true });
    await page.goto("/sources");
    const error = page.getByRole("alert").filter({ hasText: "No pudimos revisar las fuentes" });
    await expect(error).toBeVisible();
    await expect(error).not.toContainText("503");
    await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
  });

  test("distingue una ingesta vacía de un error y permite actualizar el estado", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { emptySources: true });
    await page.goto("/sources");
    await expect(page.getByRole("heading", { name: "Todavía no hay fuentes cargadas" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "No pudimos revisar las fuentes" })).toHaveCount(0);

    await page.unrouteAll();
    await mockApi(page, { recoverSourcesOnRetry: true });
    await page.goto("/sources");
    await expect(page.getByRole("alert").filter({ hasText: "No pudimos revisar las fuentes" })).toBeVisible();
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("heading", { name: "Indicadores territoriales de prueba" })).toBeVisible();
  });

  test("explica una carga fallida sin mostrar el mensaje técnico del sistema", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failedIngestion: true });
    await page.goto("/sources");
    await expect(page.getByText("La última carga no se completó. Los datos podrían estar desactualizados.")).toBeVisible();
    await expect(page.getByText(/Database error/)).toHaveCount(0);
    await expect(page.getByText("No se completó", { exact: true })).toBeVisible();
  });

  test("no muestra etapas de análisis simuladas si la respuesta tarda", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { queryDelayMs: 4000 });
    await page.goto("/insights");
    await page.getByRole("button", { name: /Qué región tiene el valor más alto/ }).waitFor({ state: "visible" });
    await page.clock.pauseAt(new Date());
    await page.getByRole("button", { name: /Qué región tiene el valor más alto/ }).click();
    const conversation = page.getByRole("region", { name: "Conversación del análisis" });
    await expect(conversation).toHaveAttribute("aria-busy", "true");
    await page.clock.fastForward(2000);
    await expect(page.getByText("Cruzando cobertura y vulnerabilidad")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Estamos preparando tu respuesta" })).toBeVisible();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
  });

  test("permite escribir una consulta si las sugerencias no están disponibles", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failSuggestions: true });
    await page.goto("/insights");
    await expect(page.getByText("No pudimos cargar sugerencias. Igual podés escribir tu pregunta.")).toBeVisible();
    await page.getByLabel("Pregunta para análisis IA").fill("¿Qué región tiene más indicadores disponibles?");
    await page.getByRole("button", { name: "Enviar pregunta" }).click();
    await expect(page.getByText(expectedAnswer, { exact: true })).toBeVisible();
  });

  test("explica cuando todavía no hay regiones para la selección", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { emptyRegions: true });
    await page.goto("/regions");
    await expect(page.getByRole("heading", { name: "No hay regiones para mostrar" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver indicadores" })).toHaveAttribute("href", "/indicators");
  });

  test("mantiene visibles las opciones del mapa y las etiquetas de ingesta en móvil", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/regions");
    const lastRegion = page.getByRole("group", { name: "Seleccionar región del mapa" }).getByRole("button", { name: /Sur de la Isla/ });
    await expect(lastRegion).toBeVisible();
    const regionBounds = await lastRegion.evaluate((button) => {
      const section = button.closest("section")!;
      const buttonRect = button.getBoundingClientRect();
      const sectionRect = section.getBoundingClientRect();
      return { buttonBottom: buttonRect.bottom, sectionBottom: sectionRect.bottom };
    });
    expect(regionBounds.buttonBottom).toBeLessThanOrEqual(regionBounds.sectionBottom);

    await page.goto("/sources");
    for (const label of ["Revisados", "Guardados", "No guardados"]) {
      const text = page.getByText(label, { exact: true });
      await expect(text).toBeVisible();
      expect(await text.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
  });

  test("no superpone las etiquetas de resumen en 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/overview");
    const cards = page.getByRole("region", { name: "Datos disponibles" }).locator("dl > div");
    await expect(cards).toHaveCount(4);
    for (let index = 0; index < await cards.count(); index += 1) {
      const label = cards.nth(index).locator("dt");
      const value = cards.nth(index).locator("dd");
      await expect(label).toBeVisible();
      await expect(value).toBeVisible();
      const overlap = await label.evaluate((element) => {
        const labelRect = element.getBoundingClientRect();
        const valueRect = element.parentElement!.querySelector("dd")!.getBoundingClientRect();
        return labelRect.bottom > valueRect.top && labelRect.top < valueRect.bottom;
      });
      expect(overlap).toBe(false);
    }
  });

  test("anuncia cuando no se pueden cargar las teselas del mapa base", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failMapTiles: true });
    await page.goto("/regions");
    await expect(page.getByRole("status").filter({ hasText: "El fondo del mapa no está disponible" })).toBeVisible({ timeout: 10000 });
  });

  test("refluye a 320 CSS px y respeta movimiento reducido", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/overview");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Ir al contenido principal" });
    await expect(skipLink).toBeFocused();
    const mobileFocusOutline = await skipLink.evaluate((element) => getComputedStyle(element).outlineWidth);
    expect(parseFloat(mobileFocusOutline)).toBeGreaterThanOrEqual(3);

    for (const route of ["/overview", "/regions", "/indicators", "/insights", "/sources"]) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      for (const viewport of [
      { width: 320, height: 740 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(viewport);
        const dimensions = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
        }));
        expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
      }
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    const prefersReducedMotion = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
    const animationDuration = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.className = "animate-spin";
      document.body.append(probe);
      const duration = getComputedStyle(probe).animationDuration;
      probe.remove();
      return duration;
    });
    expect(prefersReducedMotion).toBe(true);
    expect(parseFloat(animationDuration)).toBeLessThan(0.01);
  });

  test("no presenta violaciones automatizadas WCAG A/AA en el dashboard", async ({ page }) => {
    for (const route of ["/overview", "/regions", "/indicators", "/insights", "/sources"]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      await page.addScriptTag({ content: axe.source });
      const violations = await page.evaluate(async () => {
        const runner = (window as unknown as {
          axe: {
            run: (context: Document, options: { runOnly: { type: "tag"; values: string[] } }) => Promise<{
              violations: Array<{ id: string; impact: string; help: string; nodes: Array<{ target: string[] }> }>;
            }>;
          };
        }).axe;
        const result = await runner.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
          },
        });
        return result.violations.map(({ id, impact, help, nodes }) => ({
          id,
          impact,
          help,
          targets: nodes.map((node) => node.target),
        }));
      });
      expect(violations, route).toEqual([]);
    }
  });
});

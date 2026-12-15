import { expect, test } from "@playwright/test";
import axe from "axe-core";
import { expectedAnswer, mockApi } from "./fixtures";

test.describe("Accesibilidad y comportamiento de la interfaz", () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
  });

  test("ofrece una tabla de valores y controles accesibles para el gráfico", async ({ page }) => {
    await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Indicadores" }).click();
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
    await expect(page.getByRole("heading", { name: "Sur de la Isla" })).toBeVisible();
  });

  test("las sugerencias mantienen el foco en la entrada mientras se procesa la consulta", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { queryDelayMs: 500 });
    await page.reload();

    const question = page.getByRole("button", { name: /Qué región tiene el valor más alto/ });
    await question.click();
    await expect(page.getByLabel("Pregunta para análisis IA")).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: "Analizando la consulta" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Análisis listo" })).toBeVisible();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    await expect(page.getByRole("region", { name: "Conversación del análisis" })).not.toContainText("indicadores_test.csv");
  });

  test("no desplaza la página al enviar una consulta desde una sugerencia", async ({ page }) => {
    await page.setViewportSize({ width: 795, height: 768 });
    await page.reload();

    const question = page.getByRole("button", { name: /Qué región tiene el valor más alto/ });
    await question.scrollIntoViewIfNeeded();
    const initialScrollY = await page.evaluate(() => window.scrollY);

    await question.click();
    const scrollYAfterClick = await page.evaluate(() => window.scrollY);
    await expect(page.getByRole("status").filter({ hasText: "Análisis listo" })).toBeVisible();
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    const scrollYAfterAnswer = await page.evaluate(() => window.scrollY);

    expect(Math.abs(scrollYAfterClick - initialScrollY)).toBeLessThanOrEqual(1);
    expect(Math.abs(scrollYAfterAnswer - initialScrollY)).toBeLessThanOrEqual(1);
  });

  test("anuncia la carga inicial y después muestra el dashboard", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { catalogDelayMs: 600 });
    await page.reload();
    await expect(page.getByRole("status").filter({ hasText: "Sincronizando evidencia territorial" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
  });

  test("reintentar vuelve a enviar la consulta original después de un error", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failFirstQuery: true });
    await page.reload();

    const input = page.getByLabel("Pregunta para análisis IA");
    await input.fill("Consulta original para reintentar");
    await page.getByRole("button", { name: "Enviar pregunta" }).click();
    const conversation = page.getByRole("region", { name: "Conversación del análisis" });
    await expect(conversation.getByRole("alert")).toContainText("El servidor no está disponible temporalmente");

    const retriedRequest = page.waitForRequest((request) => request.url().includes("/data/queries") && request.method() === "POST");
    await page.getByRole("button", { name: "Reintentar" }).click();
    const request = await retriedRequest;
    await expect(page.getByText(expectedAnswer)).toBeVisible();
    expect(request.postData()).toContain("Consulta original para reintentar");
  });

  test("muestra un error de ingesta comprensible y anunciado en /sources", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failSources: true });
    await page.goto("/sources/");
    await expect(page.getByRole("alert").filter({ hasText: "No se pudo actualizar el estado" })).toBeVisible();
  });

  test("anuncia cuando no se pueden cargar las teselas del mapa base", async ({ page }) => {
    await page.unrouteAll();
    await mockApi(page, { failMapTiles: true });
    await page.reload();
    await expect(page.getByRole("status").filter({ hasText: "No se pudo cargar el mapa base" })).toBeVisible({ timeout: 10000 });
  });

  test("refluye a 320 CSS px y respeta movimiento reducido", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Ir al contenido principal" });
    await expect(skipLink).toBeFocused();
    const mobileFocusOutline = await skipLink.evaluate((element) => getComputedStyle(element).outlineWidth);
    expect(parseFloat(mobileFocusOutline)).toBeGreaterThanOrEqual(3);

    for (const viewport of [
      { width: 320, height: 740 },
      { width: 390, height: 844 },
      { width: 740, height: 320 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
      }));
      expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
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

  test("no presenta violaciones automatizadas WCAG A/AA en las tres rutas", async ({ page }) => {
    for (const route of ["/", "/indicators/", "/sources/"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1, name: "BiT.INTELLIGENCE" })).toBeVisible();
      await page.addScriptTag({ content: axe.source });
      const violations = await page.evaluate(async () => {
        const runner = (window as unknown as {
          axe: {
            run: (context: Document, options: { runOnly: { type: "tag"; values: string[] } }) => Promise<{
              violations: Array<{ id: string; impact: string; help: string; nodes: Array<{ target: string[]; failureSummary?: string }> }>;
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
      expect(violations, `Violaciones en ${route}`).toEqual([]);
    }
  });
});

import { Page } from "@playwright/test";

export interface MockApiOptions {
  failFirstQuery?: boolean;
  failCatalog?: boolean;
  failSources?: boolean;
  recoverSourcesOnRetry?: boolean;
  emptySources?: boolean;
  failedIngestion?: boolean;
  emptyRegions?: boolean;
  failSuggestions?: boolean;
  failMapTiles?: boolean;
  queryDelayMs?: number;
  catalogDelayMs?: number;
}

const regionRecords = [
  { regionCode: "CBD_BEIRAMAR", regionName: "Centro", value: 0.82 },
  { regionCode: "ESTREITO", regionName: "Continente", value: 0.64 },
  { regionCode: "SC401", regionName: "Norte", value: 0.56 },
  { regionCode: "LAGOA", regionName: "Leste", value: 0.73 },
  { regionCode: "CAMPECHE", regionName: "Sur", value: 0.43 },
];

const sourceRecord = {
  sourceName: "Indicadores territoriales de prueba",
  fileName: "indicadores_test.csv",
  sourceType: "SOCIAL",
  description: "Registro controlado para verificar la interfaz.",
  confidenceLevel: "MEDIUM",
  periodStart: "MANHA",
  periodEnd: "NOITE",
  governanceType: "TEST",
  lastIngestionState: "COMPLETED",
  lastIngestionStartedAt: "2026-10-01T10:00:00Z",
  lastIngestionFinishedAt: "2026-10-01T10:05:00Z",
  rowsRead: 100,
  rowsInserted: 96,
  rowsRejected: 4,
  errorMessage: null,
};

const answer = {
  summary: "Respuesta de prueba para el análisis territorial.",
  explanation: "Respuesta determinista para verificar estados y accesibilidad.",
  data: [],
  regions: [
    {
      regionCode: "CBD_BEIRAMAR",
      regionName: "Centro Histórico",
      municipality: "Florianópolis",
      centerLat: -27.595,
      centerLng: -48.55,
    },
  ],
  sources: ["indicadores_test.csv"],
  warnings: [],
  suggestedVisualization: "MAP",
};

export async function mockApi(page: Page, options: MockApiOptions = {}) {
  let queryRequests = 0;
  let sourceRequests = 0;

  await page.route("**/data/catalog*", async (route) => {
    if (options.failCatalog) {
      await route.fulfill({ status: 503, json: { message: "No disponible" } });
      return;
    }
    if (options.catalogDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.catalogDelayMs));
    }
    await route.fulfill({
      json: {
        success: true,
        data: {
          regions: regionRecords.map(({ regionCode, regionName }) => ({
            regionCode,
            regionName,
            municipality: "Florianópolis",
          })),
          indicatorTypes: ["TRAINING", "EMPLOYABILITY", "MENTAL_HEALTH", "MENTORSHIP", "SOCIAL_EXPERIENCE"],
          periods: ["MANHA", "TARDE", "NOITE"],
          sources: options.emptySources ? [] : [{ name: "Indicadores de prueba", file: "indicadores_test.csv", sourceType: "SOCIAL" }],
        },
      },
    });
  });

  await page.route("**/maps/regions*", async (route) => {
    if (options.emptyRegions) {
      await route.fulfill({ json: { success: true, data: { regions: [] } } });
      return;
    }
    const regions = regionRecords.map(({ regionCode, regionName, value }) => ({
      regionCode,
      regionName,
      municipality: "Florianópolis",
      geoPoint: { lat: -27.595, lng: -48.55 },
      indicators: {
        populationConcentration: null,
        networkCoverage: { value: 0.8, unit: "INDEX", source: "cobertura_test.csv" },
        trainingPrograms: { value, unit: "RATIO", source: "indicadores_test.csv" },
      },
    }));
    await route.fulfill({ json: { success: true, data: { regions } } });
  });

  await page.route("**/data/sources*", async (route) => {
    sourceRequests += 1;
    if (options.failSources || (options.recoverSourcesOnRetry && sourceRequests <= 2)) {
      await route.fulfill({ status: 503, json: { message: "No disponible" } });
      return;
    }
    const source = options.failedIngestion
      ? { ...sourceRecord, lastIngestionState: "FAILED" as const, errorMessage: "Database error: relation unavailable" }
      : sourceRecord;
    await route.fulfill({ json: { success: true, data: { sources: options.emptySources ? [] : [source] } } });
  });

  await page.route("**/data/suggestions*", async (route) => {
    if (options.failSuggestions) {
      await route.fulfill({ status: 503, json: { message: "No disponible" } });
      return;
    }
    await route.fulfill({
      json: {
        success: true,
        data: ["¿Qué región tiene el valor más alto del indicador?", "¿Qué fuente informa este indicador?"],
      },
    });
  });

  await page.route("**/data/queries*", async (route) => {
    queryRequests += 1;
    if (options.failFirstQuery && queryRequests === 1) {
      await route.fulfill({ status: 503, json: { message: "No disponible" } });
      return;
    }
    if (options.queryDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.queryDelayMs));
    }
    await route.fulfill({ json: { success: true, data: answer } });
  });

  const transparentPixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l5sAAAAASUVORK5CYII=",
    "base64"
  );
  await page.route("**/tile.openstreetmap.org/**", async (route) => {
    if (options.failMapTiles) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "Tiles unavailable" });
      return;
    }
    await route.fulfill({ contentType: "image/png", body: transparentPixel });
  });
  await page.route("**/basemaps.cartocdn.com/**", async (route) => {
    if (options.failMapTiles) {
      await route.fulfill({ status: 503, contentType: "text/plain", body: "Tiles unavailable" });
      return;
    }
    await route.fulfill({ contentType: "image/png", body: transparentPixel });
  });
}

export const expectedAnswer = answer.summary;

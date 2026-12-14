# AppBiT — Frontend

_Panel de inteligencia territorial: datos públicos, preguntas en lenguaje natural, decisiones con evidencia._

[![Sitio en vivo](https://img.shields.io/badge/web-geoanalytics--dqf.pages.dev-1f6feb)](https://geoanalytics-dqf.pages.dev)
[![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=fff)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=fff)](https://tailwindcss.com)
[![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=fff)](https://playwright.dev)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=fff)](https://pnpm.io)

---

## Funcionalidades

- **Mapa interactivo** — datos agregados por región y municipio, sin exponer trayectorias individuales.
- **Indicadores y brechas** — formación, empleabilidad, mentoría y salud mental a nivel territorial.
- **Detalle regional** — contexto de los datos de cada zona.
- **Análisis con IA** — consultas en lenguaje natural con enlaces a las regiones y fuentes mencionadas.
- **Fuentes e ingesta** — origen, estado y última actualización de los datos.

## Secciones

Las rutas se mantienen en inglés y la interfaz continúa en español:

- `/overview` — resumen y accesos a las tareas principales. `/` abre esta sección.
- `/regions` — mapa y detalle regional.
- `/indicators` — filtros, gráfico y tabla comparativa.
- `/insights` — consultas y respuestas del análisis con IA.
- `/sources` — fuentes disponibles y estado de actualización.

Si todavía no hay datos, la interfaz lo indica por separado de los errores al consultarlos. Si una consulta con IA no está disponible, se conserva una opción para reintentar y se puede continuar desde el mapa o los indicadores.

---

## Empezando

### Requisitos

- Node.js ≥ 20
- pnpm

### Configuración

```bash
cp .env.example .env.local
```

| Variable | Descripción | Default |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | URL base de la API del backend | `http://localhost:8080` |

Ajustá `NEXT_PUBLIC_API_BASE_URL` si el backend corre en otro host o puerto.

> La clave de API de Gemini se configura en el **backend**, no en el frontend.

### Ejecución local

```bash
pnpm install
pnpm dev
```

La app corre por defecto en `http://localhost:3000` (configurable: `pnpm dev -p <puerto>`).

---

## Scripts

| Comando | Descripción |
|---|---|
| `pnpm dev` | Servidor de desarrollo en `http://localhost:3000` |
| `pnpm build` | Compilación de producción |
| `pnpm lint` | ESLint |
| `pnpm test:all` | Suite E2E de Playwright con datos simulados |
| `pnpm test:a11y` | Build estático y validación E2E de accesibilidad en Chromium |

---

Este panel consume la API de [AppBiT backend](../back/README.md).

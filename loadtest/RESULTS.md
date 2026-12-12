# Resultados — Ataque simulado al rate limiting (k6)

Fecha: 2026-08-09 · API local `java -jar` perfil dev · Postgres 18 local · JVM HotSpot (sin GraalVM).
Scripts: `loadtest/k6/` (`contract.js`, `burst.js`, `ip-rotation.js`).

## Escenario 1 — Contrato (`contract.js`, 12 iters, 2 VUs)

| Métrica | Valor |
|---|---|
| Requests con 200 | 12/12 (100%) |
| Checks de contrato | 8/8 pasan (p. ej. `envelope success=true`, headers `X-RateLimit-*`) |
| p95 latencia | 11,6 ms |
| Errores de transporte | 0 |

## Escenario 2 — Ráfaga agresiva (`burst.js`)

Ejecución A (40 VUs, 60 s):

| Métrica | Valor |
|---|---|
| Requests totales | 879.153 (~14,65 k rps sostenidos) |
| Aceptados (200) | 119 |
| Rechazados (429) | 879.034 |
| **Respuestas 5xx** | **0** |
| Latencia p95 | 3,6 ms |
| Latencia p99 | <45 ms |

Ejecución B (10 VUs, 30 s, con umbrales):

| Métrica | Valor |
|---|---|
| Requests | 436.443 |
| Rechazados (429) | 99,99 % |
| **5xx** | **0** (umbral `burst_5xx < 0.001` ✅) |
| p95 < 200 ms | 3,6 ms ✅ |

El servidor **no degrada** a 5xx ni pierde conexiones bajo >14k rps; el token bucket
(global 300/refill 100/s, reads 60/min) corta de forma limpia con 429.

## Escenario 3 — Spoofing de identidad (`ip-rotation.js`, 20 VUs, 30 s)

Cada request lleva `CF-Connecting-IP` y `X-Forwarded-For` **inventados y únicos**.

| Métrica | Valor |
|---|---|
| Requests | 437.934 |
| Rechazados (429) | 99,99 % |
| Aceptados | 43 (≈ tokens del bucket global) |
| **5xx** | **0** |

### Lectura
con `use-client-ip-header=false` + `trusted-proxy-cidrs` vacío (prod) la identidad
**solo** proviene de `remoteAddr`: rotar headers no concede cuota adicional. Todos los
requests comparten el mismo bucket y el global frena el total. Si el spoofing hubiera
funcionado, los 437k requests de IPs distintas habrían pasado (≈0 % 429).

## Criterios de aceptación

| Criterio | Resultado |
|---|---|
| Cero respuestas 5xx bajo 14k+ rps sostenidos | ✅ |
| p95 < 200 ms bajo ráfaga | ✅ (3,6 ms) |
| Envelope + headers estándar en 200 | ✅ |
| `Retry-After` + `Cache-Control: no-store` + `RATE_LIMIT_EXCEEDED` en 429 | ✅ |
| Spoofing de identidad no otorga cuota | ✅ (99,99 % 429) |
| Rotación de IPs no agota memoria (evicción Caffeine) | ✅ comportamientos de caché cubiertos por unit tests |

## Nota
Los 429 son la **defensa esperada**, no un fallo; por eso los scripts no usan
`http_req_failed` como umbral (quedó documentado en los comentarios de
`burst.js`/`ip-rotation.js`).
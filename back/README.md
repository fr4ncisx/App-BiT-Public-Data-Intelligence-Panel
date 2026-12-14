# App BiT GeoAnalytics Backend

App BiT addresses a public-decision data gap. The product consolidates
territorial evidence so institutions can identify where training,
employability, mentorship, mental health, and connectivity interventions are
most needed.

The backend for this MVP exposes stable contracts under `/api/v1`, stores raw
source CSV files in Backblaze B2 (an S3-compatible archive), persists queryable
aggregates in PostgreSQL, and returns evidence-based responses for maps,
sources, and natural language queries. The system must never expose individual
trajectories or personal mobility sequences.

## Problem

Public and social programs often lack a single, traceable view of territorial
need. Data may exist across mobility datasets, synthetic seeds, and
complementary sources, but decision-makers still need a way to answer questions
such as where connectivity gaps overlap with concentration, where employability
programs are weak, or where remote mental health support is limited by
infrastructure.

App Bit solves that problem by ingesting fixed datasets, pre-aggregating the
results, and exposing them through versioned APIs and a map-oriented product
experience.

## Technology stack

The backend target stack is Java 25, Maven 3.9+, Spring Boot 4.x, Spring MVC,
Spring Data JPA, PostgreSQL, Flyway, Jackson CSV, MapStruct, Spring AI,
OpenAPI/Swagger UI, JUnit 5, Mockito, Docker, Actuator, and an S3-compatible
client for Backblaze B2.

Backblaze B2 is the production object storage for fixed source CSV files.
MinIO is only a local S3-compatible replacement for development and tests.
PostgreSQL is the serving layer for catalog, maps, indicators, sources,
ingestion audit, and AI query evidence.

## Dataset and CSV strategy

The main dataset is Vísent CDRView. The MVP does not need every available CSV.
It uses a prioritized subset and defers the highest-volume or highest-risk
files until a controlled batch ingestion flow is ready.

Use this object layout in both Backblaze B2 and local MinIO:

```text
appbit-datasets/
  raw/
    visent-cdrview/
      antenas_flp.csv
      tensor_concentracao.csv
      tensor_fluxo_vias.csv
      trajetos_comuns.csv
      tensor_od.csv
      tensor_mobilidade.csv
      tensor_sequencias.csv
```

The ingestion catalog defines which fixed files are accepted. Public requests
must never read raw CSV files directly. CSV files must be processed by streaming
and controlled chunks, then persisted as aggregates and indicators in
PostgreSQL.

| File | Role in the MVP |
| --- | --- |
| `antenas_flp.csv` | Required. Source for antennas, coordinates, municipality, and cluster data. |
| `tensor_concentracao.csv` | Required. Source for concentration metrics and heat map data. |
| `tensor_fluxo_vias.csv` | Optional. Source for aggregated corridors and road-flow analysis. |
| `trajetos_comuns.csv` | Optional. Source for k-anonymized common trajectories when available. |
| `tensor_od.csv` | Alternative. Origin-destination matrix by cluster when `trajetos_comuns.csv` is not used. |
| `tensor_mobilidade.csv` | Deferred. High-volume file that must only run through controlled batch ingestion and pre-aggregation. |
| `tensor_sequencias.csv` | Deferred. Sequence-level file excluded from the public MVP because of privacy risk. |

## Complementary sources

The MVP also supports complementary and seed-based sources for social
indicators. These sources can represent training, employability, mentorship,
social experience, and mental health coverage when official territorial sources
are not yet integrated.

Every complementary source exposed by the API must remain traceable. The UI must
make clear whether a value comes from a public source, a seed dataset, a
complementary source, or an estimate.

## Architecture

The backend follows Hexagonal Architecture and Clean Architecture. Domain code
owns business rules and stays independent from frameworks, HTTP contracts,
persistence technologies, AI providers, object storage SDKs, and UUID
libraries.

The intended separation is:

- `domain`: entities, value objects, enums, and domain exceptions.
- `application`: use cases, input ports, output ports, and application DTOs.
- `infrastructure.adapter.in.rest`: controllers, API response envelope,
  request correlation, CORS, OpenAPI, and exception translation.
- `infrastructure.adapter.out.persistence`: JPA entities, repositories, and
  persistence mappers.
- `infrastructure.adapter.out.storage`: S3-compatible adapter for Backblaze B2
  and local MinIO.
- `infrastructure.identity`: UUIDv7 adapter for infrastructure-generated IDs.

The broader solution separates ingestion, API delivery, AI response generation,
and frontend consumption. The frontend must consume API contracts only and must
never depend on CSV internals.

## Environment variables

Copy `.env.example` to `.env` for local development. Keep real production
secrets in deployment secret storage, not in Git.

The backend uses these variables:

| Variable | Purpose |
| --- | --- |
| `JAVA_TOOL_OPTIONS` | JVM memory and runtime tuning. |
| `SERVER_PORT` | Main HTTP API port. |
| `MANAGEMENT_SERVER_PORT` | Actuator management port. |
| `APPBIT_API_CORS_ALLOWED_ORIGINS` | Allowed frontend origin. The current validator accepts a single origin; comma-separated values are rejected. |
| `SPRING_AI_GOOGLE_GENAI_API_KEY` | Google GenAI API key for Spring AI. |
| `SPRING_AI_GOOGLE_GENAI_CHAT_MODEL` | Google GenAI chat model. |
| `SPRING_DATASOURCE_URL` | PostgreSQL JDBC URL. |
| `SPRING_DATASOURCE_USERNAME` | PostgreSQL username. |
| `SPRING_DATASOURCE_PASSWORD` | PostgreSQL password. |
| `APPBIT_STORAGE_R2_ENDPOINT` | S3-compatible endpoint for Backblaze B2 or MinIO. |
| `APPBIT_STORAGE_R2_ACCESS_KEY_ID` | Storage access key. |
| `APPBIT_STORAGE_R2_SECRET_ACCESS_KEY` | Storage secret key. |
| `APPBIT_STORAGE_R2_BUCKET_NAME` | Bucket that stores fixed source CSV files. |
| `APPBIT_STORAGE_R2_REGION` | Storage region. For Backblaze B2 use the bucket region (e.g. `us-west-002`); `auto` is the R2 legacy default. |
| `APPBIT_STORAGE_R2_CSV_PREFIX` | Prefix for fixed source CSV files. |
| `APPBIT_INGESTION_ENABLED` | Master switch for startup CSV ingestion. Default `true`. |
| `APPBIT_INGESTION_BATCH_SIZE` | Rows per insert batch; must be `>= 1`. Default `500`. |
| `APPBIT_INGESTION_FAIL_FAST` | `true` aborts startup on first ingestion failure; `false` logs and continues. Default `true`. |
| `APPBIT_INGESTION_SKIP_FILES` | Comma-separated files expected to have no ingest service; skipped silently (DEBUG) instead of WARN. Defaults to the catalog entries without a service. |
| `APPBIT_INGESTION_RETRY_MAX_ATTEMPTS` | Max ingestion attempts per file before failing. |
| `APPBIT_INGESTION_RETRY_BASE_DELAY_MS` | Base retry backoff in ms; real delay = base × attempt. |
| `APPBIT_API_RATE_LIMIT_ENABLED` | Master switch for HTTP rate limiting. Default `true`. |
| `APPBIT_API_RATE_LIMIT_USE_CLIENT_IP_HEADER` | `true` trusts the edge-set client IP header (Render/Cloudflare). Default `false`; set `true` in production. |
| `APPBIT_API_RATE_LIMIT_CLIENT_IP_HEADER` | Header resolved at the edge with the real client IP. Default `CF-Connecting-IP`. |
| `APPBIT_API_RATE_LIMIT_TRUSTED_PROXY_CIDRS` | Comma-separated CIDRs of proxies allowed to inject `X-Forwarded-For`. Empty by default (never trust spoofable headers). |
| `APPBIT_AI_MAX_CONCURRENT` | Max in-flight LLM queries (concurrency bulkhead). Default `4`. |

Local MinIO can use `http://localhost:9000` as the storage endpoint.
Production values must point to the Backblaze B2 endpoint and credentials.

> The `APPBIT_STORAGE_R2_*` variable names are inherited from the original
> adapter naming and are still used to target the S3-compatible API of Backblaze
> B2 (and MinIO locally).

> The official MinIO community images are no longer published. The local compose
> files pin `pgsty/minio` and `pgsty/mc` as public mirrors. Pin versions and
> review their supply chain before using them outside local development.

## Local execution

You need Java 25, Docker, and access to a PostgreSQL database. The local compose
file starts MinIO only; it does not start PostgreSQL because developers can use
their own local database. For the full stack (PostgreSQL + MinIO + backend +
frontend), use the root `compose.yml`.

1. Create your local `.env` from `.env.example`.
2. Ensure PostgreSQL is reachable through `SPRING_DATASOURCE_URL`. If the
   bucket is empty or points to B2, keep `APPBIT_INGESTION_ENABLED=false`:
   with `APPBIT_INGESTION_FAIL_FAST=true`, missing CSV files abort startup.
3. Start local object storage. The stack uses local-only credentials by default
   (`MINIO_ROOT_USER=appbit_minio_admin`,
   `MINIO_ROOT_PASSWORD=appbit_minio_admin_password`,
   `MINIO_BUCKET=appbit-datasets`). Override them with environment variables if
   needed:

```powershell
docker compose -f compose.yaml up -d
```

4. If the backend runs on the host, point it to the same local storage values in
   `back/.env`:

```dotenv
APPBIT_STORAGE_R2_ENDPOINT=http://localhost:9000
APPBIT_STORAGE_R2_ACCESS_KEY_ID=appbit_minio_admin
APPBIT_STORAGE_R2_SECRET_ACCESS_KEY=appbit_minio_admin_password
APPBIT_STORAGE_R2_BUCKET_NAME=appbit-datasets
```

5. Validate the storage configuration:

```powershell
docker compose -f compose.yaml config --quiet
docker compose -f compose.yaml ps
```

6. Run tests:

```powershell
.\mvnw.cmd -q test
```

7. Start the backend:

```powershell
.\mvnw.cmd spring-boot:run
```

When the application is running, the technical health endpoint is:

```text
http://localhost:9090/actuator/health
```

Swagger UI is exposed by SpringDoc in local environments when enabled by the
running profile.

## Endpoints

Public API routes must be versioned, resource-oriented, and exposed under
`/api/v1`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/data/catalog` | Return available regions, indicators, services, and periods. |
| `GET` | `/api/v1/maps/regions` | Return aggregated territorial map data. |
| `POST` | `/api/v1/data/queries` | Answer natural language questions using calculated evidence. |
| `GET` | `/api/v1/data/sources` | Return data sources and ingestion results. |
| `GET` | `/api/v1/maps/flows` | Return aggregated mobility corridors when available. |
| `GET` | `/actuator/health` | Return technical health status. |

`POST /api/v1/data/queries` receives a natural language query plus optional
filters such as `regionCode`, `indicatorType`, and `period`. The response must
include a conclusion, explanation, evidence, involved regions, sources,
warnings, and suggested visualization.

`GET /api/v1/maps/regions` returns aggregated regional data for map rendering,
including coordinates, concentration, connectivity, social indicators, and
warnings when evidence is estimated or incomplete.

## API response model

Every public controller response must use the standard envelope.

Success example:

```json
{
  "success": true,
  "code": "MAP_REGIONS_RETRIEVED",
  "message": "Map regions retrieved successfully.",
  "data": {},
  "meta": {
    "requestId": "018fd74c-9f13-7cc2-b4d8-3fcb0c25d002",
    "timestamp": "2026-06-20T18:30:00Z",
    "apiVersion": "v1"
  },
  "errors": []
}
```

Error example:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed.",
  "data": null,
  "meta": {
    "requestId": "018fd74c-9f13-7cc2-b4d8-3fcb0c25d003",
    "timestamp": "2026-06-20T18:30:00Z",
    "apiVersion": "v1"
  },
  "errors": [
    {
      "field": "query",
      "code": "REQUIRED",
      "message": "Query is required."
    }
  ]
}
```

`RequestId`, API version, response timestamps, `ApiResponse`, and
`ApiResponseCode` belong to the REST boundary. They must not be modeled as
domain value objects or used inside business rules.

## Backblaze B2 and local MinIO

Backblaze B2 is the production source-file archive. MinIO is the local
replacement for Backblaze B2 and exists only to support development and tests
without external object-storage calls.

Production storage values follow this shape:

```env
APPBIT_STORAGE_R2_ENDPOINT=https://s3.<region>.backblazeb2.com
APPBIT_STORAGE_R2_ACCESS_KEY_ID=<b2-access-key-id>
APPBIT_STORAGE_R2_SECRET_ACCESS_KEY=<b2-secret-access-key>
APPBIT_STORAGE_R2_BUCKET_NAME=appbit-datasets
APPBIT_STORAGE_R2_REGION=<bucket-region>
APPBIT_STORAGE_R2_CSV_PREFIX=raw/visent-cdrview
```

The local compose file uses two services:

- `appbit-minio`: the storage server.
- `appbit-minio-init`: a short-lived initializer that creates the bucket, the
  `raw/visent-cdrview/` prefix, and mirrors every file in the repository-root
  `csv/` directory into it.

Put the local CSV dumps in `csv/` at the repository root; the next start of the
compose stack uploads them automatically to:

```text
appbit-datasets/raw/visent-cdrview/
```

The mirror is incremental and additive: it copies new or changed files, skips
unchanged ones, and never deletes objects that are absent locally. For manual
uploads of files larger than 1 GB, prefer a client upload. Keep object names
unchanged because ingestion rules depend on the fixed source file names.

Technical notes live in `docs/`. The `back/docs/`, root `docs/`, and `csv/`
directories are git-ignored: `csv/` holds the multi-gigabyte source data and
`docs/*.png` screenshots may contain credentials.

## Technical decisions

Large files must be processed by streaming and chunked ingestion. The backend
must never load a full large CSV into memory, and no public endpoint may open a
CSV file from Backblaze B2 or MinIO during request handling.

Backblaze B2 stores raw source files. PostgreSQL stores metadata, ingestion
runs, aggregates, indicators, and queryable evidence. AI responses must be
built from prepared evidence generated by application use cases, not by free
access to raw storage or direct unrestricted database exploration.

## Rate limiting

The API protects every GET/POST endpoint under `/api/v1` with a
token-bucket rate limiter (Bucket4j) plus a concurrency bulkhead for the
Generative AI path. Three layers apply per request:

| Layer | Scope | Default per client |
| --- | --- | --- |
| AI (LLM) | `POST /api/v1/data/queries` | 20 requests/min, burst 20 |
| Reads | All other `GET /api/v1/**` | 60 requests/min, burst 60 |
| Global safety net | Every `/api/v1/**` request | 300 requests, refill 100/s |

Limit violations return `429 Too Many Requests` and the standardized
`ApiResponse` envelope together with `Retry-After` and `X-RateLimit-*`
headers. When the LLM bulkhead is saturated (`appbit.ai.max-concurrent`), the
API returns `503 Service Unavailable` with `AI_CAPACITY_EXHAUSTED` and a short
`Retry-After`. Rejections are counted in Prometheus as
`api.ratelimit.rejections{scope=ai|reads|global|ai-concurrency}`.

Client identity is resolved from the edge header configured in
`appbit.api.rate-limit.client-ip-header` (`CF-Connecting-IP`, set by Cloudflare
and not spoofable by clients) when `use-client-ip-header` is enabled. The
spoofable `X-Forwarded-For` header is honored only when the immediate peer is
listed in `trusted-proxy-cidrs`; otherwise the socket address is used.

Limits are enforced per application instance (in-memory Bucket4j buckets with a
bounded Caffeine cache, max 10k clients evicted after 24h). Deployments with
more than one instance should switch the rate limit store to a distributed
backend (e.g. Bucket4j over Redis) keeping the same filter contract.

## Privacy

The MVP exposes aggregated and traceable territorial evidence only. It must not
expose individual trajectories, personal mobility sequences, or inferred
personal behavior.

Mobility and connectivity data must be pre-aggregated before they reach public
API responses. Any optional mobility file used in the MVP must respect the same
aggregation and anonymization boundary.

## Limitations

The MVP does not provide free-form analytics over arbitrary CSV uploads. It only
supports the fixed, cataloged source files defined for the project.

The MVP also does not expose raw mobility sequences, does not serve CSV data
directly from object storage, and may defer some flow-oriented capabilities when
optional files are unavailable or too large for the current ingestion stage.

## Demo queries

Use these queries to demonstrate the intended product behavior:

- `Which regions show high population concentration but weak training coverage?`
- `Where is employability lagging behind territorial potential?`
- `Which areas need better connectivity before remote mental health programs can work?`
- `What sources support the concentration indicators for this region?`

A correct response must include a concise conclusion, supporting evidence,
regions involved, sources, warnings, and a suggested visualization.

## Build and developer checks

Build the application jar with:

```powershell
.\mvnw.cmd -q -DskipTests package
```

Build the runtime image with:

```powershell
docker build -t appbit-geoanalytics-api .
```

Run these checks before handing off backend changes:

```powershell
.\mvnw.cmd -q test
docker compose -f compose.yaml config --quiet
```

Full quality gate (unit + integration tests, unused-import check, coverage report):

```powershell
.\mvnw.cmd -q verify
```

The coverage report is generated at `target/site/jacoco/index.html`.

Live tests (real Gemini API calls) are excluded from the default test run.
Run them manually with a configured `SPRING_AI_GOOGLE_GENAI_API_KEY`:

```powershell
.\mvnw.cmd -q test -Dgroups=live "-Dexcluded.groups="
```

GitHub Actions runs `mvn verify` on every pull request to `main`/`develop`
(`back-ci-cd.yml`) and the storage integration tests against a MinIO service
container (`back-storage-tests.yml`).

For Flyway or SQL changes, validate against PostgreSQL. The default test profile
uses H2 and does not replace PostgreSQL migration testing.

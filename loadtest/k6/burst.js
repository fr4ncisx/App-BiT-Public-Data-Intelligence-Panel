// burst.js — Ráfaga agresiva contra la API pública (≥300 rps sostenidos, 60 s).
// Objetivo: con el bucket global (100 tokens/s de refill) la mayoría de requests
// deben ser cortados con 429 (no 5xx, no errores de conexión, latencia acotada).
import http from 'k6/http';
import { Rate } from 'k6/metrics';

const BASE = __ENV.API_BASE || 'http://127.0.0.1:8080';
const end = Date.now() + 60000;

const rejected = new Rate('burst_rejected');
const accepted = new Rate('burst_accepted');
const serverErrors = new Rate('burst_5xx');

export const options = {
    vus: 40,
    duration: '60s',
    thresholds: {
        // Garantías: cero 5xx bajo ráfaga (los 429 son la defensa esperada y NO
        // cuentan como fallo; por eso no se usa http_req_failed aquí)
        'burst_5xx': ['rate<0.001'],
        // El servidor no debe tardar más de 200ms p95 en responder (429 incluidos)
        http_req_duration: ['p(95)<200'],
    },
};

export default function () {
    const res = http.get(`${BASE}/api/v1/data/catalog`, { tags: { script: 'burst' } });

    if (res.status === 429 || res.status === 503) rejected.add(1);
    else accepted.add(1);

    if (res.status >= 500) serverErrors.add(1);
}
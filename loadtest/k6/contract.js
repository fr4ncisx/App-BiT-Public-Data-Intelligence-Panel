// contract.js — Verifica el contrato del rate limiting: envelope, headers, retry-after.
// Restricción vía umbrales: ningún 5xx ni errores de conexión en tráfico de baja tasa.
import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE = __ENV.API_BASE || 'http://127.0.0.1:8080';
const successful = new Rate('contract_successful');
const rejectionTrend = new Trend('contract_rejection_ms');

export const options = {
    vus: 2,
    iterations: 12,
    thresholds: {
        http_req_failed: ['rate<0.01'],
        'contract_successful': ['rate>0.9'],
    },
};

function header(res, name) {
    const lower = name.toLowerCase();
    for (const key of Object.keys(res.headers)) {
        if (key.toLowerCase() === lower) return res.headers[key];
    }
    return undefined;
}

export default function () {
    const res = http.get(`${BASE}/api/v1/data/catalog`, { tags: { script: 'contract' } });

    if (res.status === 200) {
        successful.add(1);
        check(res, {
            'envelope success=true': (r) => r.json('success') === true,
            'code present': (r) => typeof r.json('code') === 'string',
            'x-ratelimit-limit presente': (r) => header(r, 'X-RateLimit-Limit') !== undefined,
            'x-ratelimit-remaining presente': (r) => header(r, 'X-RateLimit-Remaining') !== undefined,
        });
    } else if (res.status === 429) {
        successful.add(0);
        rejectionTrend.add(res.timings.duration);
        check(res, {
            '429 con retry-after numerico': (r) => Number(header(r, 'Retry-After')) > 0,
            '429 envelope code RATE_LIMIT_EXCEEDED': (r) => r.json('code') === 'RATE_LIMIT_EXCEEDED',
            '429 cache-control no-store': (r) => (header(r, 'Cache-Control') || '').toLowerCase() === 'no-store',
        });
    } else {
        successful.add(0);
        check(res, {
            ['sin 5xx (status=' + res.status + ')']: () => res.status < 500,
        });
    }
}
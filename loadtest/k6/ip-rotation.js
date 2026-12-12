// ip-rotation.js — Ataque de spoofing: cada request lleva headers CF-Connecting-IP
// y X-Forwarded-For inventados (IPs rotadas al azar).
//
// Defensa esperada: con use-client-ip-header=false y trusted-proxy-cidrs vacío la
// identidad SIEMPRE es remoteAddr (127.0.0.1), así que todas las VUs comparten el
// mismo bucket global. El resultado muestra que rotar headers NO otorga mas cuota:
// la mayoría termina en 429 pese a las IPs distintas.
//
// Reporte manual en RESULTS.md.
import http from 'k6/http';
import { Rate } from 'k6/metrics';

const BASE = __ENV.API_BASE || 'http://127.0.0.1:8080';

const spoofedAccepted = new Rate('spoof_accepted');
const spoofedRejected = new Rate('spoof_rejected');

export const options = {
    vus: 24,
    duration: '30s',
};

function randomIp() {
    const octet = () => Math.floor(Math.random() * 255);
    return `${octet()}.${octet()}.${octet()}.${octet()}`;
}

export default function () {
    const forgedIp = randomIp();
    const res = http.get(`${BASE}/api/v1/data/catalog`, {
        headers: {
            'CF-Connecting-IP': forgedIp,
            'X-Forwarded-For': `${randomIp()}, ${randomIp()}`,
        },
        tags: { script: 'ip-rotation' },
    });

    if (res.status === 429) spoofedRejected.add(1);
    else spoofedAccepted.add(1);
}
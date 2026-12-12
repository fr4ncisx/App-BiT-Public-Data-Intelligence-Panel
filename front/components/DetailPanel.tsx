"use client";

import React from "react";
import { MapPin } from "lucide-react";
import {
  formatIndicatorValue,
  INDICATOR_LABELS,
  IndicatorType,
  Region,
} from "../lib/api";

interface DetailProps {
  region: Region | null;
  activeIndicator: string;
  activePeriod: string;
}

const PERIOD_LABELS: Record<string, string> = {
  MANHA: "Mañana",
  TARDE: "Tarde",
  NOITE: "Noche",
  MADRUGADA: "Madrugada",
};

export default function DetailPanel({ region, activeIndicator, activePeriod }: DetailProps) {
  if (!region) {
    return (
      <section
        aria-labelledby="region-detail-title"
        className="bg-[#0b0c10] border border-white/10 rounded-sm p-4 lg:p-6 shadow-2xl flex flex-col justify-center items-center h-full min-h-[280px] lg:min-h-[460px] text-center font-mono"
      >
        <MapPin aria-hidden="true" className="w-12 h-12 text-emerald-400 mb-5" />
        <h2 id="region-detail-title" className="text-sm font-bold text-white uppercase tracking-widest">
          Detalle regional
        </h2>
        <p className="text-sm text-white/70 max-w-[240px] mt-3 leading-relaxed">
          Elegí una región en la lista o en el mapa para consultar el valor informado.
        </p>
      </section>
    );
  }

  const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;
  const periodLabel = PERIOD_LABELS[activePeriod] ?? activePeriod;

  return (
    <section
      aria-labelledby="region-detail-title"
      className="bg-[#0b0c10] border border-white/10 rounded-sm p-4 lg:p-6 shadow-2xl flex flex-col h-full min-h-[280px] lg:min-h-[460px] justify-between relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"
      />

      <div className="space-y-5 relative z-10">
        <div className="border-b border-white/10 pb-4">
          <span className="text-xs font-mono text-emerald-300 uppercase tracking-widest font-bold">
            Detalle regional
          </span>
          <h2 id="region-detail-title" className="text-lg font-bold text-white uppercase tracking-wider font-mono mt-1">
            {region.name || region.regionName || "Sin nombre"}
          </h2>
        </div>

        <dl className="space-y-4">
          <div>
            <dt className="text-xs font-mono text-white/70 uppercase tracking-widest">{indicatorLabel}</dt>
            <dd className="text-2xl font-semibold tracking-tight text-white mt-1">
              {formatIndicatorValue(region.indicatorValue, region.indicatorUnit)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-mono text-white/70 uppercase tracking-widest">Franja horaria</dt>
            <dd className="text-sm text-white mt-1">{periodLabel}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono text-white/70 uppercase tracking-widest">Registros agrupados</dt>
            <dd className="text-sm text-white mt-1">{region.aggregatedSubregionCount}</dd>
          </div>
          <div>
            <dt className="text-xs font-mono text-white/70 uppercase tracking-widest">Fuente informada</dt>
            <dd className="text-sm text-white/90 mt-1 break-words">
              {region.indicatorSources.length > 0
                ? region.indicatorSources.join(", ")
                : "No declarada por el servicio"}
            </dd>
          </div>
        </dl>
      </div>

      <p className="relative z-10 border-t border-white/10 pt-4 mt-6 text-xs text-white/70 leading-relaxed">
        {region.indicatorValue === null
          ? "El servicio no informó valores compatibles para esta región, dimensión y período."
          : "El valor es el promedio simple de los registros disponibles en esta región; se conserva la unidad informada por el servicio."}
      </p>
    </section>
  );
}

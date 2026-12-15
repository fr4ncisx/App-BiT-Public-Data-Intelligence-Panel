"use client";

import React from "react";
import { INDICATOR_LABELS, IndicatorType } from "../lib/api";

const PERIOD_LABELS: Record<string, string> = {
  MANHA: "Mañana (06–12 h)",
  TARDE: "Tarde (12–18 h)",
  NOITE: "Noche (18–00 h)",
  MADRUGADA: "Madrugada (00–06 h)",
};

interface ContextControlsProps {
  indicatorTypes: IndicatorType[];
  periods: string[];
  activeIndicator: string;
  activePeriod: string;
  onSelectIndicator: (ind: string) => void;
  onSelectPeriod: (period: string) => void;
}

export default function ContextControls({
  indicatorTypes,
  periods,
  activeIndicator,
  activePeriod,
  onSelectIndicator,
  onSelectPeriod,
}: ContextControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-start lg:justify-end gap-4 text-xs" role="group" aria-label="Contexto territorial">
      <div className="flex items-center gap-2 min-w-0 max-w-full">
        <label htmlFor="filter-indicator" className="text-white/65 font-sans">
          Dimensión
        </label>
        <select
          id="filter-indicator"
          aria-label="Dimensión de análisis"
          value={activeIndicator}
          onChange={(e) => onSelectIndicator(e.target.value)}
          className="min-h-8 max-w-full bg-[#0b0c10] border border-white/15 hover:border-white/35 focus:border-emerald-400 text-xs text-white/90 rounded-sm px-2.5 py-1 font-sans cursor-pointer"
        >
          {indicatorTypes.map((ind) => (
            <option key={ind} value={ind} className="bg-[#0b0c10] text-white">
              {INDICATOR_LABELS[ind] ?? ind}
            </option>
          ))}
        </select>
      </div>

      {periods.length > 0 && (
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <label htmlFor="filter-period" className="text-white/65 font-sans">
            Franja
          </label>
          <select
            id="filter-period"
            aria-label="Franja horaria"
            value={activePeriod}
            onChange={(e) => onSelectPeriod(e.target.value)}
            className="min-h-8 max-w-full bg-[#0b0c10] border border-white/15 hover:border-white/35 focus:border-emerald-400 text-xs text-white/90 rounded-sm px-2.5 py-1 font-sans cursor-pointer"
          >
            {periods.map((p) => (
              <option key={p} value={p} className="bg-[#0b0c10] text-white">
                {PERIOD_LABELS[p] ?? p}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

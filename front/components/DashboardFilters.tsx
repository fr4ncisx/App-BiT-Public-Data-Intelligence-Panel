"use client";

import React from "react";
import { Moon, Sun, Sunset } from "lucide-react";
import { Catalog, INDICATOR_LABELS, IndicatorType } from "../lib/api";

interface DashboardFiltersProps {
  catalog: Catalog;
  activeIndicator: IndicatorType | "";
  activePeriod: string;
  onIndicatorChange: (indicator: IndicatorType) => void;
  onPeriodChange: (period: string) => void;
}

// ── Period helper ─────────────────────────────────────────────────────────────
const periodMeta: Record<string, { label: string; range: string; Icon: React.ComponentType<{ className?: string }> }> = {
  MANHA: { label: "Mañana", range: "06–12 h", Icon: Sun },
  TARDE: { label: "Tarde", range: "12–18 h", Icon: Sunset },
  NOITE: { label: "Noche", range: "18–00 h", Icon: Moon },
  MADRUGADA: { label: "Madrugada", range: "00–06 h", Icon: Moon },
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function DashboardFilters({
  catalog,
  activeIndicator,
  activePeriod,
  onIndicatorChange,
  onPeriodChange,
}: DashboardFiltersProps) {
  return (
    <section aria-labelledby="analysis-filters-title" className="rounded-sm border border-white/10 bg-[#0b0c10] p-4">
      <h2 id="analysis-filters-title" className="mb-4 border-b border-white/10 pb-3 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">
        Filtros de análisis
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-medium text-white/80">Dimensión</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Dimensión de análisis">
            {catalog.indicatorTypes.map((indicator) => (
              <button
                type="button"
                key={indicator}
                aria-pressed={activeIndicator === indicator}
                onClick={() => onIndicatorChange(indicator)}
                className={`min-h-11 rounded-sm border px-3 py-2 text-left text-sm transition-colors ${activeIndicator === indicator ? "border-emerald-300 bg-emerald-300 text-black" : "border-white/25 bg-transparent text-white hover:border-white/60"}`}
              >
                {INDICATOR_LABELS[indicator] ?? indicator}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium text-white/80">Franja horaria</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Franja horaria">
            {catalog.periods.map((period) => {
              const meta = periodMeta[period];
              const Icon = meta?.Icon;
              const selected = activePeriod === period;
              return (
                <button
                  type="button"
                  key={period}
                  aria-pressed={selected}
                  onClick={() => onPeriodChange(period)}
                  className={`flex min-h-11 items-center gap-2 rounded-sm border px-3 py-2 text-sm transition-colors ${selected ? "border-white/50 bg-white/10 text-white" : "border-white/20 bg-transparent text-white/75 hover:border-white/50"}`}
                >
                  {Icon && <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />}
                  <span className="flex flex-col items-start leading-tight">
                    <span>{meta?.label ?? period}</span>
                    {meta?.range && <span className="text-xs text-white/70">{meta.range}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

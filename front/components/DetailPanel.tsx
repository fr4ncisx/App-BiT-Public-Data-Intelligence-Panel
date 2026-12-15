"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";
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
  onClose: () => void;
}

const PERIOD_LABELS: Record<string, string> = {
  MANHA: "Mañana",
  TARDE: "Tarde",
  NOITE: "Noche",
  MADRUGADA: "Madrugada",
};

export default function DetailPanel({ region, activeIndicator, activePeriod, onClose }: DetailProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!region) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [region, onClose]);

  if (!region) {
    return null;
  }

  const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;
  const periodLabel = PERIOD_LABELS[activePeriod] ?? activePeriod;
  const isSocialEstimated = ["TRAINING", "EMPLOYABILITY", "MENTAL_HEALTH", "MENTORSHIP", "SOCIAL_EXPERIENCE"].includes(activeIndicator);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/70 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="region-detail-title"
        className="relative z-10 bg-[#0b0c10] border-l border-white/15 w-full max-w-md h-full p-6 flex flex-col justify-between overflow-y-auto text-white"
      >
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <span className="text-xs font-sans text-emerald-300 font-semibold">
                Detalle regional
              </span>
              <h2 id="region-detail-title" className="text-xl font-bold text-white mt-1 font-sans">
                {region.name || region.regionName || "Sin nombre"}
              </h2>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle regional"
              className="min-h-10 min-w-10 flex items-center justify-center rounded-sm border border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="space-y-5">
            <div>
              <dt className="text-xs font-sans text-white/70">{indicatorLabel}</dt>
              <dd className="text-3xl font-semibold tracking-tight text-white mt-1 font-mono tabular-nums">
                {formatIndicatorValue(region.indicatorValue, region.indicatorUnit)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-sans text-white/70">Franja horaria</dt>
              <dd className="text-sm font-medium text-white mt-1">{periodLabel}</dd>
            </div>
            <div>
              <dt className="text-xs font-sans text-white/70">Registros agrupados</dt>
              <dd className="text-sm font-medium text-white mt-1 font-mono tabular-nums">{region.aggregatedSubregionCount}</dd>
            </div>
            <div>
              <dt className="text-xs font-sans text-white/70">Naturaleza del indicador</dt>
              <dd className="text-sm text-white/90 mt-1">
                {isSocialEstimated ? "Estimación territorial comparativa" : "Medición agregada"}
              </dd>
            </div>
          </dl>
        </div>

        <p className="border-t border-white/10 pt-4 mt-6 text-xs text-white/70 leading-relaxed">
          {region.indicatorValue === null
            ? "El servicio no informó valores compatibles para esta región, dimensión y período."
            : "El valor es el promedio simple de los registros disponibles en esta región; se conserva la unidad informada por el servicio."}
        </p>
      </section>
    </div>
  );
}

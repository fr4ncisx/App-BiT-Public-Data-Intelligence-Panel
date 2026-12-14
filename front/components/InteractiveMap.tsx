"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Region, INDICATOR_LABELS, IndicatorType } from "../lib/api";
import { Map as MapIcon, Sparkles } from "lucide-react";

const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-live="polite" className="w-full h-full bg-[#0c0d12] flex flex-col items-center justify-center gap-4">
      <div aria-hidden="true" className="w-8 h-8 rounded-full border border-emerald-300/50" />
      <span className="text-sm font-mono text-white/75 uppercase tracking-widest">
        Inicializando mapa…
      </span>
    </div>
  ),
});

const EMPTY_AI_REGIONS: string[] = [];

interface MapProps {
  regions: Region[];
  selectedRegion: Region | null;
  onSelectRegion: (region: Region) => void;
  activeIndicator: string;
  aiHighlightedRegions?: string[];
}

export default function InteractiveMap({
  regions,
  selectedRegion,
  onSelectRegion,
  activeIndicator,
  aiHighlightedRegions = EMPTY_AI_REGIONS,
}: MapProps) {
  const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;

  return (
    <section aria-labelledby="regional-map-title" className="relative flex h-auto min-w-0 flex-col rounded-sm border border-white/10 bg-[#0b0c10] shadow-2xl lg:h-full">
      <div aria-hidden="true" className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-emerald-400/40 pointer-events-none z-10" />
      <div aria-hidden="true" className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-emerald-400/40 pointer-events-none z-10" />
      <div aria-hidden="true" className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-emerald-400/40 pointer-events-none z-10" />
      <div aria-hidden="true" className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-emerald-400/40 pointer-events-none z-10" />

      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-white/15 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <MapIcon aria-hidden="true" className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <h2 id="regional-map-title" className="text-sm font-bold text-white uppercase tracking-wider font-mono">
            Mapa de regiones
          </h2>
        </div>
        <span className="text-xs text-emerald-300 font-mono font-semibold bg-emerald-400/8 border border-emerald-400/30 px-2.5 py-1 rounded-sm uppercase tracking-wider">
          {indicatorLabel}
        </span>
      </div>

      {aiHighlightedRegions.length > 0 && (
        <div role="status" aria-live="polite" className="mx-4 mt-3 bg-emerald-500/5 border border-emerald-500/25 px-3 py-2 rounded-sm flex items-start gap-2 flex-shrink-0">
          <Sparkles aria-hidden="true" className="w-4 h-4 text-emerald-300 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-white/90 min-w-0">
            Zonas destacadas por el análisis: {aiHighlightedRegions.map((id) => regions.find((region) => region.id === id)?.name ?? id).join(", ")}.
          </p>
        </div>
      )}

      <div className="relative h-[320px] min-h-[320px] flex-none overflow-hidden lg:h-auto lg:min-h-[320px] lg:flex-1">
        <MapComponent
          regions={regions}
          selectedRegion={selectedRegion}
          activeIndicator={activeIndicator}
          onSelectRegion={onSelectRegion}
          aiHighlightedRegions={aiHighlightedRegions}
        />
      </div>

      <fieldset className="min-w-0 px-4 py-3 border-t border-white/15 flex-shrink-0">
        <legend className="px-1 text-sm font-semibold text-white">Elegí una región</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Seleccionar región del mapa">
          {regions.map((region) => {
            const isSelected = selectedRegion?.id === region.id;
            return (
              <button
                type="button"
                key={region.id}
                aria-pressed={isSelected}
                onClick={() => onSelectRegion(region)}
                className={`min-h-11 rounded-sm border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none ${
                  isSelected
                    ? "bg-emerald-400 text-[#06110d] border-emerald-300"
                    : "bg-transparent text-white border-white/30 hover:border-white/70 hover:bg-white/5"
                }`}
              >
                {region.name || region.regionName || "Sin nombre"}
                {isSelected && <span className="sr-only">, seleccionada</span>}
              </button>
            );
          })}
          {regions.length === 0 && <p className="text-sm text-white/80">No hay zonas disponibles para esta selección.</p>}
        </div>
      </fieldset>

      <div className="px-5 py-3 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 flex-shrink-0 text-sm text-white/90">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-3 h-3 rounded-full bg-emerald-400" />
          Región seleccionada
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-3 h-3 rounded-full border-2 border-amber-300" />
          Región destacada por IA
        </span>
      </div>
    </section>
  );
}

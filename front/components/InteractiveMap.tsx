"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Region } from "../lib/api";
import { Map as MapIcon, Sparkles } from "lucide-react";

const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-live="polite" className="w-full h-full bg-[#0c0d12] flex flex-col items-center justify-center gap-3">
      <div aria-hidden="true" className="w-9 h-9 border-2 border-white/15 border-t-emerald-400 rounded-full animate-spin" />
      <span className="text-sm font-sans text-white/75">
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
  aiSearchQuery?: string;
}

export default function InteractiveMap({
  regions,
  selectedRegion,
  onSelectRegion,
  activeIndicator,
  aiHighlightedRegions = EMPTY_AI_REGIONS,
  aiSearchQuery = "",
}: MapProps) {
  return (
    <section aria-labelledby="regional-map-title" className="bg-[#0b0c10] border border-white/10 rounded-sm flex flex-col h-full min-h-[460px] overflow-hidden">
      <div className="px-5 py-3 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2">
          <MapIcon aria-hidden="true" className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <h3 id="regional-map-title" className="text-sm font-semibold text-white font-sans">
            Mapa de regiones
          </h3>
        </div>
        <p className="text-xs text-white/65 mt-0.5 font-sans leading-relaxed">
          Cada círculo muestra una región de Florianópolis. Hacé clic en el mapa o elegí una zona debajo para abrir su ficha con el valor, período y tipo de medición.
        </p>
      </div>

      {aiHighlightedRegions.length > 0 && (
        <div role="status" aria-live="polite" className="mx-4 mt-3 border-l-2 border-amber-400/70 bg-amber-500/10 px-3 py-2 rounded-r-sm flex items-start gap-2 flex-shrink-0">
          <Sparkles aria-hidden="true" className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-white/90 min-w-0 leading-relaxed">
            {aiSearchQuery ? `Enfoque para «${aiSearchQuery}»: ` : "Zonas enfocadas: "}
            {aiHighlightedRegions.map((id) => regions.find((region) => region.id === id)?.name ?? id).join(", ")}.
          </p>
        </div>
      )}

      <div className="flex-1 relative overflow-hidden min-h-[260px]">
        <MapComponent
          regions={regions}
          selectedRegion={selectedRegion}
          activeIndicator={activeIndicator}
          onSelectRegion={onSelectRegion}
          aiHighlightedRegions={aiHighlightedRegions}
        />
      </div>

      <fieldset className="px-4 py-2.5 border-t border-white/10 flex-shrink-0">
        <legend className="px-1 text-[11px] font-medium text-white/60 font-sans">Inspeccionar región</legend>
        <div className="flex flex-wrap gap-1.5 mt-1" role="group" aria-label="Seleccionar región del mapa">
          {regions.map((region) => {
            const isSelected = selectedRegion?.id === region.id;
            return (
              <button
                type="button"
                key={region.id}
                aria-pressed={isSelected}
                onClick={() => onSelectRegion(region)}
                className={`min-h-8 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none ${
                  isSelected
                    ? "bg-emerald-400/15 text-emerald-300 font-semibold"
                    : "bg-transparent text-white/75 hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                {region.name || region.regionName || "Sin nombre"}
                {isSelected && <span className="sr-only">, seleccionada</span>}
              </button>
            );
          })}
          {regions.length === 0 && <p className="text-sm text-white/80">No hay regiones disponibles.</p>}
        </div>
      </fieldset>

      <div className="px-5 py-2.5 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 flex-shrink-0 text-xs text-white/70">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          Región seleccionada (ficha abierta)
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="w-3 h-3 rounded-full bg-orange-400/45 border border-amber-300/70" />
          Zona térmica identificada por IA (foco automático)
        </span>
      </div>
    </section>
  );
}

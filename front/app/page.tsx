"use client";

import React, { useState } from "react";
import { IndicatorType } from "../lib/api";
import { useTerritorialData } from "../lib/useTerritorialData";
import AppShell from "../components/AppShell";
import ContextControls from "../components/ContextControls";
import { TerritorialLoadingView, TerritorialErrorView } from "../components/TerritorialStateView";
import InteractiveMap from "../components/InteractiveMap";
import IntelligenceQuery from "../components/IntelligenceQuery";
import DetailPanel from "../components/DetailPanel";

export default function Home() {
  const {
    isClient,
    catalog,
    catalogLoading,
    catalogError,
    regions,
    regionsLoading,
    regionsError,
    activePeriod,
    setActivePeriod,
    activeIndicator,
    setActiveIndicator,
    selectedRegion,
    selectRegion,
    refetchAll,
  } = useTerritorialData();

  const [aiHighlightedRegions, setAiHighlightedRegions] = useState<string[]>([]);
  const [aiSearchQuery, setAiSearchQuery] = useState("");

  const isLoading = !isClient || catalogLoading || regionsLoading;
  const hasError = !isLoading && (!catalog || !regions || catalogError || regionsError);
  const periods = catalog?.periods || [];
  const indicatorTypes = (catalog?.indicatorTypes as IndicatorType[]) || [];
  const currentRegions = regions?.regions ?? [];
  const isDemoData = Boolean(catalog?.isDemoData || regions?.isDemoData);

  return (
    <AppShell isDemoData={isDemoData}>
      {isLoading ? (
        <TerritorialLoadingView />
      ) : hasError ? (
        <TerritorialErrorView
          catalogError={catalogError}
          regionsError={regionsError}
          onRetry={() => { void refetchAll(); }}
        />
      ) : (
        <>
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-1">
            <div className="max-w-2xl space-y-1">
              <h2 className="text-lg font-semibold text-white tracking-tight font-sans">
                Inteligencia territorial de Florianópolis
              </h2>
              <p className="text-sm text-white/75 leading-relaxed font-sans">
                Explorá brechas socio-digitales, cobertura de red y programas en las cinco regiones. Elegí una dimensión y franja horaria, consultá en lenguaje natural para enfocar zonas prioritarias en el mapa, o hacé clic en cualquier región para abrir su ficha técnica.
              </p>
            </div>
            <ContextControls
              indicatorTypes={indicatorTypes}
              periods={periods}
              activeIndicator={activeIndicator}
              activePeriod={activePeriod}
              onSelectIndicator={setActiveIndicator}
              onSelectPeriod={setActivePeriod}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1">
            <div className="xl:col-span-5 h-[560px] xl:h-full min-h-[520px]">
              <IntelligenceQuery
                activeIndicator={activeIndicator}
                activePeriod={activePeriod}
                onAiAnswer={(zones, searchQuery) => {
                  setAiHighlightedRegions(zones);
                  setAiSearchQuery(searchQuery ?? "");
                }}
              />
            </div>

            <div className="xl:col-span-7 md:h-[560px] xl:h-full min-h-[520px]">
              <InteractiveMap
                regions={currentRegions}
                selectedRegion={selectedRegion}
                onSelectRegion={(r) => selectRegion(r)}
                activeIndicator={activeIndicator}
                aiHighlightedRegions={aiHighlightedRegions}
                aiSearchQuery={aiSearchQuery}
              />
            </div>
          </div>

          <DetailPanel
            region={selectedRegion}
            activeIndicator={activeIndicator}
            activePeriod={activePeriod}
            onClose={() => selectRegion(null)}
          />
        </>
      )}
    </AppShell>
  );
}

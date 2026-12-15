"use client";

import React from "react";
import dynamic from "next/dynamic";
import { IndicatorType } from "../../lib/api";
import { useTerritorialData } from "../../lib/useTerritorialData";
import AppShell from "../../components/AppShell";
import ContextControls from "../../components/ContextControls";
import { TerritorialLoadingView, TerritorialErrorView } from "../../components/TerritorialStateView";
import DetailPanel from "../../components/DetailPanel";

const IndicatorsChart = dynamic(() => import("../../components/IndicatorsChart"), {
  ssr: false,
  loading: () => (
    <div className="bg-[#0b0c10] border border-white/10 rounded-sm p-6 h-[320px] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-white/15 border-t-emerald-400 rounded-full animate-spin" />
    </div>
  ),
});

export default function IndicatorsPage() {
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
                Comparativa regional de indicadores
              </h2>
              <p className="text-sm text-white/75 leading-relaxed font-sans">
                Evaluá diferencias entre Continente, Centro, Norte, Este y Sur para la dimensión y franja horaria activas. Hacé clic en cualquier barra o abrí la tabla inferior para inspeccionar valores exactos y abrir la ficha regional.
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

          <div className="w-full flex-1">
            <IndicatorsChart
              regions={currentRegions}
              activeIndicator={activeIndicator || "TRAINING"}
              activePeriod={activePeriod}
              onSelectRegion={(r) => selectRegion(r)}
              selectedRegion={selectedRegion}
            />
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

"use client";

import React, { useEffect, useMemo } from "react";
import FeedbackState from "../FeedbackState";
import DashboardFilters from "../DashboardFilters";
import InteractiveMap from "../InteractiveMap";
import DetailPanel from "../DetailPanel";
import { useDashboardState } from "../DashboardState";
import { useCatalogQuery, useRegionsQuery, useSyncDashboardFilters } from "../../lib/dashboard-queries";

export default function RegionsPage() {
  const { activeIndicator, activePeriod, selectedRegionId, aiHighlightedRegions, setActiveIndicator, setActivePeriod, setSelectedRegionId } = useDashboardState();
  const catalogQuery = useCatalogQuery();
  useSyncDashboardFilters(catalogQuery.data);
  const regionsQuery = useRegionsQuery(activeIndicator, activePeriod);
  const regions = useMemo(() => regionsQuery.data?.regions ?? [], [regionsQuery.data]);
  const hasAnalysisOptions = Boolean(catalogQuery.data?.indicatorTypes.length && catalogQuery.data.periods.length);
  const selectedRegion = regions.find((region) => region.id === selectedRegionId) ?? null;

  // Auto-select first region
  useEffect(() => {
    if (regions.length && !regions.some((region) => region.id === selectedRegionId)) {
      setSelectedRegionId(regions[0].id);
    }
  }, [regions, selectedRegionId, setSelectedRegionId]);

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <header>
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">Exploración territorial</p>
        <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Regiones</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">Elegí una dimensión, una franja horaria y una zona para revisar sus datos.</p>
      </header>

      {catalogQuery.isLoading && <FeedbackState kind="loading" title="Cargando opciones" message="Estamos preparando los filtros disponibles." />}
      {catalogQuery.isError && <FeedbackState kind="error" title="No pudimos cargar las opciones" message="Probá de nuevo en unos minutos." retry={{ label: "Reintentar", onClick: () => { void catalogQuery.refetch(); }, pending: catalogQuery.isFetching }} />}
      {catalogQuery.data?.isDemoData && <p role="status" className="border border-amber-300/50 bg-amber-950/70 px-4 py-3 text-sm text-amber-100">Estás viendo datos de demostración. No representan información actual.</p>}
      {catalogQuery.data && (
        <DashboardFilters
          catalog={catalogQuery.data}
          activeIndicator={activeIndicator}
          activePeriod={activePeriod}
          onIndicatorChange={setActiveIndicator}
          onPeriodChange={setActivePeriod}
        />
      )}

      {catalogQuery.data && !hasAnalysisOptions && <FeedbackState kind="empty" title="Todavía no hay opciones de análisis" message="Cuando haya indicadores disponibles, vas a poder explorar las regiones acá." href={{ label: "Ver fuentes", target: "/sources" }} />}
      {regionsQuery.isError && <FeedbackState kind="error" title="No pudimos cargar las regiones" message="Revisá tu conexión e intentá actualizar los datos." retry={{ label: "Reintentar", onClick: () => { void regionsQuery.refetch(); }, pending: regionsQuery.isFetching }} />}
      {regionsQuery.isLoading && <FeedbackState kind="loading" title="Cargando el mapa" message="Estamos preparando la información de estas regiones." />}
      {regionsQuery.data && regions.length === 0 && <FeedbackState kind="empty" title="No hay regiones para mostrar" message="Probá con otro indicador o franja horaria." href={{ label: "Ver indicadores", target: "/indicators" }} />}

      {regionsQuery.data && regions.length > 0 && (
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.8fr)]">
          <div className="min-w-0 xl:h-[640px]">
            <InteractiveMap
              regions={regions}
              selectedRegion={selectedRegion}
              onSelectRegion={(region) => setSelectedRegionId(region.id)}
              activeIndicator={activeIndicator}
              aiHighlightedRegions={aiHighlightedRegions}
            />
          </div>
          <DetailPanel region={selectedRegion} activeIndicator={activeIndicator} activePeriod={activePeriod} />
        </div>
      )}
    </main>
  );
}

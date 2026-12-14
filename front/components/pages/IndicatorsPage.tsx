"use client";

import React, { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import FeedbackState from "../FeedbackState";
import DashboardFilters from "../DashboardFilters";
import { useDashboardState } from "../DashboardState";
import { useCatalogQuery, useRegionsQuery, useSyncDashboardFilters } from "../../lib/dashboard-queries";

// SSR disabled — Recharts requires browser globals
const IndicatorsChart = dynamic(() => import("../IndicatorsChart"), {
  ssr: false,
  loading: () => <FeedbackState kind="loading" title="Cargando la comparación" message="Estamos preparando el gráfico." />,
});

export default function IndicatorsPage() {
  const { activeIndicator, activePeriod, selectedRegionId, setActiveIndicator, setActivePeriod, setSelectedRegionId } = useDashboardState();
  const catalogQuery = useCatalogQuery();
  useSyncDashboardFilters(catalogQuery.data);
  const regionsQuery = useRegionsQuery(activeIndicator, activePeriod);
  const regions = useMemo(() => regionsQuery.data?.regions ?? [], [regionsQuery.data]);
  const hasAnalysisOptions = Boolean(catalogQuery.data?.indicatorTypes.length && catalogQuery.data.periods.length);
  const selectedRegion = regions.find((region) => region.id === selectedRegionId) ?? null;

  useEffect(() => {
    if (regions.length && !regions.some((region) => region.id === selectedRegionId)) {
      setSelectedRegionId(regions[0].id);
    }
  }, [regions, selectedRegionId, setSelectedRegionId]);

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <header>
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">Comparación</p>
        <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Indicadores</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">Compará los valores y consultá la fuente informada para cada región.</p>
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

      {catalogQuery.data && !hasAnalysisOptions && <FeedbackState kind="empty" title="Todavía no hay opciones para comparar" message="Cuando haya indicadores disponibles, vas a poder comparar sus valores acá." href={{ label: "Ver fuentes", target: "/sources" }} />}
      {regionsQuery.isError && <FeedbackState kind="error" title="No pudimos cargar la comparación" message="Probá actualizar los datos o elegí otra combinación." retry={{ label: "Reintentar", onClick: () => { void regionsQuery.refetch(); }, pending: regionsQuery.isFetching }} />}
      {regionsQuery.isLoading && <FeedbackState kind="loading" title="Preparando los indicadores" message="Estamos reuniendo los datos de estas regiones." />}
      {regionsQuery.data && regions.length === 0 && <FeedbackState kind="empty" title="No hay datos para comparar" message="Probá con otro indicador o franja horaria." href={{ label: "Explorar regiones", target: "/regions" }} />}

      {regionsQuery.data && regions.length > 0 && (
        <IndicatorsChart
          regions={regions}
          activeIndicator={activeIndicator}
          activePeriod={activePeriod}
          onSelectRegion={(region) => setSelectedRegionId(region.id)}
          selectedRegion={selectedRegion}
        />
      )}
    </main>
  );
}

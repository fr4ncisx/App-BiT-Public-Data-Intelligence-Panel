"use client";

import React from "react";
import { useRouter } from "next/navigation";
import IntelligenceQuery from "../IntelligenceQuery";
import { useDashboardState } from "../DashboardState";
import { useCatalogQuery, useSyncDashboardFilters } from "../../lib/dashboard-queries";

export default function InsightsPage() {
  const router = useRouter();
  const { setSelectedRegionId, setAiHighlightedRegions } = useDashboardState();
  const catalogQuery = useCatalogQuery();
  useSyncDashboardFilters(catalogQuery.data);

  const handleNavigateToRegion = (name: string) => {
    const normalized = name.toLocaleLowerCase("es-AR");
    let regionId = "";
    if (normalized.includes("norte") || normalized.includes("sc401") || normalized.includes("ingleses")) regionId = "norte";
    else if (normalized.includes("centro") || normalized.includes("histórico") || normalized.includes("beiramar") || normalized.includes("trindade")) regionId = "centro";
    else if (normalized.includes("sur") || normalized.includes("sul") || normalized.includes("campeche") || normalized.includes("santo")) regionId = "sul";
    else if (normalized.includes("este") || normalized.includes("leste") || normalized.includes("lagoa") || normalized.includes("barra")) regionId = "leste";
    else if (normalized.includes("continente") || normalized.includes("estreito")) regionId = "continente";
    if (regionId) setSelectedRegionId(regionId);
    router.push("/regions");
  };

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <header>
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">Asistente territorial</p>
        <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Análisis con IA</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">Preguntá por brechas e indicadores. Las respuestas pueden señalar las regiones y fuentes consultadas.</p>
      </header>
      <IntelligenceQuery onNavigateToRegion={handleNavigateToRegion} onAiAnswer={setAiHighlightedRegions} />
    </main>
  );
}

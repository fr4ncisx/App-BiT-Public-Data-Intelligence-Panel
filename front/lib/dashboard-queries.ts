"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDashboardState } from "../components/DashboardState";
import { apiFetch, Catalog, IndicatorType, Region } from "./api";

export type DashboardCatalog = Catalog & { isDemoData: boolean };
export type DashboardRegions = { regions: Region[]; isDemoData: boolean };

// 1. Catalog
export function useCatalogQuery() {
  return useQuery({
    queryKey: ["catalog"],
    queryFn: async () => {
      const result = await apiFetch<Catalog>("/data/catalog");
      return { ...result.data, isDemoData: result.isDemoData };
    },
  });
}

// 2. Regions
export function useRegionsQuery(indicator: IndicatorType | "", period: string) {
  return useQuery({
    queryKey: ["regions", indicator, period],
    queryFn: async () => {
      const result = await apiFetch<{ regions: Region[] }>(
        `/maps/regions?indicator=${encodeURIComponent(indicator)}&period=${encodeURIComponent(period)}`
      );
      return { ...result.data, isDemoData: result.isDemoData };
    },
    enabled: Boolean(indicator && period),
  });
}

export function useSyncDashboardFilters(catalog?: DashboardCatalog) {
  const { activeIndicator, activePeriod, setActiveIndicator, setActivePeriod } = useDashboardState();

  useEffect(() => {
    if (!activeIndicator && catalog?.indicatorTypes[0]) {
      setActiveIndicator(catalog.indicatorTypes[0] as IndicatorType);
    }
    if (!activePeriod && catalog?.periods[0]) setActivePeriod(catalog.periods[0]);
  }, [activeIndicator, activePeriod, catalog, setActiveIndicator, setActivePeriod]);
}

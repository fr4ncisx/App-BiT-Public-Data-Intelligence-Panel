"use client";

import { useState, useEffect, useTransition, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, Catalog, IndicatorType, Region } from "../lib/api";

export function useTerritorialData() {
  const [activePeriod, setActivePeriod] = useState("");
  const [activeIndicator, setActiveIndicator] = useState("");
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(() => setIsClient(true));
  }, [startTransition]);

  const {
    data: catalog,
    isLoading: catalogLoading,
    isError: catalogError,
    refetch: refetchCatalog,
  } = useQuery({
    queryKey: ["catalog"],
    queryFn: async () => {
      const res = await apiFetch<Catalog>("/data/catalog");
      return { ...res.data, isDemoData: res.isDemoData };
    },
  });

  const defaultPeriod = useMemo(() => catalog?.periods?.[0] ?? "", [catalog]);
  const defaultIndicator = useMemo(
    () => (catalog?.indicatorTypes?.[0] as IndicatorType | undefined) ?? "",
    [catalog]
  );

  useEffect(() => {
    if (defaultPeriod && !activePeriod) startTransition(() => setActivePeriod(defaultPeriod));
  }, [defaultPeriod, activePeriod, startTransition]);

  useEffect(() => {
    if (defaultIndicator && !activeIndicator) startTransition(() => setActiveIndicator(defaultIndicator));
  }, [defaultIndicator, activeIndicator, startTransition]);

  const {
    data: regions,
    isLoading: regionsLoading,
    isError: regionsError,
    refetch: refetchRegions,
  } = useQuery({
    queryKey: ["regions", activeIndicator, activePeriod],
    queryFn: async () => {
      if (!activeIndicator || !activePeriod) return null;
      const res = await apiFetch<{ regions: Region[] }>(
        `/maps/regions?indicator=${encodeURIComponent(activeIndicator)}&period=${encodeURIComponent(activePeriod)}`
      );
      return { regions: res.data.regions, isDemoData: res.isDemoData };
    },
    enabled: !!activeIndicator && !!activePeriod,
  });

  const selectRegion = (region: Region | null) => {
    startTransition(() => setSelectedRegion(region));
  };

  const navigateToRegion = (regionName: string) => {
    if (!regionName || !regions) return;
    const regionList = regions.regions;
    const lower = regionName.toLowerCase();
    let id = "";
    if (lower.includes("norte") || lower.includes("sc401") || lower.includes("ingleses")) id = "norte";
    else if (lower.includes("centro") || lower.includes("historico") || lower.includes("beiramar") || lower.includes("trindade")) id = "centro";
    else if (lower.includes("sur") || lower.includes("sul") || lower.includes("campeche") || lower.includes("santo")) id = "sul";
    else if (lower.includes("este") || lower.includes("leste") || lower.includes("lagoa") || lower.includes("barra")) id = "leste";
    else if (lower.includes("continente") || lower.includes("estreito")) id = "continente";
    const matched = regionList.find((r) => r.id === id);
    if (matched) selectRegion(matched);
  };

  return {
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
    navigateToRegion,
    refetchAll: () => Promise.all([refetchCatalog(), refetchRegions()]),
  };
}

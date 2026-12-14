"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { IndicatorType } from "../lib/api";

interface DashboardStateValue {
  activeIndicator: IndicatorType | "";
  activePeriod: string;
  selectedRegionId: string;
  aiHighlightedRegions: string[];
  setActiveIndicator: (indicator: IndicatorType | "") => void;
  setActivePeriod: (period: string) => void;
  setSelectedRegionId: (regionId: string) => void;
  setAiHighlightedRegions: (regionIds: string[]) => void;
}

const DashboardStateContext = createContext<DashboardStateValue | null>(null);

export function DashboardStateProvider({ children }: { children: React.ReactNode }) {
  const [activeIndicator, setActiveIndicator] = useState<IndicatorType | "">("");
  const [activePeriod, setActivePeriod] = useState("");
  const [selectedRegionId, setSelectedRegionId] = useState("continente");
  const [aiHighlightedRegions, setAiHighlightedRegions] = useState<string[]>([]);
  const value = useMemo(() => ({
    activeIndicator,
    activePeriod,
    selectedRegionId,
    aiHighlightedRegions,
    setActiveIndicator,
    setActivePeriod,
    setSelectedRegionId,
    setAiHighlightedRegions,
  }), [activeIndicator, activePeriod, selectedRegionId, aiHighlightedRegions]);

  return <DashboardStateContext.Provider value={value}>{children}</DashboardStateContext.Provider>;
}

export function useDashboardState() {
  const value = useContext(DashboardStateContext);
  if (!value) throw new Error("DashboardStateProvider is missing.");
  return value;
}

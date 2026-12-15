"use client";

import React, { useEffect, useRef, useMemo, useEffectEvent, useState } from "react";
import {
  formatIndicatorValue,
  INDICATOR_LABELS,
  IndicatorType,
  Region,
} from "../lib/api";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const REGION_COORDINATES: Record<string, [number, number]> = {
  centro:     [-27.5959, -48.5482],
  continente: [-27.5855, -48.5755],
  norte:      [-27.4520, -48.4510],
  leste:      [-27.6012, -48.4632],
  sul:        [-27.7212, -48.5110],
};

const CARTO_API_KEY = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim() ?? "";
const CARTO_DARK_MATTER_TILE_URL = CARTO_API_KEY
  ? "https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=" +
    encodeURIComponent(CARTO_API_KEY)
  : null;
const OPENSTREETMAP_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ERROR_THRESHOLD = 3;
const TILE_ERROR_WINDOW_MS = 10_000;

const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
const OPENSTREETMAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const regionTooltipHtml = (
  name: string,
  indicatorLabel: string,
  valueLabel: string,
  color: string,
  isAiHighlight: boolean
) => `
  <div style="
    font-family: var(--font-sans), system-ui, sans-serif;
    font-size: 13px;
    color: #e2e8f0;
    background: #0f172a;
    padding: 8px 12px;
    border: 1px solid ${color};
    border-left: 3px solid ${color};
    border-radius: 2px;
    min-width: 180px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.6);
  ">
    ${isAiHighlight ? `<div style="font-size:11px;color:#fcd34d;margin-bottom:4px;font-weight:700;">Zona identificada por IA</div>` : ""}
    <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${name}</div>
    <div style="color:#e2e8f0;font-size:12px;">${indicatorLabel}: <strong>${valueLabel}</strong></div>
  </div>
`;

const EMPTY_AI_REGIONS: string[] = [];

interface MapComponentProps {
  regions: Region[];
  selectedRegion: { id: string; name: string } | null;
  activeIndicator: string;
  onSelectRegion: (region: Region) => void;
  aiHighlightedRegions?: string[];
}

export default function MapComponent({
  regions,
  selectedRegion,
  activeIndicator,
  onSelectRegion,
  aiHighlightedRegions = EMPTY_AI_REGIONS,
}: MapComponentProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const aiLayerRef = useRef<L.LayerGroup | null>(null);
  const pathCleanupHandlersRef = useRef<Array<() => void>>([]);
  const [basemapNotice, setBasemapNotice] = useState<"fallback" | "error" | null>(null);
  const [isOsmActive, setIsOsmActive] = useState(!CARTO_DARK_MATTER_TILE_URL);

  const onRegionClick = useEffectEvent((region: Region) => {
    onSelectRegion(region);
  });

  const aiRegionSet = useMemo(() => new Set(aiHighlightedRegions), [aiHighlightedRegions]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let map: L.Map | null = null;
    try {
      const mapInstance = L.map(containerRef.current, {
        center: [-27.5850, -48.5100],
        zoom: 11,
        minZoom: 10,
        maxZoom: 15,
        zoomControl: true,
        attributionControl: true,
      });
      map = mapInstance;

      mapRef.current = mapInstance;

      const zoomIn = containerRef.current.querySelector<HTMLAnchorElement>(".leaflet-control-zoom-in");
      const zoomOut = containerRef.current.querySelector<HTMLAnchorElement>(".leaflet-control-zoom-out");
      zoomIn?.setAttribute("aria-label", "Acercar el mapa");
      zoomIn?.setAttribute("title", "Acercar el mapa");
      zoomOut?.setAttribute("aria-label", "Alejar el mapa");
      zoomOut?.setAttribute("title", "Alejar el mapa");

      timer = setTimeout(() => mapInstance.invalidateSize(), 300);

      const recentTileErrors: number[] = [];
      let activeBasemap: "carto" | "osm" = CARTO_DARK_MATTER_TILE_URL ? "carto" : "osm";
      let cartoLayer: L.TileLayer | null = null;
      let osmLayer: L.TileLayer | null = null;

      function startOsmLayer(isFallback: boolean) {
        activeBasemap = "osm";
        setIsOsmActive(true);
        recentTileErrors.length = 0;
        osmLayer = L.tileLayer(OPENSTREETMAP_TILE_URL, {
          attribution: OPENSTREETMAP_ATTRIBUTION,
          maxZoom: 19,
        });
        osmLayer.on("tileerror", handleOsmTileError);
        osmLayer.addTo(mapInstance);
        if (isFallback) setBasemapNotice("fallback");
      }

      function recordTileError(provider: "carto" | "osm") {
        if (activeBasemap !== provider) return;

        const now = Date.now();
        const windowStart = now - TILE_ERROR_WINDOW_MS;
        while (recentTileErrors.length > 0 && recentTileErrors[0] < windowStart) {
          recentTileErrors.shift();
        }
        recentTileErrors.push(now);
        if (recentTileErrors.length < TILE_ERROR_THRESHOLD) return;

        recentTileErrors.length = 0;
        if (provider === "carto") {
          cartoLayer?.off("tileerror", handleCartoTileError);
          if (cartoLayer && mapInstance.hasLayer(cartoLayer)) {
            mapInstance.removeLayer(cartoLayer);
          }
          startOsmLayer(true);
          return;
        }

        setBasemapNotice("error");
      }

      function handleCartoTileError() {
        recordTileError("carto");
      }

      function handleOsmTileError() {
        recordTileError("osm");
      }

      if (CARTO_DARK_MATTER_TILE_URL) {
        cartoLayer = L.tileLayer(CARTO_DARK_MATTER_TILE_URL, {
          attribution: CARTO_ATTRIBUTION,
          maxZoom: 20,
        });
        cartoLayer.on("tileerror", handleCartoTileError);
        cartoLayer.addTo(mapInstance);
      } else {
        startOsmLayer(false);
      }

      L.rectangle(
        [[-27.45, -48.62], [-27.78, -48.41]],
        { color: "transparent", fillColor: "#0ea5e9", fillOpacity: 0.03, weight: 0 }
      ).addTo(mapInstance);

      overlayLayerRef.current = L.layerGroup().addTo(mapInstance);
      aiLayerRef.current = L.layerGroup().addTo(mapInstance);

      return () => {
        if (timer) clearTimeout(timer);
        cartoLayer?.off("tileerror", handleCartoTileError);
        osmLayer?.off("tileerror", handleOsmTileError);
        mapInstance.remove();
        if (mapRef.current === mapInstance) mapRef.current = null;
      };
    } catch {
      if (timer) clearTimeout(timer);
      map?.remove();
      mapRef.current = null;
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const overlayLayer = overlayLayerRef.current;
    if (!map || !overlayLayer) return;

    pathCleanupHandlersRef.current.forEach((cleanup) => cleanup());
    pathCleanupHandlersRef.current = [];
    overlayLayer.clearLayers();

    regions.forEach((region) => {
      const coords = REGION_COORDINATES[region.id];
      if (!coords) return;

      const isSelected = selectedRegion?.id === region.id;
      const isAiHighlight = aiRegionSet.has(region.id);
      const color = isSelected ? "#34d399" : isAiHighlight ? "#f97316" : "#cbd5e1";
      const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;
      const valueLabel = formatIndicatorValue(region.indicatorValue, region.indicatorUnit);
      const regionName = region.name || region.regionName || "Zona";

      const coreCircle = L.circle(coords, {
        radius: isAiHighlight ? 1800 : 1500,
        fillColor: color,
        fillOpacity: isSelected ? 0.28 : isAiHighlight ? 0.26 : 0.10,
        color: isAiHighlight && !isSelected ? "#fbbf24" : color,
        weight: isSelected ? 3 : isAiHighlight ? 1.5 : 1.5,
        opacity: isSelected ? 1.0 : isAiHighlight ? 0.65 : 0.75,
      });

      const clickHandler = () => onRegionClick(region);
      const keydownHandler: EventListener = (event) => {
        const keyboardEvent = event as KeyboardEvent;
        if (keyboardEvent.key !== "Enter" && keyboardEvent.key !== " ") return;
        keyboardEvent.preventDefault();
        onRegionClick(region);
      };
      let renderedPath: Element | null = null;
      const updatePathVisibility = () => {
        if (!renderedPath) return;
        const isInsideMapView = map.getBounds().intersects(coreCircle.getBounds());
        renderedPath.setAttribute("tabindex", isInsideMapView ? "0" : "-1");
        renderedPath.setAttribute("aria-hidden", String(!isInsideMapView));
      };
      const addPathAccessibility = () => {
        const path = coreCircle.getElement();
        if (!path) return;
        renderedPath = path;
        path.setAttribute("tabindex", "0");
        path.setAttribute("role", "button");
        path.setAttribute(
          "aria-label",
          `Seleccionar ${regionName}. ${indicatorLabel}: ${valueLabel}.`
        );
        path.setAttribute("aria-pressed", String(isSelected));
        path.addEventListener("keydown", keydownHandler);
        map.on("moveend", updatePathVisibility);
        updatePathVisibility();
      };
      const removePathAccessibility = () => {
        map.off("moveend", updatePathVisibility);
        renderedPath?.removeEventListener("keydown", keydownHandler);
        renderedPath = null;
      };

      coreCircle.on("click", clickHandler);
      coreCircle.on("add", addPathAccessibility);
      coreCircle.on("remove", removePathAccessibility);
      pathCleanupHandlersRef.current.push(() => {
        coreCircle.off("click", clickHandler);
        coreCircle.off("add", addPathAccessibility);
        coreCircle.off("remove", removePathAccessibility);
        removePathAccessibility();
      });
      coreCircle.bindTooltip(
        regionTooltipHtml(
          escapeHtml(region.name || region.regionName || "Zona"),
          escapeHtml(indicatorLabel),
          escapeHtml(valueLabel),
          color,
          isAiHighlight
        ),
        { permanent: false, direction: "top", opacity: 1, className: "leaflet-tooltip-custom" }
      );
      coreCircle.addTo(overlayLayer);

      const labelIcon = L.divIcon({
        className: "",
        html: `
          <div style="
            position: absolute;
            width: max-content;
            font-family: var(--font-sans), system-ui, sans-serif;
            font-size: ${isSelected ? "12px" : "11px"};
            font-weight: 600;
            color: ${isSelected ? "#34d399" : isAiHighlight ? "#fde68a" : "#f8fafc"};
            background: rgba(11, 12, 16, 0.92);
            border: 1px solid ${isSelected ? "rgba(52,211,153,0.6)" : isAiHighlight ? "rgba(251,191,36,0.65)" : "rgba(255,255,255,0.2)"};
            padding: 2px 7px;
            border-radius: 2px;
            white-space: nowrap;
            transform: translate(-50%, -150%);
            pointer-events: none;
          ">
            ${escapeHtml((region.name || region.regionName || "Zona").split(" ").slice(0, 2).join(" "))}${isAiHighlight ? "<span style='color:#fbbf24;font-size:10px;margin-left:5px;font-weight:700;'>· IA</span>" : ""}
          </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker(coords, { icon: labelIcon, interactive: false, keyboard: false }).addTo(overlayLayer);
    });

    return () => {
      pathCleanupHandlersRef.current.forEach((cleanup) => cleanup());
      pathCleanupHandlersRef.current = [];
      overlayLayer.clearLayers();
    };
  }, [regions, selectedRegion, activeIndicator, aiRegionSet]);

  useEffect(() => {
    const aiLayer = aiLayerRef.current;
    if (!aiLayer) return;

    aiLayer.clearLayers();

    if (aiHighlightedRegions.length === 0) return;

    aiHighlightedRegions.forEach((regionId) => {
      const coords = REGION_COORDINATES[regionId];
      if (!coords) return;

      L.circle(coords, {
        radius: 2900,
        fillColor: "#f97316",
        fillOpacity: 0.12,
        stroke: false,
        interactive: false,
      }).addTo(aiLayer);

      L.circle(coords, {
        radius: 2100,
        fillColor: "#fb923c",
        fillOpacity: 0.18,
        stroke: false,
        interactive: false,
      }).addTo(aiLayer);

      L.circle(coords, {
        radius: 1100,
        fillColor: "#fbbf24",
        fillOpacity: 0.26,
        stroke: false,
        interactive: false,
      }).addTo(aiLayer);
    });
  }, [aiHighlightedRegions]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (aiHighlightedRegions.length === 0) {
      if (!selectedRegion) {
        map.flyTo([-27.5850, -48.5100], 11, { animate: !prefersReducedMotion, duration: 0.35 });
      }
      return;
    }

    const coordsList = aiHighlightedRegions
      .map((id) => REGION_COORDINATES[id])
      .filter((coords): coords is [number, number] => Boolean(coords));

    if (coordsList.length === 1) {
      map.flyTo(coordsList[0], 13, { animate: !prefersReducedMotion, duration: 0.45 });
    } else if (coordsList.length > 1) {
      map.fitBounds(L.latLngBounds(coordsList), {
        padding: [48, 48],
        maxZoom: 13,
        animate: !prefersReducedMotion,
      });
    }
  }, [aiHighlightedRegions, selectedRegion]);

  useEffect(() => {
    const map = mapRef.current;
    const coords = selectedRegion ? REGION_COORDINATES[selectedRegion.id] : undefined;
    if (!map || !coords) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.flyTo(coords, 13, { animate: !prefersReducedMotion, duration: 0.35 });
  }, [selectedRegion]);

  return (
    <div
      role="region"
      aria-label="Mapa visual de regiones. Para elegir una región, usá los botones que aparecen debajo del mapa."
      className="relative w-full h-full min-h-[280px] sm:min-h-[320px]"
    >
      <div
        ref={containerRef}
        className={`w-full h-full min-h-[280px] sm:min-h-[320px] bg-[#060a12] overflow-hidden ${isOsmActive ? "map-tiles-dark" : ""}`}
        style={{ zIndex: 1 }}
      />
      {basemapNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 z-[1000] max-w-[calc(100%-1.5rem)] border border-white/15 bg-[#0b0c10]/95 px-3 py-2 text-xs font-mono text-white/90 shadow-lg"
        >
          {basemapNotice === "fallback"
            ? "CARTO no está disponible. Se está usando OpenStreetMap."
            : "No se pudo cargar el mapa base. Verificá tu conexión."}
        </div>
      )}
    </div>
  );
}

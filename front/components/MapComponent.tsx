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

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Escape HTML special characters to prevent XSS when injecting into L.divIcon templates */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Large pulsing region beacon for AI highlights */
const getAiBeaconIcon = (color: string) =>
  L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
        <div style="
          position:absolute;
          width:40px;height:40px;border-radius:50%;
          background:${color}22;
          border:2px solid ${color};
          animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;
        "></div>
        <div style="
          width:14px;height:14px;border-radius:50%;
          background:${color};
          border:2px solid white;
          box-shadow:0 0 16px 4px ${color};
        "></div>
      </div>
      <style>@keyframes ping{0%{transform:scale(1);opacity:1}75%,100%{transform:scale(2.2);opacity:0}}</style>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

// ── Constants ─────────────────────────────────────────────────────────────────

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

// ── Tooltip html helper ───────────────────────────────────────────────────────
const regionTooltipHtml = (
  name: string,
  indicatorLabel: string,
  valueLabel: string,
  sourceLabel: string,
  color: string,
  isAiHighlight: boolean
) => `
  <div style="
    font-family: monospace;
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
    ${isAiHighlight ? `<div style="font-size:11px;color:#fcd34d;margin-bottom:4px;letter-spacing:1px;text-transform:uppercase;font-weight:700;">Región destacada por IA</div>` : ""}
    <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${name}</div>
    <div style="color:#e2e8f0;font-size:12px;margin-bottom:3px;">${indicatorLabel}: <strong>${valueLabel}</strong></div>
    <div style="color:#cbd5e1;font-size:11px;">Fuente: ${sourceLabel}</div>
  </div>
`;

// ── Props ─────────────────────────────────────────────────────────────────────
const EMPTY_AI_REGIONS: string[] = [];

interface MapComponentProps {
  regions: Region[];
  selectedRegion: { id: string; name: string } | null;
  activeIndicator: string;
  onSelectRegion: (region: Region) => void;
  aiHighlightedRegions?: string[];
}

// ── Component ─────────────────────────────────────────────────────────────────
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

  const onRegionClick = useEffectEvent((region: Region) => {
    onSelectRegion(region);
  });

  const aiRegionSet = useMemo(() => new Set(aiHighlightedRegions), [aiHighlightedRegions]);

  // ── Init map once ───────────────────────────────────────────────────────────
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

      // Re-measure after layout settles (dynamic import + grid hydration)
      timer = setTimeout(() => mapInstance.invalidateSize(), 300);

      const recentTileErrors: number[] = [];
      let activeBasemap: "carto" | "osm" = CARTO_DARK_MATTER_TILE_URL ? "carto" : "osm";
      let cartoLayer: L.TileLayer | null = null;
      let osmLayer: L.TileLayer | null = null;

      function startOsmLayer(isFallback: boolean) {
        activeBasemap = "osm";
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

      // Add a subtle blue-teal overlay for the Florianópolis bay area
      L.rectangle(
        [[-27.45, -48.62], [-27.78, -48.41]],
        { color: "transparent", fillColor: "#0ea5e9", fillOpacity: 0.03, weight: 0 }
      ).addTo(mapInstance);

      // Layer groups for region controls and AI highlighting.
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

  // ── Update region overlays whenever data or selection changes ───────────────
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
      const color = isSelected ? "#34d399" : isAiHighlight ? "#fbbf24" : "#cbd5e1";
      const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;
      const valueLabel = formatIndicatorValue(region.indicatorValue, region.indicatorUnit);
      const sourceNames = region.indicatorSources.length > 0 ? region.indicatorSources.join(", ") : "no declarada";
      const sourceLabel = escapeHtml(sourceNames);
      const regionName = region.name || region.regionName || "Zona";

      // Neutral region shape: color communicates selection/highlighting only.
      const coreCircle = L.circle(coords, {
        radius: 1500,
        fillColor: color,
        fillOpacity: isSelected ? 0.28 : isAiHighlight ? 0.18 : 0.10,
        color,
        weight: isSelected ? 3.5 : isAiHighlight ? 2.5 : 1.5,
        opacity: isSelected || isAiHighlight ? 1.0 : 0.8,
        dashArray: isAiHighlight && !isSelected ? "8 4" : undefined,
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
          `Seleccionar ${regionName}. ${indicatorLabel}: ${valueLabel}. Fuente: ${sourceNames}.`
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
          sourceLabel,
          color,
          isAiHighlight
        ),
        { permanent: false, direction: "top", opacity: 1, className: "leaflet-tooltip-custom" }
      );
      coreCircle.addTo(overlayLayer);

      // Region label marker (invisible icon, just for the label)
      const labelIcon = L.divIcon({
        className: "",
        html: `
          <div style="
            font-family: monospace;
            font-size: ${isSelected ? "13px" : "11px"};
            font-weight: 700;
            color: ${isSelected ? "#34d399" : isAiHighlight ? color : "rgba(255,255,255,0.8)"};
            text-transform: uppercase;
            letter-spacing: 1.5px;
            white-space: nowrap;
            text-shadow: 0 1px 4px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.8);
            pointer-events: none;
          ">
            ${escapeHtml((region.name || region.regionName || "Zona").split(" ").slice(0, 2).join(" "))}
            ${isAiHighlight ? "<span style='color:" + color + ";font-size:9px;display:block;margin-top:1px;'>⚡ IA</span>" : ""}
          </div>`,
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

  // ── AI highlight beacon layer (pulsing markers on ai regions) ───────────────
  useEffect(() => {
    const aiLayer = aiLayerRef.current;
    if (!aiLayer) return;

    aiLayer.clearLayers();

    if (aiHighlightedRegions.length === 0) return;

    aiHighlightedRegions.forEach((regionId) => {
      const coords = REGION_COORDINATES[regionId];
      if (!coords) return;

      const beacon = L.marker(coords, {
        icon: getAiBeaconIcon("#fbbf24"),
        zIndexOffset: 1000,
        interactive: false,
        keyboard: false,
      });

      beacon.addTo(aiLayer);
    });
  }, [aiHighlightedRegions]);

  useEffect(() => {
    const map = mapRef.current;
    const coords = selectedRegion ? REGION_COORDINATES[selectedRegion.id] : undefined;
    if (!map || !coords) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.panTo(coords, { animate: !prefersReducedMotion, duration: 0.25 });
  }, [selectedRegion]);

  return (
    <div
      role="region"
      aria-label="Mapa visual de regiones. Para elegir una región, usá los botones que aparecen debajo del mapa."
      className="relative w-full h-full min-h-[280px] sm:min-h-[320px]"
    >
      <div
        ref={containerRef}
        className="w-full h-full min-h-[280px] sm:min-h-[320px] bg-[#060a12] rounded-sm overflow-hidden shadow-inner"
        style={{ zIndex: 1 }}
      />
      {basemapNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 z-[1000] max-w-[calc(100%-1.5rem)] border border-white/15 bg-[#0b0c10]/95 px-3 py-2 text-xs font-mono text-white/85 shadow-lg"
        >
          {basemapNotice === "fallback"
            ? "No pudimos cargar el fondo habitual del mapa. Se muestra un mapa alternativo."
            : "El fondo del mapa no está disponible. Podés seguir eligiendo regiones desde la lista."}
        </div>
      )}
    </div>
  );
}

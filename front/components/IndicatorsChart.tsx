"use client";

import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";
import {
  formatIndicatorValue,
  INDICATOR_LABELS,
  IndicatorType,
  Region,
} from "../lib/api";

interface ChartRecord {
  id: string;
  name: string;
  fullName: string;
  value: number | null;
  unit: string | null;
  sources: string[];
  rawRegion: Region;
}

const CustomTooltip = ({
  active,
  payload,
  indicatorLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartRecord }>;
  indicatorLabel: string;
}) => {
  if (!active || !payload?.length) return null;
  const data = payload[0]?.payload;
  if (!data) return null;

  return (
    <div className="bg-[#0f111a] border border-white/20 p-3 shadow-2xl font-mono text-sm space-y-1 rounded-sm">
      <p className="font-bold text-white">{data.fullName}</p>
      <p className="text-white/80">
        {indicatorLabel}: <span className="font-bold text-white">{formatIndicatorValue(data.value, data.unit)}</span>
      </p>
      <p className="text-xs text-white/70">
        Fuente: {data.sources.length > 0 ? data.sources.join(", ") : "No declarada"}
      </p>
    </div>
  );
};

interface ChartProps {
  regions: Region[];
  activeIndicator: string;
  activePeriod: string;
  onSelectRegion: (region: Region) => void;
  selectedRegion: Region | null;
}

export default function IndicatorsChart({ regions, activeIndicator, activePeriod, onSelectRegion, selectedRegion }: ChartProps) {
  const indicatorLabel = INDICATOR_LABELS[activeIndicator as IndicatorType] ?? activeIndicator;
  const periodLabel = ({ MANHA: "Mañana", TARDE: "Tarde", NOITE: "Noche", MADRUGADA: "Madrugada" } as Record<string, string>)[activePeriod] ?? activePeriod;
  const chartData: ChartRecord[] = regions.map((region) => ({
    id: region.id,
    name: (region.name || region.regionName || "Sin nombre").split(" ")[0],
    fullName: region.name || region.regionName || "Sin nombre",
    value: region.indicatorValue,
    unit: region.indicatorUnit,
    sources: region.indicatorSources,
    rawRegion: region,
  }));
  const isPercentage = chartData.some((entry) => ["PERCENT", "PERCENTAGE"].includes(entry.unit?.toUpperCase() ?? ""));

  return (
    <section
      aria-labelledby="indicator-chart-title"
      className="bg-[#0b0c10] border border-white/10 rounded-sm p-4 lg:p-6 flex flex-col w-full min-h-[260px]"
    >
      <div className="pb-4 border-b border-white/10 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 id="indicator-chart-title" className="text-sm font-semibold text-white flex items-center gap-2 font-sans">
            <BarChart3 aria-hidden="true" className="w-4 h-4 text-emerald-400" />
            <span>Métricas comparativas</span>
          </h3>
          <p className="text-sm text-white/70 mt-1 leading-relaxed">
            Comparación de {indicatorLabel} por región ({periodLabel}). Las barras más altas indican mayor valor registrado; hacé clic en una barra o usá la tabla para abrir el detalle.
          </p>
        </div>
      </div>

      <figure className="flex-1 w-full min-h-[200px]" aria-describedby="indicator-chart-description">
        <figcaption id="indicator-chart-description" className="sr-only">
          Gráfico de barras comparativo de {indicatorLabel} para la franja {periodLabel}. Los valores, las fuentes informadas y los controles de selección están disponibles en la tabla siguiente.
        </figcaption>
        <div aria-hidden="true" className="h-[280px] sm:h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              accessibilityLayer={false}
              data={chartData}
              margin={{ top: 8, right: 12, left: -16, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="name" stroke="#c7cbd1" fontSize={12} tickLine={false} fontFamily="var(--font-sans), sans-serif" />
              <YAxis
                stroke="#c7cbd1"
                fontSize={12}
                tickLine={false}
                fontFamily="var(--font-mono), monospace"
                domain={isPercentage ? [0, 100] : [0, "auto"]}
              />
              <Tooltip content={(props) => <CustomTooltip {...props} indicatorLabel={indicatorLabel} />} cursor={{ fill: "rgba(255,255,255,0.06)" }} />
              <Bar
                dataKey="value"
                isAnimationActive={false}
                radius={[2, 2, 0, 0]}
                onClick={(barData) => {
                  const payload = (barData as unknown as { payload?: ChartRecord })?.payload;
                  if (payload?.rawRegion) {
                    onSelectRegion(payload.rawRegion);
                  }
                }}
              >
                <LabelList
                  dataKey="value"
                  position="top"
                  fill="#e5e7eb"
                  fontSize={11}
                  fontFamily="var(--font-mono), monospace"
                  formatter={(v) => (typeof v === "number" ? v.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "")}
                />
                {chartData.map((entry) => {
                  const isSelected = selectedRegion?.id === entry.id;
                  return (
                    <Cell
                      key={`cell-${entry.id}`}
                      fill={isSelected ? "#34d399" : "#aeb8c5"}
                      stroke={isSelected ? "#34d399" : "#aeb8c5"}
                      strokeWidth={isSelected ? 2 : 0.5}
                      className="cursor-pointer"
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <details className="mt-4 border-t border-white/15 pt-3">
        <summary className="cursor-pointer rounded-sm text-sm font-semibold text-white underline decoration-white/60 underline-offset-4 focus-visible:outline-none">
          Ver valores y elegir región
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Valores de {indicatorLabel} por región para la franja {periodLabel}, con fuentes declaradas y controles de selección.</caption>
            <thead>
              <tr className="border-b border-white/20 text-white/80">
                <th scope="col" className="py-2 pr-3 font-semibold">Región</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Valor</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Fuente informada</th>
                <th scope="col" className="py-2 font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((entry) => {
                const isSelected = selectedRegion?.id === entry.id;
                return (
                  <tr key={entry.id} className="border-b border-white/10 text-white/90">
                    <th scope="row" className="py-2 pr-3 font-medium">{entry.fullName}</th>
                    <td className="py-2 pr-3 font-mono tabular-nums">{formatIndicatorValue(entry.value, entry.unit)}</td>
                    <td className="py-2 pr-3 break-words font-mono text-xs text-white/85">
                      {entry.sources.length > 0 ? entry.sources.join(", ") : "No declarada"}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectRegion(entry.rawRegion)}
                        className={`min-h-10 rounded-sm border px-3 py-1.5 text-sm transition-colors cursor-pointer focus-visible:outline-none ${
                          isSelected
                            ? "bg-emerald-400 text-[#06110d] border-emerald-300 font-semibold"
                            : "bg-transparent text-white border-white/25 hover:border-emerald-300"
                        }`}
                      >
                        {isSelected ? "Seleccionada" : "Seleccionar"}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {chartData.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-3 text-white/80">No hay regiones para mostrar.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </details>

      <p className="mt-3 text-xs text-white/75">
        La tabla conserva la unidad y la fuente declaradas por el servicio; un dato ausente aparece como no disponible.
      </p>
    </section>
  );
}

"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, DataSource } from "../lib/api";
import {
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
} from "lucide-react";
import FeedbackState from "./FeedbackState";

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Maps backend sourceType to a human-readable Spanish label */
const getSourceTypeLabel = (type: string): string => {
  switch (type.toUpperCase()) {
    case "CONCENTRATION":  return "Concentración Poblacional";
    case "NETWORK":        return "Cobertura de Red";
    case "TRAINING":       return "Programas de Formación";
    case "SOCIAL":         return "Indicadores Sociales";
    case "SEED":           return "Línea de Base Homologada";
    default:               return "Otra fuente";
  }
};

/** Maps backend lastIngestionState to color and label */
const getIngestionStateProps = (state: DataSource["lastIngestionState"]) => {
  switch (state) {
    case "COMPLETED":   return { color: "text-emerald-300", dot: "bg-emerald-300", label: "Actualizada", Icon: CheckCircle2 };
    case "FAILED":      return { color: "text-rose-300",    dot: "bg-rose-300",    label: "No se completó", Icon: XCircle };
    case "IN_PROGRESS": return { color: "text-amber-300",   dot: "bg-amber-300",   label: "En curso", Icon: Loader2 };
    case "PENDING":     return { color: "text-white/80",    dot: "bg-white/70",    label: "Sin cargar", Icon: Clock };
  }
};

/** Maps backend confidenceLevel to a Spanish label */
const getConfidenceLabel = (level: DataSource["confidenceLevel"]): string => {
  switch (level) {
    case "HIGH":   return "Alta";
    case "MEDIUM": return "Media";
    case "LOW":    return "Baja";
    default:       return "No informado";
  }
};

/** Format ingestion date from ISO string */
const formatDate = (iso: string | null): string => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("es-AR", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch {
    return iso;
  }
};

// ── Component ──────────────────────────────────────────────────────────────────

export default function IngestionStatus() {
  const { data: sourceData, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["data-sources"],
    queryFn: async () => {
      const response = await apiFetch<{ sources: DataSource[] }>("/data/sources");
      return { sources: response.data.sources, isDemoData: response.isDemoData };
    },
  });

  return (
    <div className="bg-[#0b0c10] border border-white/10 rounded-sm p-4 lg:p-6 shadow-2xl flex flex-col h-full min-h-[250px] lg:min-h-[400px]">

      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 mb-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2.5 uppercase tracking-wider font-mono">
            <Layers aria-hidden="true" className="w-5 h-5 text-emerald-400" />
            <span>Fuentes e ingesta</span>
          </h2>
          <p className="text-sm text-white/75 mt-2 leading-relaxed">
            Origen y última actualización de los datos disponibles.
          </p>
        </div>
        {!isLoading && !isError && sourceData && sourceData.sources.length > 0 && (
          <button type="button" onClick={() => { void refetch(); }} disabled={isFetching} className="min-h-11 self-start rounded-sm border border-white/25 px-3 py-2 text-sm font-semibold text-white hover:border-emerald-300 disabled:cursor-wait disabled:opacity-70">
            {isFetching ? "Actualizando…" : "Actualizar estado"}
          </button>
        )}
      </div>

      {/* Loading */}
      {isLoading && <FeedbackState kind="loading" title="Cargando las fuentes" message="Estamos revisando la información disponible." />}

      {/* Error */}
      {isError && !sourceData && <FeedbackState kind="error" title="No pudimos revisar las fuentes" message="Probá de nuevo en unos minutos." retry={{ label: "Reintentar", onClick: () => { void refetch(); }, pending: isFetching }} />}

      {/* Content */}
      {!isLoading && sourceData && (
        <div className="flex-1 space-y-5">

          {isError && <FeedbackState kind="error" title="No pudimos actualizar el estado" message="Te mostramos la última información disponible. Podés volver a consultar más tarde." retry={{ label: "Actualizar estado", onClick: () => { void refetch(); }, pending: isFetching }} />}

          {sourceData.isDemoData && (
            <p role="status" className="border border-amber-300/50 bg-amber-950 px-3 py-2 text-sm font-semibold text-amber-100">
              Estos estados de ingesta son datos de demostración.
            </p>
          )}

          {/* Sources Grid */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {sourceData.sources.map((src) => {
              const stateProps = getIngestionStateProps(src.lastIngestionState);
              const StateIcon = stateProps.Icon;
              const acceptanceRate = src.rowsRead > 0
                ? Math.min(100, Math.max(0, Math.round((src.rowsInserted / src.rowsRead) * 100)))
                : null;

              return (
                <div
                  key={src.fileName}
                  className="flex min-w-0 flex-col justify-between rounded-sm border border-white/10 bg-black/60 p-4 shadow-inner transition-colors hover:border-white/20"
                >
                  {/* Source type badge + state */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 max-w-full break-words rounded-sm border border-white/10 bg-white/5 px-2 py-1 text-xs font-mono text-white/80">
                      {getSourceTypeLabel(src.sourceType)}
                    </span>
                    <span className={`text-xs font-mono font-semibold flex items-center gap-1.5 flex-shrink-0 ${stateProps.color}`}>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${stateProps.dot}`} />
                      {stateProps.label}
                    </span>
                  </div>

                  {/* Name */}
                  <h3 className="mb-1 break-words text-sm font-bold leading-snug text-white">{src.sourceName}</h3>
                  <p className="text-sm text-white/75 mb-3 leading-relaxed">{src.description}</p>

                  {/* Stats row */}
                  <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-sm border border-white/5 bg-white/[0.03] p-2">
                      <dt className="text-sm text-white/75">Revisados</dt>
                      <dd className="shrink-0 text-sm font-bold tabular-nums text-white">{src.rowsRead.toLocaleString("es-AR")}</dd>
                    </div>
                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-sm border border-emerald-500/10 bg-emerald-500/5 p-2">
                      <dt className="text-sm text-white/75">Guardados</dt>
                      <dd className="shrink-0 text-sm font-bold tabular-nums text-emerald-300">{src.rowsInserted.toLocaleString("es-AR")}</dd>
                    </div>
                    <div className={`flex min-w-0 items-center justify-between gap-2 rounded-sm border p-2 ${src.rowsRejected > 0 ? "border-rose-500/10 bg-rose-500/5" : "border-white/5 bg-white/[0.03]"}`}>
                      <dt className="text-sm text-white/75">No guardados</dt>
                      <dd className={`shrink-0 text-sm font-bold tabular-nums ${src.rowsRejected > 0 ? "text-rose-300" : "text-white/75"}`}>{src.rowsRejected.toLocaleString("es-AR")}</dd>
                    </div>
                  </dl>

                  {/* Footer: date + confidence + acceptance rate */}
                  <div className="pt-3 border-t border-white/5 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-x-2 text-xs font-mono text-white/75">
                      <span>Última actualización:</span>
                      <span className="text-right text-white/90" suppressHydrationWarning>{formatDate(src.lastIngestionFinishedAt)}</span>
                    </div>
                    <div className="flex flex-wrap items-start justify-between gap-x-2 text-xs font-mono text-white/75">
                      <span>Confianza de los datos:</span>
                      <span className="text-right text-white/90">{getConfidenceLabel(src.confidenceLevel)}</span>
                    </div>
                    {/* Acceptance rate progress bar */}
                    <div className="mt-1">
                      <div className="flex flex-wrap justify-between gap-x-2 text-xs font-mono text-white/75 mb-1">
                        <span>Datos guardados</span>
                        <span>{acceptanceRate === null ? "No disponible" : `${acceptanceRate}%`}</span>
                      </div>
                      {acceptanceRate !== null && (
                        <div
                          role="meter"
                          aria-label={`Porcentaje de datos guardados de ${src.sourceName}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={acceptanceRate}
                          aria-valuetext={`${acceptanceRate}%`}
                          className="w-full h-2 bg-white/15 rounded-full overflow-hidden"
                        >
                          <div className="h-full rounded-full bg-emerald-300" style={{ width: `${acceptanceRate}%` }} />
                        </div>
                      )}
                    </div>
                    {/* Error message if any */}
                    {src.lastIngestionState === "FAILED" && (
                      <div role="alert" className="flex items-start gap-1.5 text-sm text-rose-300 bg-rose-500/5 border border-rose-500/25 p-2 rounded-sm mt-1">
                        <StateIcon aria-hidden="true" className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="min-w-0">La última carga no se completó. Los datos podrían estar desactualizados.</span>
                      </div>
                    )}
                    {src.lastIngestionState === "PENDING" && <p className="text-sm text-white/75">Todavía no hay datos de esta fuente.</p>}
                  </div>
                </div>
              );
            })}
          </div>

          {sourceData.sources.length === 0 && (
            <FeedbackState kind="empty" title="Todavía no hay fuentes cargadas" message="Cuando haya datos disponibles, vas a poder consultar su origen y su última actualización acá." />
          )}
          <p className="border-t border-white/15 pt-3 text-sm text-white/75 leading-relaxed">
            Las fechas y cantidades muestran la última actualización registrada para cada fuente.
          </p>

        </div>
      )}

    </div>
  );
}

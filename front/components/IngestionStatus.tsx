"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, DataSource } from "../lib/api";
import {
  Layers,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
} from "lucide-react";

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
    case "COMPLETED":   return { color: "text-emerald-400", dot: "bg-emerald-400", label: "Completado",  Icon: CheckCircle2 };
    case "FAILED":      return { color: "text-rose-400",    dot: "bg-rose-400",    label: "Fallido",     Icon: XCircle };
    case "IN_PROGRESS": return { color: "text-amber-400",   dot: "bg-amber-400",   label: "En Progreso", Icon: Loader2 };
    case "PENDING":     return { color: "text-white/80",    dot: "bg-white/70",    label: "Pendiente",   Icon: Clock };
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
  const { data: sourceData, isLoading, isError } = useQuery({
    queryKey: ["data-sources"],
    queryFn: async () => {
      const response = await apiFetch<{ sources: DataSource[] }>("/data/sources");
      return { sources: response.data.sources, isDemoData: response.isDemoData };
    },
  });

  return (
    <div className="bg-[#0b0c10] border border-white/10 rounded-sm p-4 lg:p-6 shadow-2xl flex flex-col h-full min-h-[250px] lg:min-h-[400px]">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10 mb-5">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2.5 uppercase tracking-wider font-mono">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>Fuentes de Datos e Ingesta</span>
          </h2>
          <p className="text-sm text-white/75 mt-2 leading-relaxed">
            Estado y trazabilidad declarados para los conjuntos de datos.
          </p>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div role="status" aria-live="polite" className="flex-1 flex justify-center items-center py-12 text-white/80 text-sm font-mono uppercase tracking-wider">
          <div aria-hidden="true" className="w-4 h-4 border-t-2 border-emerald-400 rounded-full animate-spin mr-3" />
          <span>Cargando fuentes de datos...</span>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div role="alert" className="flex-1 flex flex-col justify-center items-center py-10 border border-white/10 bg-black/20 p-5 rounded-sm text-center font-mono">
          <AlertCircle aria-hidden="true" className="w-8 h-8 text-rose-400 mb-3" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2">No se pudo actualizar el estado</h3>
          <p className="text-sm text-white/80 max-w-sm leading-relaxed">
            No se pudo obtener el estado de las fuentes de datos. Verifique su conexión a internet e intente de nuevo.
          </p>
        </div>
      )}

      {/* Content */}
      {!isLoading && !isError && sourceData && (
        <div className="flex-1 space-y-5">

          {sourceData.isDemoData && (
            <p role="status" className="border border-amber-300/50 bg-amber-950 px-3 py-2 text-sm font-semibold text-amber-100">
              Estos estados de ingesta son datos de demostración.
            </p>
          )}

          {/* Sources Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {sourceData.sources.map((src) => {
              const stateProps = getIngestionStateProps(src.lastIngestionState);
              const StateIcon = stateProps.Icon;
              const acceptanceRate = src.rowsRead > 0
                ? Math.min(100, Math.max(0, Math.round((src.rowsInserted / src.rowsRead) * 100)))
                : null;

              return (
                <div
                  key={src.fileName}
                  className="bg-black/60 p-4 rounded-sm border border-white/5 hover:border-white/10 transition-colors flex flex-col justify-between shadow-inner"
                >
                  {/* Source type badge + state */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs bg-white/5 border border-white/10 text-white/75 px-2 py-0.5 rounded-sm font-mono uppercase tracking-wider truncate max-w-[150px]">
                      {getSourceTypeLabel(src.sourceType)}
                    </span>
                    <span className={`text-xs font-mono font-semibold flex items-center gap-1.5 flex-shrink-0 ${stateProps.color}`}>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${stateProps.dot} ${src.lastIngestionState === "IN_PROGRESS" ? "animate-pulse" : ""}`} />
                      {stateProps.label}
                    </span>
                  </div>

                  {/* Name */}
                  <h3 className="text-sm font-bold text-white mb-1 leading-snug line-clamp-1 overflow-hidden">{src.sourceName}</h3>
                  <p className="text-sm text-white/75 mb-3 leading-relaxed">{src.description}</p>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-2 text-center mb-3">
                    <div className="bg-white/[0.03] rounded-sm p-1.5 border border-white/5 min-w-0 overflow-hidden">
                      <div className="text-xs font-bold text-white truncate">{src.rowsRead.toLocaleString()}</div>
                      <div className="text-xs text-white/75 uppercase tracking-wider">Leídos</div>
                    </div>
                    <div className="bg-emerald-500/5 rounded-sm p-1.5 border border-emerald-500/10 min-w-0 overflow-hidden">
                      <div className="text-xs font-bold text-emerald-400 truncate">{src.rowsInserted.toLocaleString()}</div>
                      <div className="text-xs text-white/75 uppercase tracking-wider">Insertados</div>
                    </div>
                    <div className={`rounded-sm p-1.5 border min-w-0 overflow-hidden ${src.rowsRejected > 0 ? "bg-rose-500/5 border-rose-500/10" : "bg-white/[0.03] border-white/5"}`}>
                      <div className={`text-xs font-bold truncate ${src.rowsRejected > 0 ? "text-rose-400" : "text-white/75"}`}>{src.rowsRejected.toLocaleString()}</div>
                      <div className="text-xs text-white/75 uppercase tracking-wider">Rechazados</div>
                    </div>
                  </div>

                  {/* Footer: date + confidence + acceptance rate */}
                  <div className="pt-3 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-white/75 font-mono">
                      <span>Última ingesta:</span>
                      <span className="text-white/90" suppressHydrationWarning>{formatDate(src.lastIngestionFinishedAt)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-white/75 font-mono">
                      <span>Nivel de confianza informado:</span>
                      <span className="text-white/90">{getConfidenceLabel(src.confidenceLevel)}</span>
                    </div>
                    {/* Acceptance rate progress bar */}
                    <div className="mt-1">
                      <div className="flex justify-between text-xs text-white/75 font-mono mb-1">
                        <span>Tasa de aceptación</span>
                        <span>{acceptanceRate === null ? "No disponible" : `${acceptanceRate}%`}</span>
                      </div>
                      {acceptanceRate !== null && (
                        <div
                          role="meter"
                          aria-label={`Tasa de aceptación de ${src.sourceName}`}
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
                    {src.errorMessage && (
                      <div role="alert" className="flex items-start gap-1.5 text-sm text-rose-300 bg-rose-500/5 border border-rose-500/25 p-2 rounded-sm mt-1">
                        <StateIcon aria-hidden="true" className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="min-w-0">{src.errorMessage}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {sourceData.sources.length === 0 && (
            <p role="status" className="border border-white/15 bg-black/20 p-4 text-sm text-white/80">
              El servicio no informó fuentes de datos para mostrar.
            </p>
          )}
          <p className="border-t border-white/15 pt-3 text-sm text-white/75 leading-relaxed">
            Las fechas, cantidades y niveles de confianza de cada fuente corresponden a los valores informados por el servicio de ingesta.
          </p>

        </div>
      )}

    </div>
  );
}

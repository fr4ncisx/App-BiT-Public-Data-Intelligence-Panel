"use client";

import React from "react";
import AppShell from "../../components/AppShell";
import IngestionStatus from "../../components/IngestionStatus";

export default function SourcesPage() {
  return (
    <AppShell>
      <div className="max-w-2xl space-y-1 pb-1">
        <h2 className="text-lg font-semibold text-white tracking-tight font-sans">
          Trazabilidad de fuentes e ingesta
        </h2>
        <p className="text-sm text-white/75 leading-relaxed font-sans">
          Verificá qué conjuntos de datos respaldan el panel, cuándo se actualizaron por última vez, cuántos registros se procesaron y qué porcentaje superó las validaciones de calidad.
        </p>
      </div>

      <div className="w-full flex-1">
        <IngestionStatus />
      </div>
    </AppShell>
  );
}

"use client";

import React from "react";
import { RefreshCw } from "lucide-react";

export function TerritorialLoadingView() {
  return (
    <div aria-busy="true" className="flex-1 flex flex-col items-center justify-center font-mono gap-4 py-20">
      <div aria-hidden="true" className="w-9 h-9 border-2 border-white/15 border-t-emerald-400 rounded-full animate-spin" />
      <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-emerald-300 font-semibold font-sans">
        Sincronizando evidencia territorial…
      </p>
    </div>
  );
}

interface TerritorialErrorViewProps {
  catalogError: boolean;
  regionsError: boolean;
  onRetry: () => void;
}

export function TerritorialErrorView({ catalogError, regionsError, onRetry }: TerritorialErrorViewProps) {
  const isRegionsOnly = regionsError && !catalogError;
  const errorTitle = isRegionsOnly
    ? "No se pudieron cargar todos los datos"
    : "No se pudieron cargar los datos";
  const errorDescription = isRegionsOnly
    ? "Algunos datos del territorio no se pudieron obtener. Verifique su conexión a internet y recargue la página."
    : "Los datos del territorio no se pudieron obtener del servidor. Verifique su conexión a internet y recargue la página.";

  return (
    <div className="flex-1 flex flex-col p-6 justify-center items-center">
      <div className="max-w-xl w-full bg-[#0b0c10] border border-white/10 rounded-sm p-8 space-y-5">
        <div className="text-rose-400">
          <svg viewBox="0 0 120 120" fill="none" className="w-20 h-20 mx-auto">
            <circle cx="60" cy="60" r="56" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
            <rect x="56" y="70" width="8" height="20" rx="2" fill="currentColor" fillOpacity="0.3" />
            <rect x="52" y="88" width="16" height="4" rx="2" fill="currentColor" fillOpacity="0.2" />
            <path d="M40 50 C40 35 80 35 80 50 L72 50 C72 42 48 42 48 50 Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
            <path d="M38 38 C38 25 82 25 82 38" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" strokeDasharray="4 4" />
            <path d="M32 30 C32 14 88 14 88 30" stroke="currentColor" strokeOpacity="0.15" strokeWidth="1.5" strokeDasharray="4 4" />
            <line x1="46" y1="20" x2="54" y2="28" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
            <line x1="54" y1="20" x2="46" y2="28" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
            <line x1="66" y1="20" x2="74" y2="28" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
            <line x1="74" y1="20" x2="66" y2="28" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <h2 className="text-base font-bold text-white font-sans text-center">
          {errorTitle}
        </h2>
        <p role="alert" className="text-sm text-white/80 font-sans leading-relaxed text-center">
          {errorDescription}
        </p>
        <button
          type="button"
          onClick={onRetry}
          aria-label="Volver a cargar los datos"
          className="w-full px-5 py-2.5 bg-white text-[#060606] hover:bg-white/90 font-semibold text-sm rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-2 font-sans"
        >
          <RefreshCw className="w-4 h-4" />
          Recargar
        </button>
      </div>
    </div>
  );
}

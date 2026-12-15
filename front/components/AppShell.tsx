"use client";

import React from "react";
import DashboardHeader from "./DashboardHeader";

interface AppShellProps {
  children: React.ReactNode;
  isDemoData?: boolean;
}

export default function AppShell({ children, isDemoData = false }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#060606] text-white/90 flex flex-col font-sans selection:bg-emerald-400/20 selection:text-white">
      <a href="#main-content" className="skip-link">
        Ir al contenido principal
      </a>
      <DashboardHeader />

      {isDemoData && (
        <div role="status" aria-live="polite" className="border-y border-amber-300/60 bg-amber-950 px-4 py-2.5 text-sm font-medium text-amber-100">
          Estás viendo datos de demostración porque no se pudo conectar con el servicio. No uses estos valores como datos reales.
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 px-4 sm:px-6 pt-4 pb-8 sm:pb-10 flex flex-col gap-4">
        {children}
      </main>

      <footer className="mt-6 border-t border-white/15 bg-[#090a0d] px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-white/65 font-sans gap-2">
        <span>BiT.INTELLIGENCE · Panel ejecutivo de indicadores territoriales · Florianópolis, SC</span>
        <span className="font-mono text-[11px] text-white/55">© 2026</span>
      </footer>
    </div>
  );
}

"use client";

import React from "react";
import DashboardHeader from "./DashboardHeader";
import { DashboardStateProvider } from "./DashboardState";
import PageTransition from "./PageTransition";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardStateProvider>
      <div className="flex min-h-screen flex-col bg-[#060606] text-white/90 selection:bg-white/20 selection:text-white">
        <a href="#main-content" className="skip-link">Ir al contenido principal</a>
        <DashboardHeader />
        <PageTransition>{children}</PageTransition>
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-white/15 bg-black/50 px-6 py-3.5 text-xs font-mono uppercase tracking-widest text-white/75 sm:flex-row">
          <span>© 2026 BiT.INTELLIGENCE · Florianópolis, SC</span>
        </footer>
      </div>
    </DashboardStateProvider>
  );
}

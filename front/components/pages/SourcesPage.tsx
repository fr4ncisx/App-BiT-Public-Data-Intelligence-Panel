import React from "react";
import IngestionStatus from "../IngestionStatus";

export default function SourcesPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <header>
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">Origen y actualización</p>
        <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Fuentes de datos</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">Revisá de dónde vienen los datos y cuándo se actualizaron por última vez.</p>
      </header>
      <IngestionStatus />
    </main>
  );
}

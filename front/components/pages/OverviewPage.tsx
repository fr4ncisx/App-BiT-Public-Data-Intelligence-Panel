"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Bot, MapPinned, Layers } from "lucide-react";
import FeedbackState from "../FeedbackState";
import { useCatalogQuery, useSyncDashboardFilters } from "../../lib/dashboard-queries";

const destinations = [
  { href: "/regions", title: "Explorar regiones", description: "Consultá el mapa y los datos de cada zona.", Icon: MapPinned },
  { href: "/indicators", title: "Comparar indicadores", description: "Revisá los valores por dimensión y franja horaria.", Icon: BarChart3 },
  { href: "/insights", title: "Preguntar a la IA", description: "Hacé una consulta y explorá la evidencia disponible.", Icon: Bot },
  { href: "/sources", title: "Revisar las fuentes", description: "Conocé el origen y el estado de los datos.", Icon: Layers },
];

export default function OverviewPage() {
  const catalogQuery = useCatalogQuery();
  useSyncDashboardFilters(catalogQuery.data);
  const catalog = catalogQuery.data;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:space-y-8 lg:py-8">
      <header className="max-w-3xl">
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">BiT.Intelligence</p>
        <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Resumen territorial</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/75">
          Explorá información pública de Florianópolis y encontrá la evidencia que necesitás para comparar sus regiones.
        </p>
      </header>

      {catalog?.isDemoData && (
        <p role="status" className="border border-amber-300/50 bg-amber-950/70 px-4 py-3 text-sm text-amber-100">
          Estás viendo datos de demostración. No representan información actual.
        </p>
      )}

      {catalogQuery.isError && (
        <FeedbackState
          kind="error"
          title="No pudimos actualizar el resumen"
          message="Probá de nuevo en unos minutos. Podés seguir usando las demás secciones."
          retry={{ label: "Reintentar", onClick: () => { void catalogQuery.refetch(); }, pending: catalogQuery.isFetching }}
        />
      )}

      {catalogQuery.isLoading && (
        <FeedbackState kind="loading" title="Cargando el resumen" message="Estamos preparando los datos disponibles." />
      )}

      {catalog && (
        <section aria-labelledby="overview-counts-title" className="space-y-3">
          <h2 id="overview-counts-title" className="text-lg font-semibold text-white">Datos disponibles</h2>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Regiones del catálogo", value: catalog.regions.length },
              { label: "Indicadores", value: catalog.indicatorTypes.length },
              { label: "Franjas horarias", value: catalog.periods.length },
              { label: "Fuentes catalogadas", value: catalog.sources.length },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-sm border border-white/10 bg-[#0b0c10] p-4">
                <dt className="text-sm leading-relaxed text-white/75">{label}</dt>
                <dd className="mt-2 text-2xl font-semibold tabular-nums text-white">{value}</dd>
              </div>
            ))}
          </dl>
          {catalog.sources.length === 0 && (
            <FeedbackState
              kind="empty"
              title="Todavía no hay fuentes disponibles"
              message="Cuando se agreguen datos, vas a poder revisar su origen y estado en esta sección."
              href={{ label: "Ver fuentes e ingesta", target: "/sources" }}
            />
          )}
        </section>
      )}

      <section aria-labelledby="overview-destinations-title" className="space-y-3">
        <h2 id="overview-destinations-title" className="text-lg font-semibold text-white">¿Qué querés explorar?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {destinations.map(({ href, title, description, Icon }) => (
            <Link key={href} href={href} className="group flex min-h-36 flex-col rounded-sm border border-white/10 bg-[#0b0c10] p-4 transition-colors hover:border-emerald-300/50 hover:bg-white/[0.04] focus-visible:outline-none">
              <span className="flex items-center justify-between gap-3">
                <Icon aria-hidden="true" className="h-5 w-5 text-emerald-300" />
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-white/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none" />
              </span>
              <span className="mt-4 font-semibold text-white">{title}</span>
              <span className="mt-1 text-sm leading-relaxed text-white/70">{description}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

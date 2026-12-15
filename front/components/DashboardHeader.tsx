"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Análisis IA" },
  { href: "/indicators/", label: "Indicadores" },
  { href: "/sources/", label: "Fuentes" },
];

export default function DashboardHeader() {
  const pathname = usePathname() ?? "/";

  const isRouteActive = (href: string) => {
    if (href === "/") {
      return pathname === "/" || pathname === "";
    }
    const base = href.replace(/\/$/, "");
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  return (
    <header className="border-b border-white/15 bg-[#0b0c10] sticky top-0 z-40 px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-6 min-h-14">
        <Link href="/" className="flex items-center gap-2.5 py-2.5 rounded-sm">
          <div className="w-7 h-7 bg-white text-[#060606] flex items-center justify-center font-bold font-mono text-xs rounded-sm flex-shrink-0">
            BiT
          </div>
          <h1 className="text-sm font-bold tracking-tight text-white font-mono">
            BiT.INTELLIGENCE
          </h1>
        </Link>

        <nav aria-label="Navegación principal" className="flex flex-wrap items-stretch gap-6">
          {NAV_ITEMS.map(({ href, label }) => {
            const active = isRouteActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`py-2.5 sm:py-0 sm:min-h-14 inline-flex items-center border-b-2 text-sm font-sans transition-colors whitespace-nowrap ${
                  active
                    ? "border-emerald-400 text-white font-semibold"
                    : "border-transparent text-white/65 hover:text-white font-medium"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

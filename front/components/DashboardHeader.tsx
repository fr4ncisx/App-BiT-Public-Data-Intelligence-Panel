"use client";

import React from "react";
import Link from "next/link";
import PrimaryNavigation from "./PrimaryNavigation";

export default function DashboardHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/75 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3">
        <Link href="/overview" className="flex min-w-0 items-center gap-3.5 rounded-sm focus-visible:outline-none">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-white font-mono text-sm font-bold tracking-tighter text-black">BiT</span>
          <span className="min-w-0">
            <span className="block truncate font-mono text-sm font-bold uppercase tracking-[0.16em] text-white sm:text-base sm:tracking-[0.25em]">BiT.INTELLIGENCE</span>
            <span className="mt-1 hidden font-mono text-xs uppercase tracking-wider text-white/75 sm:block">Evidencia territorial y brechas socio-digitales</span>
          </span>
        </Link>
        <PrimaryNavigation />
      </div>
    </header>
  );
}

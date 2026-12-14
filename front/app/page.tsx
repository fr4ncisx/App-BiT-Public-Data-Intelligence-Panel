"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/overview");
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#060606] px-4 text-center text-white">
      <h1 className="text-xl font-semibold">Abriendo el resumen territorial</h1>
      <p className="text-sm text-white/75">Si no cambia la página, podés continuar manualmente.</p>
      <Link href="/overview" className="min-h-11 rounded-sm border border-white/30 px-4 py-2 text-sm font-semibold text-emerald-200 underline underline-offset-4">
        Ir al resumen
      </Link>
    </main>
  );
}

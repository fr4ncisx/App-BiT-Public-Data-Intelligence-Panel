"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";

const sectionLinks = [
  { href: "/regions", label: "Regiones" },
  { href: "/indicators", label: "Indicadores" },
  { href: "/insights", label: "Análisis IA" },
  { href: "/sources", label: "Fuentes de datos" },
];

export default function PrimaryNavigation() {
  const pathname = usePathname();
  const activePath = pathname.replace(/\/+$/, "") || "/";
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isOpen = openPath === pathname;
  const reduceMotion = useReducedMotion();
  const navigationRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!navigationRef.current?.contains(event.target as Node)) setOpenPath(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenPath(null);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const currentSection = sectionLinks.some((link) => link.href === activePath);

  return (
    <nav ref={navigationRef} aria-label="Navegación principal" className="relative ml-auto">
      <ul className="flex flex-wrap items-center justify-end gap-1">
        <li>
          <Link
            href="/overview"
            aria-current={activePath === "/overview" ? "page" : undefined}
            className={`min-h-11 inline-flex items-center rounded-sm px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/10 focus-visible:outline-none ${activePath === "/overview" ? "text-emerald-200" : "text-white/85"}`}
          >
            Resumen
          </Link>
        </li>
        <li className="relative">
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={isOpen}
            aria-controls={isOpen ? "section-links" : undefined}
            onClick={() => setOpenPath(isOpen ? null : pathname)}
            className={`min-h-11 inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-sm font-semibold transition-colors hover:border-emerald-300 hover:bg-white/5 focus-visible:outline-none ${currentSection ? "border-emerald-300/60 text-emerald-200" : "border-white/25 text-white/90"}`}
          >
            Secciones
            <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} />
          </button>
          <AnimatePresence initial={false}>
            {isOpen && (
              <motion.ul
                id="section-links"
                aria-label="Secciones"
                aria-hidden={!isOpen}
                inert={!isOpen}
                initial={reduceMotion ? false : { opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -5 }}
                transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
                className="absolute right-0 top-full z-50 mt-2 grid w-64 max-w-[calc(100vw-2rem)] gap-1 rounded-sm border border-white/15 bg-[#0b0c10] p-2 shadow-2xl"
              >
                {sectionLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={activePath === href ? "page" : undefined}
                      onClick={() => {
                        setOpenPath(null);
                        triggerRef.current?.focus({ preventScroll: true });
                      }}
                      className={`flex min-h-11 items-center rounded-sm px-3 py-2 text-sm transition-colors hover:bg-white/10 focus-visible:outline-none ${activePath === href ? "bg-emerald-500/10 text-emerald-200" : "text-white/90"}`}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </li>
      </ul>
    </nav>
  );
}

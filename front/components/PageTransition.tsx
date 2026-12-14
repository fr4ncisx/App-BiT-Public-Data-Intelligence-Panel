"use client";

import React, { useRef } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const previousPathname = useRef(pathname);
  const focusCurrentPage = () => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    document.querySelector<HTMLElement>("#main-content h1")?.focus({ preventScroll: true });
  };

  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.div
        key={pathname}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}
        onAnimationComplete={focusCurrentPage}
        className="flex-1"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

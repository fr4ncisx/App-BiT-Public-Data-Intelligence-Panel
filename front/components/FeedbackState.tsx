import React, { useId } from "react";
import Link from "next/link";
import { AlertCircle, LoaderCircle, RefreshCw } from "lucide-react";

interface FeedbackStateProps {
  kind: "loading" | "error" | "empty";
  title: string;
  message: string;
  retry?: { label: string; onClick: () => void; pending?: boolean };
  href?: { label: string; target: string };
}

export default function FeedbackState({ kind, title, message, retry, href }: FeedbackStateProps) {
  const Icon = kind === "loading" ? LoaderCircle : kind === "error" ? AlertCircle : null;
  const titleId = useId();

  return (
    <section
      role={kind === "error" ? "alert" : undefined}
      aria-busy={kind === "loading"}
      aria-labelledby={titleId}
      className={`rounded-sm border p-5 sm:p-6 ${kind === "error" ? "border-rose-400/35 bg-rose-950/25" : "border-white/15 bg-white/[0.03]"}`}
    >
      <div className="flex items-start gap-3">
        {Icon && <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${kind === "error" ? "text-rose-300" : "text-emerald-300"}`} />}
        <div className="min-w-0">
          <h2 id={titleId} className="font-semibold text-white">{title}</h2>
          <p role={kind === "error" ? undefined : "status"} className="mt-1 text-sm leading-relaxed text-white/80">{message}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {retry && (
              <button
                type="button"
                onClick={retry.onClick}
                disabled={retry.pending}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-white/30 px-3 py-2 text-sm font-semibold text-white hover:border-emerald-300 disabled:cursor-wait disabled:opacity-70"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                {retry.pending ? "Actualizando…" : retry.label}
              </button>
            )}
            {href && <Link href={href.target} className="inline-flex min-h-11 items-center rounded-sm px-3 py-2 text-sm font-semibold text-emerald-200 underline underline-offset-4 hover:text-white">{href.label}</Link>}
          </div>
        </div>
      </div>
    </section>
  );
}

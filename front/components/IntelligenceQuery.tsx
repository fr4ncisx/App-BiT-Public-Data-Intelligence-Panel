"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { apiFetch, AiAnswer, apiFetchSuggestedQuestions } from "../lib/api";
import {
  Sparkles,
  Send,
  AlertCircle,
  MapPin,
  Map as MapIcon,
  RefreshCw,
  Plus,
  TrendingUp,
  Users,
  Wifi,
  BookOpen,
  ChevronRight,
  User,
  Bot,
} from "lucide-react";

// ── Types ───────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  query?: string;
  replyToId?: string;
  answer?: AiAnswer;
  loading?: boolean;
  error?: string;
  demoData?: boolean;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const normalizeRegionCode = (code: string): string => {
  const u = code.toUpperCase();
  if (u.includes("CBD") || u.includes("BEIRAMAR") || u.includes("TRINDADE") || u.includes("CENTRO") || u.includes("HISTORICO")) return "centro";
  if (u.includes("SC401") || u.includes("INGLESES") || u.includes("JURERE") || u.includes("NORTE")) return "norte";
  if (u.includes("LAGOA") || u.includes("BARRA") || u.includes("LESTE")) return "leste";
  if (u.includes("CAMPECHE") || u.includes("SANTO_AMARO") || u.includes("SUL") || u.includes("GOV_CELSO")) return "sul";
  if (u.includes("ESTREITO") || u.includes("CONTINENTE") || u.includes("SAO_JOSE") || u.includes("PALHOCA")) return "continente";
  const l = code.toLowerCase();
  if (l.includes("norte")) return "norte";
  if (l.includes("centro") || l.includes("historico")) return "centro";
  if (l.includes("sul") || l.includes("campeche")) return "sul";
  if (l.includes("leste") || l.includes("lagoa")) return "leste";
  if (l.includes("continente") || l.includes("estreito")) return "continente";
  return "";
};

const SUGGESTED_ICONS: React.FC<{ className?: string }>[] = [
  TrendingUp,
  Users,
  Wifi,
  BookOpen,
];

const SUGGESTED_CATEGORIES = ["Brechas", "Mentoría", "Conectividad", "Formación"];

let msgCounter = 0;
const nextId = () => `msg-${++msgCounter}-${Date.now()}`;

function AnalysisProgress() {
  return (
    <div className="relative overflow-hidden bg-black/60 border border-emerald-500/20 rounded-sm px-4 py-3 rounded-bl-sm">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent" />

      <div className="relative flex items-center gap-2 mb-2.5">
        <span aria-hidden="true" className="relative flex h-5 w-5 items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-emerald-400/40 animate-ping-slow motion-reduce:animate-none" />
          <Bot className="relative h-3.5 w-3.5 text-emerald-300" />
        </span>
        <span className="text-sm font-mono text-emerald-200 uppercase tracking-widest">Preparando tu respuesta</span>
        <span className="rounded-sm border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-widest text-emerald-300">
          IA
        </span>
      </div>

      <div aria-hidden="true" className="relative space-y-2">
        <div className="skeleton-shimmer h-3 w-full rounded-sm" />
        <div className="skeleton-shimmer h-3 w-[88%] rounded-sm" />
        <div className="skeleton-shimmer h-3 w-[62%] rounded-sm" />
      </div>
    </div>
  );
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface IntelligenceQueryProps {
  onNavigateToRegion?: (regionName: string) => void;
  onAiAnswer?: (regions: string[]) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function IntelligenceQuery({ onNavigateToRegion, onAiAnswer }: IntelligenceQueryProps) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);
  const [suggestionsError, setSuggestionsError] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [showAllRegions, setShowAllRegions] = useState<Record<string, boolean>>({});
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isUserAtBottomRef = useRef(true);

  useEffect(() => {
    apiFetchSuggestedQuestions().then((qs) => {
      setSuggestions(qs);
      setSuggestionsError(false);
    }).catch(() => {
      setSuggestions([]);
      setSuggestionsError(true);
    }).finally(() => {
      setSuggestionsLoading(false);
    });
  }, []);

  // Track if user is near bottom of chat
  const handleScroll = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    isUserAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  // Scroll only the chat container, never the page
  const scrollChatToBottom = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    el.scrollTo({ top: el.scrollHeight, behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  // Auto-scroll only if user was already near bottom
  useEffect(() => {
    if (isUserAtBottomRef.current) {
      scrollChatToBottom();
    }
  }, [messages]);

  const handleQuerySubmit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsgId = nextId();
    const assistantMsgId = nextId();

    // Add user message + loading assistant message
    isUserAtBottomRef.current = true; // Force scroll on user action
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", query: trimmed },
      { id: assistantMsgId, role: "assistant", query: trimmed, replyToId: userMsgId, loading: true },
    ]);
    setQuery("");
    setStatusMessage("Estamos preparando tu respuesta.");
    // Keep focus on the input without scrolling the page; the messages effect scrolls the chat container
    inputRef.current?.focus({ preventScroll: true });

    try {
      const res = await apiFetch<AiAnswer>("/data/queries", {
        method: "POST",
        body: JSON.stringify({ query: trimmed, language: "ES" }),
      });
      const ans = res.data;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? { ...m, loading: false, answer: ans, demoData: res.isDemoData } : m
        )
      );
      setStatusMessage(res.isDemoData
        ? "Esta respuesta usa datos de ejemplo y puede no reflejar información actual."
        : "La respuesta está lista.");

      if (ans.regions?.length) {
        const zones = [...new Set(ans.regions.flatMap((r) => {
          const code = normalizeRegionCode(r.regionCode);
          return code ? [code] : [];
        }))];
        onAiAnswer?.(zones);
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                loading: false,
                error: "No pudimos preparar la respuesta. Podés volver a intentarlo o explorar los indicadores.",
              }
            : m
        )
      );
      setStatusMessage("");
    }
  };

  const handleClear = () => {
    setMessages([]);
    onAiAnswer?.([]);
    setStatusMessage("Conversación limpia.");
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  };

  const handleRetry = (message: ChatMessage) => {
    if (!message.query) return;
    setMessages((prev) => prev.filter((item) => item.id !== message.id && item.id !== message.replyToId));
    handleQuerySubmit(message.query);
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="bg-[#0b0c10] border border-white/10 rounded-sm shadow-2xl flex flex-col h-full min-h-[300px] lg:min-h-[500px] relative overflow-hidden">

      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none" />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="px-5 pt-4 pb-3 border-b border-white/8 flex-shrink-0 relative z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Análisis IA
            </h2>
          </div>
          {!isEmpty && (
            <button
              type="button"
              onClick={handleClear}
              className="min-h-11 inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border border-white/20 bg-white/[0.04] px-3 text-[11px] font-mono uppercase tracking-widest text-white/85 transition-colors cursor-pointer hover:border-emerald-400/60 hover:bg-emerald-500/10 hover:text-emerald-200"
            >
              <Plus className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              Nueva conversación
            </button>
          )}
        </div>
        {isEmpty && (
          <p className="text-xs text-white/75 mt-1.5 font-sans leading-relaxed">
            Escribí una pregunta sobre brechas, zonas o indicadores del territorio.
          </p>
        )}
      </div>

      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {statusMessage}
      </p>

      {/* ── Body (scrollable) ───────────────────────────────────────────────── */}
      <div
        ref={chatContainerRef}
        onScroll={handleScroll}
        role="region"
        aria-label="Conversación del análisis"
        aria-busy={messages.some((message) => message.loading)}
        className="flex-1 overflow-y-auto min-h-0 relative z-10"
      >

        {/* Empty state — guide + suggested queries */}
        {isEmpty && (
          <div className="p-4 space-y-4">

            {/* How-to-use mini guide */}
            <div className="bg-emerald-500/5 border border-emerald-500/15 rounded-sm px-4 py-3 space-y-2">
              <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-bold block">
                Cómo usarlo
              </span>
              <ul className="space-y-1.5 text-xs text-white/75 font-sans">
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3 h-3 text-emerald-300 flex-shrink-0 mt-0.5" />
                  Escribí una pregunta en lenguaje natural sobre el territorio
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3 h-3 text-emerald-300 flex-shrink-0 mt-0.5" />
                  La IA analiza los indicadores y destaca las zonas relevantes en el mapa
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3 h-3 text-emerald-300 flex-shrink-0 mt-0.5" />
                  Elegí una región del resultado para verla en el mapa
                </li>
              </ul>
            </div>

            {/* Categorized suggestions */}
            <div className="space-y-2">
              <span className="text-[10px] font-mono text-white/75 uppercase tracking-widest font-bold block">
                Preguntas frecuentes
              </span>
            {suggestionsLoading ? (
                <div role="status" aria-live="polite" className="flex flex-col gap-2 text-sm text-white/80">
                  <span>Cargando sugerencias…</span>
                  <div aria-hidden="true" className="flex flex-col gap-2">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="bg-white/[0.02] border border-white/10 px-3.5 py-3 rounded-sm">
                        <div className="skeleton-shimmer h-3 w-24 rounded-sm mb-2" />
                        <div className="skeleton-shimmer h-3 w-full rounded-sm" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : suggestions.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {suggestions.map((text, idx) => {
                    const Icon = SUGGESTED_ICONS[idx % SUGGESTED_ICONS.length];
                    const category = SUGGESTED_CATEGORIES[idx % SUGGESTED_CATEGORIES.length];
                    return (
                      <button
                        type="button"
                        key={text}
                        onClick={() => handleQuerySubmit(text)}
                        className="group text-left bg-white/[0.02] hover:bg-emerald-500/5 border border-white/6 hover:border-emerald-500/20 px-3.5 py-3 rounded-sm transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Icon className="w-3.5 h-3.5 text-white/75 group-hover:text-emerald-400 flex-shrink-0 transition-colors" />
                          <span className="text-[10px] font-mono text-white/75 group-hover:text-emerald-300 uppercase tracking-widest transition-colors">
                            {category}
                          </span>
                        </div>
                        <p className="text-xs text-white/65 group-hover:text-white/85 font-sans leading-relaxed transition-colors">
                          {text}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p role="status" className="rounded-sm border border-white/10 bg-white/[0.02] px-3.5 py-3 text-sm leading-relaxed text-white/75">
                  {suggestionsError ? "No pudimos cargar sugerencias. Igual podés escribir tu pregunta." : "No hay sugerencias por ahora. Podés escribir tu pregunta."}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Chat thread */}
        {!isEmpty && (
          <div className="p-4 space-y-4">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "user" ? (
                  /* User bubble — right aligned */
                  <div className="max-w-[85%] bg-emerald-500/10 border border-emerald-500/20 rounded-sm px-3.5 py-2.5 rounded-br-sm">
                    <div className="flex items-center gap-1.5 mb-1">
                      <User className="w-3 h-3 text-emerald-300" />
                      <span className="text-[10px] font-mono text-emerald-300 uppercase tracking-widest">Tú</span>
                    </div>
                    <p className="text-xs text-white/80 font-sans leading-relaxed">
                      {msg.query}
                    </p>
                  </div>
                ) : (
                  /* Assistant bubble — left aligned */
                  <div className="max-w-[90%] space-y-2">
                    {msg.loading ? (
                      /* Loading state */
                      <AnalysisProgress />
                    ) : msg.error ? (
                      /* Error state */
                      <div role="alert" className="bg-rose-500/8 border border-rose-500/35 rounded-sm px-4 py-3 rounded-bl-sm relative overflow-hidden">
                        <div className="absolute top-0 left-0 bottom-0 w-0.5 bg-rose-500" />
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0 mt-0.5" />
                          <div className="space-y-2 min-w-0">
                            <p className="text-sm text-white/90 font-sans leading-relaxed">{msg.error}</p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleRetry(msg)}
                                className="min-h-11 flex items-center gap-2 text-xs bg-white/5 hover:bg-white/10 border border-white/25 text-white/90 hover:text-white px-3 py-2 rounded-sm font-mono uppercase tracking-wider cursor-pointer transition-all"
                              >
                                <RefreshCw className="w-2.5 h-2.5" />
                                Reintentar
                              </button>
                              <Link href="/indicators" className="inline-flex min-h-11 items-center rounded-sm border border-white/25 px-3 py-2 text-xs font-mono uppercase tracking-wider text-white/90 hover:border-emerald-300 hover:text-white">
                                Ver indicadores
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : msg.answer ? (
                      /* Answer content */
                      <div className="bg-black/50 border border-white/5 rounded-sm px-4 py-3 rounded-bl-sm">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Bot className="w-3 h-3 text-emerald-300" />
                          <span className="text-[10px] font-mono text-emerald-300 uppercase tracking-widest">
                            Análisis
                          </span>
                        </div>

                        {msg.demoData && (
                          <p className="mb-3 border border-amber-300/50 bg-amber-950 px-3 py-2 text-sm font-semibold text-amber-100">
                            Esta respuesta usa datos de ejemplo y puede no reflejar información actual.
                          </p>
                        )}

                        <div className="space-y-3">
                          {/* Summary */}
                          <p className="text-sm text-white/90 leading-relaxed font-sans">
                            {msg.answer.summary}
                          </p>

                          {/* Explanation */}
                          {msg.answer.explanation && msg.answer.explanation !== msg.answer.summary && (
                            <p className="text-sm text-white/80 leading-relaxed font-sans border-t border-white/10 pt-2">
                              {msg.answer.explanation}
                            </p>
                          )}

                          {msg.answer.sources?.length > 0 && (
                            <div className="border-t border-white/10 pt-2">
                              <h3 className="text-sm font-semibold text-white mb-1">Fuentes informadas</h3>
                              <ul className="list-disc pl-5 text-sm text-white/80 space-y-1">
                                {msg.answer.sources.map((source) => <li key={source}>{source}</li>)}
                              </ul>
                            </div>
                          )}

                          {msg.answer.warnings?.length > 0 && (
                            <div role="note" className="border border-amber-300/50 bg-amber-950/50 p-3 rounded-sm">
                              <h3 className="text-sm font-semibold text-amber-100 mb-1">Advertencias del análisis</h3>
                              <ul className="list-disc pl-5 text-sm text-amber-100 space-y-1">
                                {msg.answer.warnings.map((warning, index) => <li key={`${warning.field ?? "warning"}-${index}`}>{warning.message}</li>)}
                              </ul>
                            </div>
                          )}

                          {/* Viz suggestion — clickable button */}
                          {msg.answer.suggestedVisualization &&
                            msg.answer.suggestedVisualization !== "NONE" &&
                            msg.answer.regions && msg.answer.regions.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const zones = [...new Set(msg.answer!.regions!.flatMap((r) => {
                                    const code = normalizeRegionCode(r.regionCode);
                                    return code ? [code] : [];
                                  }))];
                                  onAiAnswer?.(zones);
                                  onNavigateToRegion?.(msg.answer!.regions![0].regionName);
                                }}
                                className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 uppercase tracking-widest bg-emerald-500/8 hover:bg-emerald-500/15 border border-emerald-500/20 hover:border-emerald-500/35 px-3 py-2 rounded-sm transition-all cursor-pointer"
                              >
                                <MapIcon className="w-3 h-3" />
                                Ver estas zonas en el mapa
                              </button>
                            )}

                          {/* Region buttons */}
                          {msg.answer.regions && msg.answer.regions.length > 0 && (
                            <div className="border-t border-white/5 pt-2">
                              <span className="text-sm font-mono text-white/80 uppercase tracking-widest block mb-1.5">
                                Elegí una zona para verla en el mapa
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {(showAllRegions[msg.id] ? msg.answer.regions : msg.answer.regions.slice(0, 5)).map((reg) => (
                                  <button
                                    type="button"
                                    key={reg.regionCode}
                                    onClick={() => onNavigateToRegion?.(reg.regionName)}
                                    className="min-h-10 flex items-center gap-1 text-xs bg-emerald-500/8 hover:bg-emerald-500/15 text-emerald-200 hover:text-white border border-emerald-500/35 hover:border-emerald-300 px-2 py-2 rounded-sm font-mono uppercase tracking-wider cursor-pointer transition-all"
                                  >
                                    <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                                    {reg.regionName}
                                  </button>
                                ))}
                                {!showAllRegions[msg.id] && msg.answer.regions.length > 5 && (
                                  <button
                                    type="button"
                                    onClick={() => setShowAllRegions((prev) => ({ ...prev, [msg.id]: true }))}
                                    className="min-h-10 flex items-center gap-1 text-xs bg-white/5 hover:bg-white/10 text-white/90 hover:text-white border border-white/25 hover:border-white/50 px-2 py-2 rounded-sm font-mono uppercase tracking-wider cursor-pointer transition-all"
                                  >
                                    +{msg.answer.regions.length - 5} más
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Input (always visible at bottom) ───────────────────────────────── */}
      <div className="flex-shrink-0 px-4 py-3 border-t border-white/8 relative z-10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleQuerySubmit(query);
          }}
          className="relative flex items-center gap-2"
        >
          <label className="sr-only" htmlFor="query-input">Pregunta para análisis IA</label>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ej: ¿Qué zona tiene más brecha digital?"
            aria-describedby="query-hint"
            className="flex-1 bg-black/50 border border-white/25 hover:border-white/50 focus:border-emerald-300 text-sm text-white px-3.5 py-2.5 rounded-sm transition-colors font-sans placeholder-white/60 min-w-0"
            id="query-input"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            aria-label="Enviar pregunta"
            id="query-submit"
            className="min-h-11 min-w-11 flex-shrink-0 p-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-40 border border-emerald-500/35 hover:border-emerald-300 rounded-sm transition-all cursor-pointer"
          >
            <Send className="w-4 h-4 text-emerald-400" />
          </button>
        </form>
        <p id="query-hint" className="text-xs text-white/75 font-mono mt-2 text-center">
          Presioná Enter o seleccioná «Enviar pregunta» para analizar
        </p>
      </div>
    </div>
  );
}

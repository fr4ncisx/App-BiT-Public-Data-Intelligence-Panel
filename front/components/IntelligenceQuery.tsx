"use client";

import React, { useState, useEffect, useRef } from "react";
import { apiFetch, AiAnswer, apiFetchSuggestedQuestions } from "../lib/api";
import {
  Sparkles,
  Send,
  AlertCircle,
  RefreshCw,
  Plus,
  ChevronRight,
  User,
  Bot,
} from "lucide-react";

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

let msgCounter = 0;
const nextId = () => `msg-${++msgCounter}-${Date.now()}`;

const ANALYSIS_STEPS = [
  "Consultando indicadores territoriales",
  "Cruzando cobertura y vulnerabilidad",
  "Preparando evidencia y zonas",
];

function AnalysisProgress() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (stepIndex >= ANALYSIS_STEPS.length - 1) return;
    const timeoutId = window.setTimeout(() => {
      setStepIndex((current) => Math.min(current + 1, ANALYSIS_STEPS.length - 1));
    }, 1500);
    return () => window.clearTimeout(timeoutId);
  }, [stepIndex]);

  return (
    <div className="relative overflow-hidden border-l-2 border-emerald-400/50 pl-4 py-2">
      <div className="relative flex items-center gap-2 mb-2">
        <Bot className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
        <span className="text-xs font-sans text-emerald-300 font-semibold">Analizando</span>
      </div>

      <p aria-hidden="true" className="relative mb-3 flex items-center gap-1.5 text-xs font-sans text-white/75">
        <ChevronRight className="h-3 w-3 flex-shrink-0 text-emerald-400" />
        <span key={stepIndex} className="analysis-step-in">{ANALYSIS_STEPS[stepIndex]}…</span>
      </p>

      <div aria-hidden="true" className="relative space-y-2 max-w-sm">
        <div className="skeleton-shimmer h-3 w-full rounded-sm" />
        <div className="skeleton-shimmer h-3 w-[82%] rounded-sm" />
      </div>
    </div>
  );
}

interface IntelligenceQueryProps {
  activeIndicator?: string;
  activePeriod?: string;
  onAiAnswer?: (regions: string[], searchQuery?: string) => void;
}

export default function IntelligenceQuery({
  activeIndicator,
  activePeriod,
  onAiAnswer,
}: IntelligenceQueryProps) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isUserAtBottomRef = useRef(true);

  useEffect(() => {
    apiFetchSuggestedQuestions().then((qs) => {
      setSuggestions(qs);
    }).catch(() => {
      setSuggestions([]);
    }).finally(() => {
      setSuggestionsLoading(false);
    });
  }, []);

  const handleScroll = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    isUserAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const scrollChatToBottom = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    el.scrollTo({ top: el.scrollHeight, behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (isUserAtBottomRef.current) {
      scrollChatToBottom();
    }
  }, [messages]);

  const handleQuerySubmit = async (text: string) => {
    const cleaned = Array.from(text, (ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code < 32 || code === 127 ? " " : ch;
    }).join("");
    const trimmed = cleaned.trim().slice(0, 500);
    if (!trimmed) return;

    const userMsgId = nextId();
    const assistantMsgId = nextId();

    isUserAtBottomRef.current = true;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", query: trimmed },
      { id: assistantMsgId, role: "assistant", query: trimmed, replyToId: userMsgId, loading: true },
    ]);
    setQuery("");
    setStatusMessage("Analizando la consulta.");
    inputRef.current?.focus({ preventScroll: true });

    try {
      const res = await apiFetch<AiAnswer>("/data/queries", {
        method: "POST",
        body: JSON.stringify({
          query: trimmed,
          language: "ES",
          ...(activeIndicator ? { indicatorType: activeIndicator } : {}),
          ...(activePeriod ? { period: activePeriod } : {}),
        }),
      });
      const ans = res.data;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId ? { ...m, loading: false, answer: ans, demoData: res.isDemoData } : m
        )
      );
      setStatusMessage(res.isDemoData
        ? "Respuesta de demostración. No se consultó el servicio de análisis."
        : "Análisis listo.");

      if (ans.regions?.length) {
        const zones = [...new Set(ans.regions.flatMap((r) => {
          const code = normalizeRegionCode(r.regionCode);
          return code ? [code] : [];
        }))];
        onAiAnswer?.(zones, trimmed);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      const isUnsafe = !msg || msg.includes("Failed to fetch") || msg.includes("TypeError")
        || msg.includes("ERR_NETWORK") || msg.includes("stack") || /at\s+/.test(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                loading: false,
                error: isUnsafe
                  ? "No se pudo procesar la consulta. Verifique su conexión a internet e intente de nuevo."
                  : msg,
              }
            : m
        )
      );
      setStatusMessage("");
    }
  };

  const handleClear = () => {
    setMessages([]);
    onAiAnswer?.([], "");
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
    <div className="bg-[#0b0c10] border border-white/10 rounded-sm flex flex-col h-[540px] xl:h-full min-h-[460px] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-white/10 flex-shrink-0 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 flex-shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-white font-sans">
            Análisis IA
          </h3>
        </div>
        {!isEmpty && (
          <button
            type="button"
            onClick={handleClear}
            className="min-h-8 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-sans font-medium text-white/75 hover:text-emerald-300 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            Nueva consulta
          </button>
        )}
      </div>

      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {statusMessage}
      </p>

      <div
        ref={chatContainerRef}
        onScroll={handleScroll}
        role="region"
        aria-label="Conversación del análisis"
        aria-busy={messages.some((message) => message.loading)}
        className="flex-1 overflow-y-auto min-h-0"
      >
        {isEmpty && (
          <div className="p-5 space-y-5">
            <p className="text-sm text-white/75 font-sans leading-relaxed">
              Preguntá en lenguaje natural sobre brechas, cobertura o priorización territorial (por ejemplo, qué zona tiene menor cobertura o dónde reforzar programas). El diagnóstico identifica las zonas clave y las enfoca automáticamente en el mapa.
            </p>

            <div className="space-y-2">
              <span className="text-xs font-sans text-white/60 font-medium block">
                Consultas sugeridas (hacé clic para analizar)
              </span>
              {suggestionsLoading ? (
                <div role="status" aria-live="polite" className="flex flex-col gap-2 text-sm text-white/80">
                  <span>Cargando preguntas sugeridas…</span>
                  <div aria-hidden="true" className="flex flex-col gap-2">
                    {[0, 1].map((i) => (
                      <div key={i} className="bg-white/[0.02] px-3.5 py-3 rounded-sm">
                        <div className="skeleton-shimmer h-3 w-full rounded-sm" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-white/10 border-y border-white/10">
                  {suggestions.map((text) => (
                    <button
                      type="button"
                      key={text}
                      onClick={() => handleQuerySubmit(text)}
                      className="group w-full text-left py-3 px-1 hover:bg-white/[0.02] transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <span className="text-sm text-white/90 group-hover:text-emerald-300 font-sans leading-relaxed transition-colors">
                        {text}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white/35 group-hover:text-emerald-300 flex-shrink-0 transition-colors" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {!isEmpty && (
          <div className="p-5 space-y-5">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "user" ? (
                  <div className="max-w-[85%] bg-emerald-500/10 rounded-sm px-4 py-2.5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <User className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                      <span className="text-xs font-sans text-emerald-300 font-semibold">Tú</span>
                    </div>
                    <p className="text-sm text-white/95 font-sans leading-relaxed">
                      {msg.query}
                    </p>
                  </div>
                ) : (
                  <div className="w-full space-y-2">
                    {msg.loading ? (
                      <AnalysisProgress />
                    ) : msg.error ? (
                      <div role="alert" className="border-l-2 border-rose-500 bg-rose-500/10 rounded-r-sm px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                          <div className="space-y-2 min-w-0">
                            <p className="text-sm text-white/90 font-sans leading-relaxed">{msg.error}</p>
                            <button
                              type="button"
                              onClick={() => handleRetry(msg)}
                              className="min-h-9 inline-flex items-center gap-2 text-xs text-white/90 hover:text-emerald-300 font-sans font-medium cursor-pointer transition-colors"
                            >
                              <RefreshCw className="w-3 h-3" aria-hidden="true" />
                              Reintentar
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : msg.answer ? (
                      <div className="border-l-2 border-emerald-400/40 pl-4 py-1">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Bot className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                          <span className="text-xs font-sans text-emerald-300 font-semibold">
                            Diagnóstico
                          </span>
                        </div>

                        {msg.demoData && (
                          <p className="mb-3 border border-amber-300/50 bg-amber-950 px-3 py-2 text-sm font-medium text-amber-100 rounded-sm">
                            Respuesta de demostración; no se consultó el servicio.
                          </p>
                        )}

                        <div className="space-y-3">
                          <p className="text-sm text-white/95 leading-relaxed font-sans">
                            {msg.answer.summary}
                          </p>

                          {msg.answer.explanation && msg.answer.explanation !== msg.answer.summary && (
                            <p className="text-sm text-white/75 leading-relaxed font-sans">
                              {msg.answer.explanation}
                            </p>
                          )}

                          {msg.answer.warnings?.length > 0 && (
                            <div role="note" className="border border-amber-300/40 bg-amber-950/40 p-3 rounded-sm">
                              <h4 className="text-xs font-semibold text-amber-100 mb-1">Advertencias del análisis</h4>
                              <ul className="list-disc pl-5 text-sm text-amber-100 space-y-1">
                                {msg.answer.warnings.map((warning, index) => <li key={`${warning.field ?? "warning"}-${index}`}>{warning.message}</li>)}
                              </ul>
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

      <div className="flex-shrink-0 px-4 py-3 border-t border-white/10 bg-[#0b0c10]">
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
            maxLength={500}
            placeholder="Ej: ¿Qué zona priorizar?"
            aria-describedby="query-hint"
            className="flex-1 bg-black/50 border border-white/20 hover:border-white/40 focus:border-emerald-300 text-sm text-white px-3.5 py-2.5 rounded-sm transition-colors font-sans placeholder-white/55 min-w-0"
            id="query-input"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            aria-label="Enviar pregunta"
            id="query-submit"
            className="min-h-11 min-w-11 flex-shrink-0 p-2.5 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#06110d] border border-emerald-300 rounded-sm transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
        <p id="query-hint" className="text-xs text-white/60 font-sans mt-2">
          Presioná Enter o usá Enviar para consultar sobre la dimensión y franja seleccionadas.
        </p>
      </div>
    </div>
  );
}

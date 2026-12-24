import {
  AlertTriangle,
  CheckCircle2,
  Database,
  KeyRound,
  MessageSquareText,
  RefreshCw,
  Settings2,
} from "lucide-react";
import type { HealthResponse } from "../types";

interface AdaptionSectionProps {
  apiBase: string;
  demoMode: boolean;
  health: HealthResponse | null;
  healthStatus: "idle" | "checking" | "ok" | "error";
  healthError: string | null;
  onCheckHealth: () => void;
  onOpenSettings: () => void;
}

export function AdaptionSection({
  apiBase,
  health,
  healthStatus,
  healthError,
  onCheckHealth,
  onOpenSettings,
}: AdaptionSectionProps) {
  const endpointLabel = apiBase.trim() ? "GET /health" : "GET /api/health";

  const statusLine =
    healthStatus === "ok" && health
      ? `"adaption": ${String(health.adaption)}`
      : healthStatus === "checking"
      ? "checking health..."
      : healthStatus === "error"
      ? `"adaption": false (unreachable)`
      : `"adaption": false`;

  return (
    <section
      id="adaption"
      className="scroll-mt-20 border-t border-[#2f4a41]/70 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      aria-labelledby="adaption-heading"
    >
      <div className="mx-auto max-w-6xl">
        <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#e0c98a]">
                Powered by Adaption AI
              </p>
              <h2
                id="adaption-heading"
                className="font-serif-display mt-2 text-3xl font-normal tracking-tight text-[#f2e9cf] sm:text-4xl"
              >
                Transparent claims and a cleaner species dataset
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9db5a8]">
                Adaption AI sits on top of our multimodal classifier via a
                secure server-side route (<code className="font-mono text-[#e0c98a]">POST /api/explain</code>)
                so your API key never touches the browser.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 self-start rounded-lg border border-[#2f4a41] bg-[#0f241f] px-4 py-2 text-xs font-semibold text-[#f2e9cf] transition-colors hover:border-[#e0c98a]/60 hover:text-[#e0c98a]"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              <span>Configure endpoint</span>
            </button>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-[#2f4a41] bg-[#0f241f] p-5">
              <div className="flex items-center gap-2.5 text-[#e0c98a]">
                <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
                  (a) Evidence-grounded explanations
                </span>
              </div>
              <h3 className="mt-3 text-base font-bold text-[#f2e9cf]">
                Plain-English summaries tied to scores
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9db5a8]">
                Reads the structured output of <code className="font-mono text-[#e0c98a]">/analyze</code>{" "}
                (top audio and photo matches, noise baseline, modality share,
                nearest clip, and conflicts) and explains why the system chose
                KNOWN, UNKNOWN, NOISE, or AMBIGUOUS—never inventing unsupported
                claims.
              </p>
            </div>

            <div className="rounded-xl border border-[#2f4a41] bg-[#0f241f] p-5">
              <div className="flex items-center gap-2.5 text-[#4c9f70]">
                <Database className="h-5 w-5" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
                  (b) Dataset curation &amp; improvement
                </span>
              </div>
              <h3 className="mt-3 text-base font-bold text-[#f2e9cf]">
                Cleaner species knowledge prototypes
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9db5a8]">
                Helps curate and refine our species knowledge dataset by
                identifying noisy or mislabeled reference clips, summarizing
                recurring cross-modal conflicts, and preparing flagged UNKNOWN
                sightings for self-supervised updates and biologist review.
              </p>
            </div>
          </div>

          {/* Secure server-side key guidance */}
          {healthStatus === "ok" && !health?.adaption && !apiBase.trim() && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#e0c98a]/40 bg-[#0f241f] px-4 py-3.5 text-xs leading-relaxed text-[#f2e9cf]/90">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#e0c98a]" aria-hidden="true" />
              <p>
                To enable live Adaption AI explanations, add{" "}
                <code className="font-mono font-semibold text-[#e0c98a]">
                  ADAPTION_API_KEY
                </code>{" "}
                in your environment secrets (in AI Studio: <strong>Settings → Secrets</strong>)
                and restart the server. Keys stay strictly server-side.
              </p>
            </div>
          )}

          {/* Live /health status line */}
          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#2f4a41] bg-[#0f241f] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-3">
              {healthStatus === "ok" && health?.adaption ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4c9f70]" aria-hidden="true" />
              ) : healthStatus === "error" || (healthStatus === "ok" && !health?.adaption) ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#e8a33d]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#e0c98a]" aria-hidden="true" />
              )}
              <span className="font-mono text-xs text-[#9db5a8]">
                {endpointLabel}
              </span>
              <code className="font-mono text-xs font-semibold text-[#f2e9cf]">
                {statusLine}
              </code>
              {healthError && (
                <span className="text-xs text-[#e8a33d]">{healthError}</span>
              )}
            </div>

            <button
              type="button"
              onClick={onCheckHealth}
              disabled={healthStatus === "checking"}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 self-start rounded-md border border-[#2f4a41] bg-[#1a2e28] px-3 py-1.5 text-xs font-medium text-[#e0c98a] transition-colors hover:border-[#e0c98a]/60 disabled:opacity-45 sm:self-auto"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${healthStatus === "checking" ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Check health</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

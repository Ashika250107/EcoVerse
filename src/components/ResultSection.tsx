import {
  AlertCircle,
  AlertOctagon,
  AudioLines,
  Camera,
  CheckCircle2,
  FileAudio2,
  HelpCircle,
  Info,
  Sparkles,
  VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { AnalysisResult, ExplainResponse, VerdictKind } from "../types";
import { ObservationMap } from "./ObservationMap";

interface ResultSectionProps {
  result: AnalysisResult;
  resultIsDemo: boolean;
  explanation: ExplainResponse | null;
  explainLoading: boolean;
  explainError: string | null;
}

const VERDICT_META: Record<
  VerdictKind,
  {
    color: string;
    bg: string;
    border: string;
    icon: typeof CheckCircle2;
    headline: string;
  }
> = {
  KNOWN: {
    color: "#4c9f70",
    bg: "bg-[#4c9f70]/12",
    border: "border-[#4c9f70]/55",
    icon: CheckCircle2,
    headline: "Known species",
  },
  UNKNOWN: {
    color: "#e8a33d",
    bg: "bg-[#e8a33d]/12",
    border: "border-[#e8a33d]/60",
    icon: AlertOctagon,
    headline: "Unknown — possible novel species",
  },
  NOISE: {
    color: "#9aa5b1",
    bg: "bg-[#9aa5b1]/12",
    border: "border-[#9aa5b1]/55",
    icon: VolumeX,
    headline: "Background noise",
  },
  AMBIGUOUS: {
    color: "#c0572b",
    bg: "bg-[#c0572b]/14",
    border: "border-[#c0572b]/65",
    icon: HelpCircle,
    headline: "Ambiguous observation",
  },
};

function ScoreBarList({
  title,
  items,
  color,
  emptyText,
}: {
  title: string;
  items: [string, number][];
  color: string;
  emptyText: string;
}) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
        {title}
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-[#9db5a8]/75">{emptyText}</p>
      ) : (
        <ul className="mt-2.5 space-y-2.5">
          {items.map(([name, score], idx) => {
            const pct = Math.round(Math.max(0, Math.min(1, score)) * 100);
            return (
              <li key={`${name}-${idx}`}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium capitalize text-[#f2e9cf]">
                    {name}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#9db5a8]">
                    {pct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f241f]">
                  <div
                    className="animate-bar-grow h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: color,
                      animationDelay: `${idx * 90}ms`,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Gently type out explanation text so the Adaption AI card feels alive while respecting reduced motion. */
function TypedText({ text }: { text: string }) {
  const [displayed, setDisplayed] = useState(text);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplayed(text);
      setTyping(false);
      return;
    }

    setDisplayed("");
    setTyping(true);
    let i = 0;
    const step = Math.max(2, Math.ceil(text.length / 80));
    const timer = window.setInterval(() => {
      i += step;
      if (i >= text.length) {
        setDisplayed(text);
        setTyping(false);
        window.clearInterval(timer);
      } else {
        setDisplayed(text.slice(0, i));
      }
    }, 18);

    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <p className="text-[15px] leading-relaxed text-[#f2e9cf]/95">
      {displayed}
      {typing && (
        <span
          className="animate-cursor ml-0.5 inline-block h-4 w-[2px] align-middle bg-[#e0c98a]"
          aria-hidden="true"
        />
      )}
    </p>
  );
}

export function ResultSection({
  result,
  resultIsDemo,
  explanation,
  explainLoading,
  explainError,
}: ResultSectionProps) {
  const meta = VERDICT_META[result.kind] ?? VERDICT_META.AMBIGUOUS;
  const Icon = meta.icon;
  const confidencePct = Math.round(Math.max(0, Math.min(1, result.confidence)) * 100);
  const audioShare = Math.round((result.share?.audio ?? 0) * 100);
  const imageShare = Math.round((result.share?.image ?? 0) * 100);
  const pieData = [
    { name: "Audio", value: audioShare || 0, color: "#e0c98a" },
    { name: "Photo", value: imageShare || 0, color: "#4c9f70" },
  ].filter((d) => d.value > 0);

  return (
    <section
      id="result"
      aria-labelledby="result-heading"
      className="animate-fade-up scroll-mt-20 px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Big Verdict Card */}
        <div
          className={`rounded-2xl border p-6 sm:p-8 ${meta.bg} ${meta.border}`}
        >
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.16em]"
                  style={{ color: meta.color }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{result.kind}</span>
                </span>
                <span className="text-[#2f4a41]" aria-hidden="true">·</span>
                <span className="text-xs font-medium text-[#f2e9cf]/80">
                  {meta.headline}
                </span>
                {resultIsDemo && (
                  <span className="rounded-md border border-[#e0c98a]/50 bg-[#0f241f]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0c98a]">
                    Demo data
                  </span>
                )}
              </div>

              <h2
                id="result-heading"
                className="mt-3 text-3xl font-extrabold tracking-tight text-[#f2e9cf] sm:text-4xl"
              >
                {result.label}
              </h2>

              {/* Evidence used chips */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                  Evidence used:
                </span>
                {result.used.length === 0 ? (
                  <span className="rounded-md border border-[#2f4a41] bg-[#0f241f]/80 px-2.5 py-1 font-mono text-xs text-[#9db5a8]">
                    None available
                  </span>
                ) : (
                  result.used.map((mod) => (
                    <span
                      key={mod}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#2f4a41] bg-[#0f241f]/85 px-2.5 py-1 text-xs font-semibold text-[#f2e9cf]"
                    >
                      {mod === "audio" ? (
                        <AudioLines className="h-3.5 w-3.5 text-[#e0c98a]" aria-hidden="true" />
                      ) : (
                        <Camera className="h-3.5 w-3.5 text-[#4c9f70]" aria-hidden="true" />
                      )}
                      <span>{mod === "audio" ? "Audio" : "Photo"}</span>
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Confidence readout */}
            <div className="md:w-64 md:text-right">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9db5a8]">
                Confidence
              </p>
              <p
                className="mt-1 font-mono text-4xl font-bold tabular-nums sm:text-5xl"
                style={{ color: meta.color }}
              >
                {confidencePct}%
              </p>
              <div
                className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#0f241f]"
                role="progressbar"
                aria-valuenow={confidencePct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Prediction confidence"
              >
                <div
                  className="animate-bar-grow h-full rounded-full"
                  style={{
                    width: `${confidencePct}%`,
                    backgroundColor: meta.color,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Mandatory UNKNOWN highlight note */}
          {result.kind === "UNKNOWN" && (
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#e8a33d]/60 bg-[#0f241f]/85 p-4">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#e8a33d]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium leading-relaxed text-[#f2e9cf]">
                No known species matched, so the system did not force a label.
                Flagged for expert review.
              </p>
            </div>
          )}
        </div>

        {/* Plain-English explanation card (POST /explain) */}
        <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-[#e0c98a]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#f2e9cf]">
                Plain-English explanation
              </h3>
            </div>

            {explanation && !explainLoading && (
              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${
                  explanation.adaption_used
                    ? "border-[#e0c98a]/50 bg-[#e0c98a]/12 text-[#e0c98a]"
                    : "border-[#2f4a41] bg-[#0f241f] text-[#9db5a8]"
                }`}
              >
                {explanation.adaption_used
                  ? "Written by Adaption AI"
                  : "Template explanation"}
              </span>
            )}
          </div>

          <div className="mt-4">
            {explainLoading && (
              <div className="space-y-2.5" aria-live="polite">
                <div className="skeleton-shimmer h-4 w-full rounded" />
                <div className="skeleton-shimmer h-4 w-11/12 rounded" />
                <div className="skeleton-shimmer h-4 w-2/3 rounded" />
                <p className="pt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                  Drafting evidence-grounded summary...
                </p>
              </div>
            )}
            {!explainLoading && explainError && (
              <p className="text-sm text-[#e8a33d]">{explainError}</p>
            )}
            {!explainLoading && !explainError && explanation && (
              <div className="space-y-3">
                <TypedText text={explanation.text} />
                {explanation.notice && (
                  <p className="text-xs leading-relaxed text-[#9db5a8]">
                    {explanation.notice}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Why the system said this panel */}
        <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                Evidence Breakdown
              </p>
              <h3 className="mt-1 text-xl font-bold text-[#f2e9cf]">
                Why the system said this
              </h3>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs text-[#9db5a8]">
              <FileAudio2 className="h-4 w-4 text-[#e0c98a]" aria-hidden="true" />
              <span>Nearest clip:</span>
              <span className="text-[#f2e9cf]">{result.nearest_clip}</span>
            </div>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-3">
            {/* Audio top 3 + noise */}
            <div className="space-y-5">
              <ScoreBarList
                title="Audio top-3 matches"
                items={result.audio_top3}
                color="#e0c98a"
                emptyText="No audio scores available."
              />
              <div className="border-t border-[#2f4a41] pt-4">
                <ScoreBarList
                  title="Background noise match"
                  items={result.noise_top1}
                  color="#9aa5b1"
                  emptyText="No noise baseline score."
                />
              </div>
            </div>

            {/* Photo top 3 + notes */}
            <div className="space-y-5">
              <ScoreBarList
                title="Photo top-3 matches"
                items={result.image_top3}
                color="#4c9f70"
                emptyText="No photo scores available."
              />
              {result.notes.length > 0 && (
                <div className="border-t border-[#2f4a41] pt-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                    Notes &amp; conflicts
                  </p>
                  <ul className="mt-2.5 space-y-2">
                    {result.notes.map((note, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-[#f2e9cf]/90"
                      >
                        <Info
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0c98a]"
                          aria-hidden="true"
                        />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Modality contribution donut */}
            <div className="flex flex-col justify-between rounded-xl border border-[#2f4a41] bg-[#0f241f] p-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                  Modality contribution
                </p>
                {pieData.length === 0 ? (
                  <p className="mt-6 text-sm text-[#9db5a8]">
                    No active modalities contributed to this decision.
                  </p>
                ) : (
                  <div className="mt-3 h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={72}
                          paddingAngle={3}
                          stroke="#0f241f"
                          strokeWidth={2}
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) => [`${val}%`, "Share"]}
                          contentStyle={{
                            backgroundColor: "#0f241f",
                            borderColor: "#2f4a41",
                            borderRadius: "8px",
                            color: "#f2e9cf",
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#2f4a41] pt-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#9db5a8]">
                    <span className="h-2 w-2 rounded-full bg-[#e0c98a]" aria-hidden="true" />
                    Audio
                  </span>
                  <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#f2e9cf]">
                    {audioShare}%
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#9db5a8]">
                    <span className="h-2 w-2 rounded-full bg-[#4c9f70]" aria-hidden="true" />
                    Photo
                  </span>
                  <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#f2e9cf]">
                    {imageShare}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Spectrogram + Observation Map */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Spectrogram card */}
          <div className="flex flex-col rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                  Acoustic Signature
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#f2e9cf]">
                  Spectrogram
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#9db5a8]">
                Mel-scale PNG
              </span>
            </div>

            {result.spectrogram ? (
              <div className="mt-4 flex flex-1 flex-col justify-center">
                <div className="overflow-hidden rounded-xl border border-[#2f4a41] bg-[#0b1b17]">
                  <img
                    src={result.spectrogram}
                    alt={`Mel spectrogram of analysed observation labeled ${result.label}`}
                    className="h-auto w-full object-contain"
                  />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#9db5a8]">
                  Bright gold harmonics indicate structured wildlife vocalizations;
                  diffuse horizontal bands reflect broadband rain or canopy wind.
                </p>
              </div>
            ) : (
              <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#2f4a41] bg-[#0f241f]/60 p-8 text-center text-sm text-[#9db5a8]">
                No spectrogram returned for this observation (audio missing or omitted).
              </div>
            )}
          </div>

          {/* Observation map scatter plot */}
          {result.map ? (
            <ObservationMap map={result.map} verdictLabel={result.label} />
          ) : (
            <div className="flex items-center justify-center rounded-2xl border border-dashed border-[#2f4a41] bg-[#1a2e28] p-8 text-center text-sm text-[#9db5a8]">
              No embedding map returned for this observation.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

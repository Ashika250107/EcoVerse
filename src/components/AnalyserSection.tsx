import {
  AlertTriangle,
  AudioLines,
  Camera,
  Loader2,
  ScanSearch,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import type { DemoScenarioId } from "../types";
import { AudioWaveform } from "./AudioWaveform";
import { ToggleSwitch } from "./ToggleSwitch";

interface AnalyserSectionProps {
  audioFile: File | null;
  audioUrl: string | null;
  imageFile: File | null;
  imageUrl: string | null;
  killAudio: boolean;
  killImage: boolean;
  demoMode: boolean;
  apiBase: string;
  loading: boolean;
  error: string | null;
  activePreset: DemoScenarioId | null;
  onSelectAudio: (file: File | null) => void;
  onSelectImage: (file: File | null) => void;
  onToggleKillAudio: (next: boolean) => void;
  onToggleKillImage: (next: boolean) => void;
  onToggleDemoMode: (next: boolean) => void;
  onLoadPreset: (preset: DemoScenarioId) => void;
  onAnalyze: () => void;
  onSwitchToDemo: () => void;
  onOpenSettings: () => void;
}

const DEMO_PRESETS: { id: DemoScenarioId; label: string; hint: string; dot: string }[] = [
  { id: "dog", label: "Dog", hint: "Known", dot: "bg-[#4c9f70]" },
  { id: "crow", label: "Crow", hint: "Unknown", dot: "bg-[#e8a33d]" },
  { id: "rain", label: "Rain", hint: "Noise", dot: "bg-[#9aa5b1]" },
  { id: "mix", label: "Mix", hint: "Ambiguous", dot: "bg-[#c0572b]" },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AnalyserSection({
  audioFile,
  audioUrl,
  imageFile,
  imageUrl,
  killAudio,
  killImage,
  demoMode,
  apiBase,
  loading,
  error,
  activePreset,
  onSelectAudio,
  onSelectImage,
  onToggleKillAudio,
  onToggleKillImage,
  onToggleDemoMode,
  onLoadPreset,
  onAnalyze,
  onSwitchToDemo,
  onOpenSettings,
}: AnalyserSectionProps) {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [dragAudio, setDragAudio] = useState(false);
  const [dragImage, setDragImage] = useState(false);

  const handleAudioDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragAudio(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectAudio(file);
  };

  const handleImageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragImage(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectImage(file);
  };

  const hasUsableInput = (audioFile && !killAudio) || (imageFile && !killImage);

  return (
    <section
      id="analyser"
      className="scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      aria-labelledby="analyser-heading"
    >
      <div className="mx-auto max-w-6xl">
        {/* Section header + Demo mode control */}
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#e0c98a]">
              Multimodal Analyser
            </p>
            <h2
              id="analyser-heading"
              className="mt-2 text-2xl font-bold tracking-tight text-[#f2e9cf] sm:text-3xl"
            >
              Inspect sound and camera-trap evidence
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9db5a8]">
              Drop a recording, a photo, or both. Use the dropout switches to test
              how the system behaves when one sensor fails.
            </p>
          </div>

          <div className="rounded-xl border border-[#2f4a41] bg-[#1a2e28] px-4 py-3 md:min-w-[260px]">
            <ToggleSwitch
              id="analyser-demo-mode"
              checked={demoMode}
              onChange={onToggleDemoMode}
              label="Demo data"
              description={
                demoMode
                  ? "Using built-in sample responses"
                  : apiBase
                  ? `Live: ${apiBase.replace(/^https?:\/\//, "").slice(0, 26)}`
                  : "Live multimodal AI active"
              }
              accent="gold"
            />
          </div>
        </div>

        {/* One-click demo sample presets */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
            Try sample:
          </span>
          {DEMO_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadPreset(preset.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#e0c98a] bg-[#203830] text-[#f2e9cf]"
                    : "border-[#2f4a41] bg-[#1a2e28] text-[#9db5a8] hover:border-[#e0c98a]/50 hover:text-[#f2e9cf]"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${preset.dot}`} aria-hidden="true" />
                <span>{preset.label}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#9db5a8]">
                  {preset.hint}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dual Drag-and-Drop Panels */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Audio Dropzone */}
          <div
            className={`flex flex-col rounded-2xl border bg-[#1a2e28] p-5 transition-all sm:p-6 ${
              dragAudio
                ? "border-[#e0c98a] bg-[#203830]"
                : killAudio
                ? "border-[#2f4a41]/70 opacity-65"
                : "border-[#2f4a41]"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragAudio(true);
            }}
            onDragLeave={() => setDragAudio(false)}
            onDrop={handleAudioDrop}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AudioLines className="h-5 w-5 text-[#e0c98a]" aria-hidden="true" />
                <h3 className="text-base font-bold text-[#f2e9cf]">
                  Wildlife Sound
                </h3>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                WAV · MP3 · FLAC · OGG
              </span>
            </div>

            <input
              ref={audioInputRef}
              type="file"
              accept=".wav,.mp3,.flac,.ogg,audio/*"
              className="sr-only"
              onChange={(e) => onSelectAudio(e.target.files?.[0] || null)}
              aria-label="Upload wildlife audio file"
            />

            {!audioFile ? (
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="mt-4 flex min-h-[168px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#2f4a41] bg-[#0f241f]/70 px-4 py-8 text-center transition-colors hover:border-[#e0c98a]/70 hover:bg-[#0f241f]"
              >
                <Upload className="h-6 w-6 text-[#e0c98a]" aria-hidden="true" />
                <span className="mt-3 text-sm font-semibold text-[#f2e9cf]">
                  Drop an audio recording here
                </span>
                <span className="mt-1 text-xs text-[#9db5a8]">
                  or click to browse from your device
                </span>
              </button>
            ) : (
              <div className="mt-4 flex flex-1 flex-col justify-between gap-3 rounded-xl border border-[#2f4a41] bg-[#0f241f] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-[#f2e9cf]">
                      {audioFile.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#9db5a8] tabular-nums">
                      {formatBytes(audioFile.size)}
                      {killAudio ? " · Simulated missing" : " · Ready"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      className="rounded-md border border-[#2f4a41] px-2.5 py-1 text-xs font-medium text-[#9db5a8] transition-colors hover:border-[#e0c98a]/60 hover:text-[#f2e9cf]"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAudio(null)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2f4a41] text-[#9db5a8] transition-colors hover:border-[#c0572b] hover:text-[#f2e9cf]"
                      aria-label="Remove audio file"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <AudioWaveform file={audioFile} dimmed={killAudio} />

                {audioUrl && (
                  <audio
                    controls
                    src={audioUrl}
                    className="h-9 w-full"
                    aria-label="Preview uploaded wildlife sound"
                  />
                )}
              </div>
            )}

            <div className="mt-4 border-t border-[#2f4a41] pt-4">
              <ToggleSwitch
                id="kill-audio"
                checked={killAudio}
                onChange={onToggleKillAudio}
                label="Simulate missing audio"
                description="Drops sound input to test photo-only fallback."
                accent="amber"
              />
            </div>
          </div>

          {/* Image Dropzone */}
          <div
            className={`flex flex-col rounded-2xl border bg-[#1a2e28] p-5 transition-all sm:p-6 ${
              dragImage
                ? "border-[#e0c98a] bg-[#203830]"
                : killImage
                ? "border-[#2f4a41]/70 opacity-65"
                : "border-[#2f4a41]"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragImage(true);
            }}
            onDragLeave={() => setDragImage(false)}
            onDrop={handleImageDrop}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Camera className="h-5 w-5 text-[#e0c98a]" aria-hidden="true" />
                <h3 className="text-base font-bold text-[#f2e9cf]">
                  Camera-Trap Photo
                </h3>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
                JPG · PNG
              </span>
            </div>

            <input
              ref={imageInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => onSelectImage(e.target.files?.[0] || null)}
              aria-label="Upload camera-trap image file"
            />

            {!imageUrl ? (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="mt-4 flex min-h-[168px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#2f4a41] bg-[#0f241f]/70 px-4 py-8 text-center transition-colors hover:border-[#e0c98a]/70 hover:bg-[#0f241f]"
              >
                <Upload className="h-6 w-6 text-[#e0c98a]" aria-hidden="true" />
                <span className="mt-3 text-sm font-semibold text-[#f2e9cf]">
                  Drop a camera-trap frame here
                </span>
                <span className="mt-1 text-xs text-[#9db5a8]">
                  or click to browse from your device
                </span>
              </button>
            ) : (
              <div className="mt-4 flex flex-1 flex-col justify-between gap-3 rounded-xl border border-[#2f4a41] bg-[#0f241f] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-[#f2e9cf]">
                      {imageFile?.name || "demo_camera_trap.svg"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#9db5a8] tabular-nums">
                      {imageFile ? formatBytes(imageFile.size) : "Built-in demo frame"}
                      {killImage ? " · Simulated missing" : " · Ready"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="rounded-md border border-[#2f4a41] px-2.5 py-1 text-xs font-medium text-[#9db5a8] transition-colors hover:border-[#e0c98a]/60 hover:text-[#f2e9cf]"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectImage(null)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2f4a41] text-[#9db5a8] transition-colors hover:border-[#c0572b] hover:text-[#f2e9cf]"
                      aria-label="Remove camera-trap photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="relative h-32 w-full overflow-hidden rounded-lg border border-[#2f4a41] bg-[#0b1b17]">
                  <img
                    src={imageUrl}
                    alt="Preview of uploaded camera-trap photograph"
                    className={`h-full w-full object-cover transition-opacity ${
                      killImage ? "opacity-35 grayscale" : "opacity-100"
                    }`}
                  />
                  {killImage && (
                    <span className="absolute inset-0 flex items-center justify-center bg-[#0f241f]/55 font-mono text-[11px] uppercase tracking-[0.16em] text-[#e8a33d]">
                      Excluded from fusion
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-[#2f4a41] pt-4">
              <ToggleSwitch
                id="kill-image"
                checked={killImage}
                onChange={onToggleKillImage}
                label="Simulate missing photo"
                description="Drops visual input to test audio-only fallback."
                accent="amber"
              />
            </div>
          </div>
        </div>

        {/* Action bar */}
        <div className="mt-6 flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-[#2f4a41] bg-[#1a2e28] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="text-sm text-[#9db5a8]">
            {hasUsableInput ? (
              <span>
                Active evidence:{" "}
                <strong className="font-semibold text-[#f2e9cf]">
                  {[
                    audioFile && !killAudio ? "Audio" : null,
                    imageFile && !killImage ? "Photo" : null,
                  ]
                    .filter(Boolean)
                    .join(" + ")}
                </strong>
                {demoMode
                  ? " · Demo mode enabled"
                  : apiBase
                  ? " · Sending to external backend"
                  : " · Live multimodal analysis"}
              </span>
            ) : (
              <span>
                Add a sound or photo—or pick a sample above—to run an analysis.
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={loading}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 rounded-xl bg-[#e0c98a] px-7 py-3 text-sm font-bold text-[#0f241f] transition-all hover:bg-[#f2e9cf] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analysing observation...</span>
              </>
            ) : (
              <>
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
                <span>Analyse</span>
              </>
            )}
          </button>
        </div>

        {/* Friendly live API error state */}
        {error && (
          <div
            role="alert"
            className="mt-5 flex flex-col gap-3 rounded-xl border border-[#c0572b]/60 bg-[#c0572b]/12 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#e8a33d]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#f2e9cf]">
                  Could not reach the live analysis API
                </p>
                <p className="mt-0.5 text-xs text-[#f2e9cf]/80">{error}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={onSwitchToDemo}
                className="inline-flex min-h-10 items-center rounded-lg bg-[#e0c98a] px-4 py-2 text-xs font-bold text-[#0f241f] transition-opacity hover:opacity-90"
              >
                Switch to demo data
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex min-h-10 items-center rounded-lg border border-[#2f4a41] bg-[#0f241f] px-3.5 py-2 text-xs font-medium text-[#f2e9cf] hover:border-[#e0c98a]/60"
              >
                Check URL
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

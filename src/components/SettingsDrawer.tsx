import { CheckCircle2, RefreshCw, X, AlertTriangle, Server } from "lucide-react";
import { useEffect, useState } from "react";
import type { HealthResponse } from "../types";
import { ToggleSwitch } from "./ToggleSwitch";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  apiBase: string;
  onChangeApiBase: (next: string) => void;
  demoMode: boolean;
  onChangeDemoMode: (next: boolean) => void;
  health: HealthResponse | null;
  healthStatus: "idle" | "checking" | "ok" | "error";
  healthError: string | null;
  onCheckHealth: (overrideBase?: string) => Promise<void>;
}

export function SettingsDrawer({
  open,
  onClose,
  apiBase,
  onChangeApiBase,
  demoMode,
  onChangeDemoMode,
  health,
  healthStatus,
  healthError,
  onCheckHealth,
}: SettingsDrawerProps) {
  const [draft, setDraft] = useState(apiBase);

  useEffect(() => {
    setDraft(apiBase);
  }, [apiBase, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().replace(/\/+$/, "");
    onChangeApiBase(cleaned);
    if (cleaned) {
      await onCheckHealth(cleaned);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="fixed inset-0 bg-[#0b1b17]/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#2f4a41] bg-[#1a2e28] text-[#f2e9cf] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2f4a41] px-6 py-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#e0c98a]">
              Configuration
            </p>
            <h2 id="settings-title" className="mt-1 text-lg font-bold">
              API &amp; Mode Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#2f4a41] bg-[#0f241f] text-[#9db5a8] transition-colors hover:border-[#e0c98a]/60 hover:text-[#f2e9cf]"
            aria-label="Close settings drawer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <div className="rounded-xl border border-[#2f4a41] bg-[#0f241f] p-4">
            <ToggleSwitch
              id="drawer-demo-mode"
              checked={demoMode}
              onChange={onChangeDemoMode}
              label="Demo data mode"
              description="Use built-in realistic responses chosen by filename keywords (dog, crow, rain, mix) instead of calling a live server."
            />
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label
                htmlFor="api-base-input"
                className="block font-mono text-[11px] uppercase tracking-[0.16em] text-[#9db5a8]"
              >
                API Base URL (in-memory only)
              </label>
              <div className="relative mt-2">
                <Server
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9db5a8]"
                  aria-hidden="true"
                />
                <input
                  id="api-base-input"
                  type="url"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="https://your-tunnel.ngrok-free.app"
                  className="w-full rounded-lg border border-[#2f4a41] bg-[#0f241f] py-2.5 pl-10 pr-3 font-mono text-sm text-[#f2e9cf] placeholder:text-[#9db5a8]/55 focus:border-[#e0c98a] focus:outline-none"
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#9db5a8]">
                Stored only in React memory — nothing is written to localStorage and no API key is ever kept in the browser. All requests include{" "}
                <code className="font-mono text-[#e0c98a]">
                  ngrok-skip-browser-warning: true
                </code>
                .
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#e0c98a] px-4 py-2 text-sm font-semibold text-[#0f241f] transition-opacity hover:opacity-90"
              >
                Save &amp; check health
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft("");
                  onChangeApiBase("");
                  onChangeDemoMode(true);
                }}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#2f4a41] bg-[#0f241f] px-4 py-2 text-sm font-medium text-[#9db5a8] transition-colors hover:border-[#9db5a8] hover:text-[#f2e9cf]"
              >
                Reset
              </button>
            </div>
          </form>

          {/* Live /health status block */}
          <div className="rounded-xl border border-[#2f4a41] bg-[#0f241f] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9db5a8]">
                {(draft.trim() || apiBase) ? "GET /health" : "GET /api/health"}
              </span>
              <button
                type="button"
                onClick={() => onCheckHealth(draft.trim() || apiBase)}
                disabled={healthStatus === "checking"}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e0c98a] transition-opacity hover:opacity-80 disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${healthStatus === "checking" ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>Re-check</span>
              </button>
            </div>

            <div className="mt-3 text-sm">
              {healthStatus === "checking" && (
                <p className="text-[#9db5a8]">Checking endpoint reachability...</p>
              )}
              {healthStatus === "idle" && (
                <p className="text-[#9db5a8]">
                  Enter a backend URL above to test live inference and Adaption AI availability.
                </p>
              )}
              {healthStatus === "ok" && health && (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 font-medium text-[#4c9f70]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Backend reachable (ok: {String(health.ok)})</span>
                  </p>
                  <p className="font-mono text-xs text-[#f2e9cf]">
                    &quot;adaption&quot;: {String(health.adaption)}
                  </p>
                </div>
              )}
              {healthStatus === "error" && (
                <p className="flex items-start gap-2 text-[#e8a33d]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{healthError || "Unable to reach the server."}</span>
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-[#2f4a41] pt-5 text-xs leading-relaxed text-[#9db5a8]">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
              Expected Endpoints
            </p>
            <ul className="mt-2 space-y-1.5 font-mono text-[12px]">
              <li>GET  /health</li>
              <li>POST /analyze (multipart/form-data)</li>
              <li>POST /explain (JSON evidence body)</li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}

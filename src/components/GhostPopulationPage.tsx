import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Ghost,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import rawGhostData from "../data/ghostResults.json";
import type {
  GhostRegionSpecies,
  GhostRegionSummary,
  GhostResultsData,
} from "../types/ghostPopulation";

interface GhostPopulationPageProps {
  onBack: () => void;
}

const WAVES = ["W0", "W1", "W2", "W3"] as const;

function formatSigned(val: number, decimals = 3): string {
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(decimals)}`;
}

function formatPercent(val: number, decimals = 1): string {
  return `${(val * 100).toFixed(decimals)}%`;
}

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\bF2\b/g, "F2")
    .replace(/\braw\b/i, "raw")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

function humanizeGuild(guild?: string): string {
  if (!guild) return "Species";
  return guild
    .replace(/_/g, " ")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

function getRegionBadge(summary: GhostRegionSummary): {
  label: string;
  classes: string;
} {
  if (summary.corrected_change <= -0.1 || summary.p_decline >= 0.98) {
    return {
      label: "Declining",
      classes: "border-[#c0572b]/65 bg-[#c0572b]/18 text-[#f2b399]",
    };
  }
  if (summary.corrected_change <= -0.05 || summary.p_decline >= 0.8) {
    return {
      label: "Watch",
      classes: "border-[#e8a33d]/60 bg-[#e8a33d]/15 text-[#f3cb88]",
    };
  }
  return {
    label: "Stable",
    classes: "border-[#4c9f70]/60 bg-[#4c9f70]/16 text-[#8fd4ac]",
  };
}

/** Map a signed occupancy change (-0.4..+0.4) to a dark-forest red-to-green background color. */
function getHeatmapCellStyle(val: number): { backgroundColor: string; color: string } {
  const clamped = Math.max(-0.4, Math.min(0.4, val));
  const t = Math.abs(clamped) / 0.4;
  if (clamped < 0) {
    const r = Math.round(26 + t * 166);
    const g = Math.round(46 + t * 41);
    const b = Math.round(40 + t * 3);
    return {
      backgroundColor: `rgb(${r}, ${g}, ${b})`,
      color: "#f2e9cf",
    };
  }
  if (clamped > 0) {
    const r = Math.round(26 + t * 50);
    const g = Math.round(46 + t * 113);
    const b = Math.round(40 + t * 72);
    return {
      backgroundColor: `rgb(${r}, ${g}, ${b})`,
      color: "#f2e9cf",
    };
  }
  return {
    backgroundColor: "#1a2e28",
    color: "#f2e9cf",
  };
}

function getVerdictReason(item: GhostRegionSpecies): string {
  const rawStr = formatSigned(item.naive_change);
  const corStr = formatSigned(item.corrected_change);
  if (item.verdict === "GENUINE LOSS") {
    return `Corrected change ${corStr} (90% CI ${formatSigned(item.change_lo90)} to ${formatSigned(item.change_hi90)}), ${Math.round(item.p_decline * 100)}% decline probability; raw trend was ${rawStr}.`;
  }
  if (item.verdict.includes("INCREASE")) {
    return `Raw detections jumped ${rawStr}, but after bias correction the change is ${corStr} (not a confirmed gain).`;
  }
  if (item.verdict.includes("DECLINE")) {
    return `Raw detections dropped ${rawStr}, but after bias correction the change is only ${corStr} (not a real loss).`;
  }
  return `Raw trend ${rawStr} vs corrected trend ${corStr}.`;
}

function EmptyCard({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#2f4a41] bg-[#0f241f]/60 p-6 text-center text-sm text-[#9db5a8]">
      {message}
    </div>
  );
}

export function GhostPopulationPage({ onBack }: GhostPopulationPageProps) {
  const data = rawGhostData as GhostResultsData | null;

  const regionSummary = useMemo(
    () => (Array.isArray(data?.region_summary) ? data.region_summary : []),
    [data]
  );
  const regionSpecies = useMemo(
    () => (Array.isArray(data?.region_species) ? data.region_species : []),
    [data]
  );
  const speciesList = useMemo(
    () => (Array.isArray(data?.species) ? data.species : []),
    [data]
  );

  const regions = useMemo(() => {
    const set = new Set<string>();
    regionSummary.forEach((r) => set.add(r.region));
    regionSpecies.forEach((r) => set.add(r.region));
    return Array.from(set);
  }, [regionSummary, regionSpecies]);

  const speciesIds = useMemo(() => {
    const set = new Set<string>();
    speciesList.forEach((s) => set.add(s.species_id));
    regionSpecies.forEach((r) => set.add(r.species_id));
    return Array.from(set);
  }, [speciesList, regionSpecies]);

  const speciesGuildMap = useMemo(() => {
    const map = new Map<string, string>();
    speciesList.forEach((s) => map.set(s.species_id, s.guild));
    return map;
  }, [speciesList]);

  const [selectedRegion, setSelectedRegion] = useState<string>(
    regions.includes("SOUTH") ? "SOUTH" : regions[0] || ""
  );
  const [selectedSpecies, setSelectedSpecies] = useState<string>(
    speciesIds.includes("SP05") ? "SP05" : speciesIds[0] || ""
  );
  const [heatmapMode, setHeatmapMode] = useState<"raw" | "corrected">("corrected");
  const [cleaningOpen, setCleaningOpen] = useState<boolean>(false);

  const southSummary = regionSummary.find((r) => r.region === "SOUTH");
  const showSouthInsight = Boolean(
    southSummary &&
      southSummary.naive_change > 0.1 &&
      Math.abs(southSummary.corrected_change) < 0.05
  );

  const activeRecord = useMemo(
    () =>
      regionSpecies.find(
        (r) => r.region === selectedRegion && r.species_id === selectedSpecies
      ) || null,
    [regionSpecies, selectedRegion, selectedSpecies]
  );

  const chartData = useMemo(() => {
    if (!activeRecord?.trajectory) return [];
    return WAVES.map((wave, idx) => {
      const lo = Number(activeRecord.trajectory.lo?.[idx] ?? 0);
      const hi = Number(activeRecord.trajectory.hi?.[idx] ?? lo);
      return {
        wave,
        naive: Number(activeRecord.trajectory.naive?.[idx] ?? 0),
        corrected: Number(activeRecord.trajectory.corrected?.[idx] ?? 0),
        lo,
        hi,
        bandBase: lo,
        bandSpan: Math.max(0, Number((hi - lo).toFixed(4))),
      };
    });
  }, [activeRecord]);

  const heatmapMap = useMemo(() => {
    const map = new Map<string, GhostRegionSpecies>();
    regionSpecies.forEach((r) => map.set(`${r.region}::${r.species_id}`, r));
    return map;
  }, [regionSpecies]);

  const genuineLosses = useMemo(
    () =>
      regionSpecies
        .filter((r) => r.verdict === "GENUINE LOSS")
        .sort((a, b) => a.corrected_change - b.corrected_change),
    [regionSpecies]
  );

  const ghosts = useMemo(
    () =>
      regionSpecies
        .filter((r) => r.verdict.startsWith("GHOST"))
        .sort(
          (a, b) =>
            Math.abs(b.naive_change - b.corrected_change) -
            Math.abs(a.naive_change - a.corrected_change)
        ),
    [regionSpecies]
  );

  const cleaningEntries = useMemo(() => {
    const report = data?.cleaning_report;
    if (!report || typeof report !== "object") return { scalars: [], waves: [] };
    const scalars: [string, number][] = [];
    const waves: [string, Record<string, number>][] = [];
    for (const [k, v] of Object.entries(report)) {
      if (typeof v === "number") scalars.push([k, v]);
      else if (v && typeof v === "object") waves.push([k, v]);
    }
    return { scalars, waves };
  }, [data]);

  if (!data) {
    return (
      <section className="topo-bg min-h-screen px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <EmptyCard message="Offline dataset src/data/ghostResults.json is currently unavailable." />
        </div>
      </section>
    );
  }

  const validation = data.validation;
  const trendRec = validation?.trend_recovery_cal_region_x_species;
  const auditSummary = data.audit?.summary;
  const auditSelected = Array.isArray(data.audit?.selected) ? data.audit.selected : [];
  const budgetPct =
    auditSummary && auditSummary.budget > 0
      ? Math.min(100, Math.round((auditSummary.cost_used / auditSummary.budget) * 100))
      : 0;

  return (
    <div className="topo-bg min-h-screen bg-[#0f241f] pb-16 pt-24 text-[#f2e9cf]">
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
        {/* 1. Header */}
        <header className="animate-fade-up border-b border-[#2f4a41]/80 pb-8">
          <button
            type="button"
            onClick={onBack}
            className="mb-5 inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#2f4a41] bg-[#1a2e28] px-3 py-1.5 text-xs font-medium text-[#9db5a8] transition-colors hover:border-[#e0c98a]/60 hover:text-[#e0c98a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to EcoVerse</span>
          </button>

          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#e0c98a]">
            Offline Occupancy Analysis
          </p>
          <h1
            className="font-serif-display mt-2 text-3xl font-normal tracking-tight text-[#f2e9cf] sm:text-5xl"
            style={{ textWrap: "balance" }}
          >
            The Ghost Population
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#9db5a8] sm:text-lg">
            What is truly disappearing, not merely what is no longer detected.
          </p>
        </header>

        {/* 2. Headline Region Cards */}
        <section aria-labelledby="gp-regions-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="gp-regions-heading"
              className="text-xl font-bold text-[#f2e9cf]"
            >
              Regional overview
            </h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
              Change from W0 to W3
            </span>
          </div>

          {regionSummary.length === 0 ? (
            <EmptyCard message="No regional summary records available." />
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {regionSummary.map((r) => {
                const badge = getRegionBadge(r);
                return (
                  <article
                    key={r.region}
                    className="flex flex-col justify-between rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-mono text-sm font-semibold tracking-[0.12em] text-[#f2e9cf]">
                          {r.region}
                        </h3>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#2f4a41] bg-[#0f241f] p-3.5">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9db5a8]">
                            Raw change
                          </p>
                          <p
                            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                              r.naive_change > 0
                                ? "text-[#8fd4ac]"
                                : r.naive_change < 0
                                ? "text-[#f2b399]"
                                : "text-[#f2e9cf]"
                            }`}
                          >
                            {formatSigned(r.naive_change)}
                          </p>
                        </div>
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9db5a8]">
                            Corrected
                          </p>
                          <p
                            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                              r.corrected_change <= -0.1
                                ? "text-[#f2b399]"
                                : r.corrected_change <= -0.05
                                ? "text-[#f3cb88]"
                                : "text-[#8fd4ac]"
                            }`}
                          >
                            {formatSigned(r.corrected_change)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9db5a8] tabular-nums">
                      <span>
                        90% CI {formatSigned(r.lo90)} to {formatSigned(r.hi90)}
                      </span>
                      <span>
                        P(decline) {Math.round(r.p_decline * 100)}%
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {showSouthInsight && (
            <div className="rounded-xl border border-[#e0c98a]/45 bg-[#1a2e28] px-5 py-3.5 text-sm font-medium text-[#f2e9cf]">
              Raw data says SOUTH is increasing; the corrected model says it is stable.
            </div>
          )}
        </section>

        {/* 3. Raw vs Corrected Line Chart */}
        <section
          aria-labelledby="gp-chart-heading"
          className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                Trajectory Comparison
              </p>
              <h2
                id="gp-chart-heading"
                className="mt-1 text-xl font-bold text-[#f2e9cf]"
              >
                Raw vs corrected
              </h2>
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex flex-col gap-1 text-xs text-[#9db5a8]">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
                  Region
                </span>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="min-h-10 rounded-lg border border-[#2f4a41] bg-[#0f241f] px-3 py-2 text-xs font-medium text-[#f2e9cf] focus:border-[#e0c98a] focus:outline-none"
                >
                  {regions.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs text-[#9db5a8]">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
                  Species
                </span>
                <select
                  value={selectedSpecies}
                  onChange={(e) => setSelectedSpecies(e.target.value)}
                  className="min-h-10 rounded-lg border border-[#2f4a41] bg-[#0f241f] px-3 py-2 text-xs font-medium text-[#f2e9cf] focus:border-[#e0c98a] focus:outline-none"
                >
                  {speciesIds.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp} · {humanizeGuild(speciesGuildMap.get(sp))}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {!activeRecord || chartData.length === 0 ? (
            <div className="mt-5">
              <EmptyCard message="Select a valid region and species to view its trajectory." />
            </div>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9db5a8]">
                <span className="font-semibold text-[#f2e9cf]">
                  {activeRecord.region} · {activeRecord.species_id} (
                  {humanizeGuild(speciesGuildMap.get(activeRecord.species_id))})
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#e0c98a]">
                  {activeRecord.verdict}
                </span>
                <span className="tabular-nums">
                  Raw {formatSigned(activeRecord.naive_change)} · Corrected{" "}
                  {formatSigned(activeRecord.corrected_change)}
                </span>
              </div>

              <div className="mt-4 h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 12, right: 18, bottom: 8, left: -12 }}
                  >
                    <CartesianGrid
                      stroke="#2f4a41"
                      strokeDasharray="3 3"
                      strokeOpacity={0.65}
                    />
                    <XAxis
                      dataKey="wave"
                      stroke="#9db5a8"
                      tick={{
                        fill: "#9db5a8",
                        fontSize: 12,
                        fontFamily: "JetBrains Mono, monospace",
                      }}
                      axisLine={{ stroke: "#2f4a41" }}
                      tickLine={{ stroke: "#2f4a41" }}
                    />
                    <YAxis
                      domain={[0, 1]}
                      ticks={[0, 0.25, 0.5, 0.75, 1]}
                      stroke="#9db5a8"
                      tick={{
                        fill: "#9db5a8",
                        fontSize: 11,
                        fontFamily: "JetBrains Mono, monospace",
                      }}
                      axisLine={{ stroke: "#2f4a41" }}
                      tickLine={{ stroke: "#2f4a41" }}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as {
                          naive: number;
                          corrected: number;
                          lo: number;
                          hi: number;
                        };
                        return (
                          <div className="rounded-lg border border-[#2f4a41] bg-[#0f241f]/95 px-3 py-2 text-xs text-[#f2e9cf] shadow-xl">
                            <p className="font-mono font-semibold text-[#e0c98a]">
                              Wave {label}
                            </p>
                            <p className="mt-1 tabular-nums text-[#8fd4ac]">
                              Corrected: {row.corrected.toFixed(3)}
                            </p>
                            <p className="tabular-nums text-[#9db5a8]">
                              90% band: {row.lo.toFixed(3)} – {row.hi.toFixed(3)}
                            </p>
                            <p className="tabular-nums text-[#f29f95]">
                              Raw (naive): {row.naive.toFixed(3)}
                            </p>
                          </div>
                        );
                      }}
                    />
                    {/* Shaded 90% uncertainty band (lo to hi) via stacked Area */}
                    <Area
                      type="linear"
                      dataKey="bandBase"
                      stackId="band"
                      stroke="none"
                      fill="transparent"
                      isAnimationActive={false}
                      legendType="none"
                    />
                    <Area
                      type="linear"
                      dataKey="bandSpan"
                      stackId="band"
                      stroke="none"
                      fill="#4c9f70"
                      fillOpacity={0.22}
                      isAnimationActive={true}
                      name="Uncertainty band (lo–hi)"
                    />
                    <Line
                      type="linear"
                      dataKey="naive"
                      name="Raw (naive)"
                      stroke="#e05252"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 4, fill: "#e05252", stroke: "#0f241f", strokeWidth: 1.5 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="linear"
                      dataKey="corrected"
                      name="Corrected"
                      stroke="#4c9f70"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#4c9f70", stroke: "#0f241f", strokeWidth: 1.5 }}
                      activeDot={{ r: 6 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#2f4a41] pt-3 text-xs text-[#9db5a8]">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-[2px] w-5 border-t-2 border-dashed border-[#e05252]" />
                  Raw (naive)
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-[3px] w-5 rounded bg-[#4c9f70]" />
                  Corrected
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-3 w-5 rounded-sm bg-[#4c9f70]/25 border border-[#4c9f70]/40" />
                  Shaded band (lo–hi)
                </span>
              </div>
            </>
          )}
        </section>

        {/* 4. Heatmap Table */}
        <section
          aria-labelledby="gp-heatmap-heading"
          className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                Species × Region
              </p>
              <h2
                id="gp-heatmap-heading"
                className="mt-1 text-xl font-bold text-[#f2e9cf]"
              >
                W0 → W3 change heatmap
              </h2>
            </div>

            <div
              role="group"
              aria-label="Heatmap metric toggle"
              className="inline-flex w-fit rounded-lg border border-[#2f4a41] bg-[#0f241f] p-1"
            >
              <button
                type="button"
                onClick={() => setHeatmapMode("raw")}
                className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  heatmapMode === "raw"
                    ? "bg-[#e0c98a] text-[#0f241f]"
                    : "text-[#9db5a8] hover:text-[#f2e9cf]"
                }`}
              >
                Raw
              </button>
              <button
                type="button"
                onClick={() => setHeatmapMode("corrected")}
                className={`min-h-9 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  heatmapMode === "corrected"
                    ? "bg-[#e0c98a] text-[#0f241f]"
                    : "text-[#9db5a8] hover:text-[#f2e9cf]"
                }`}
              >
                Corrected
              </button>
            </div>
          </div>

          {speciesIds.length === 0 || regions.length === 0 ? (
            <div className="mt-5">
              <EmptyCard message="No species-by-region records available." />
            </div>
          ) : (
            <>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[520px] border-separate border-spacing-1.5 text-sm">
                  <thead>
                    <tr>
                      <th className="px-2 py-2 text-left font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                        Species
                      </th>
                      {regions.map((region) => (
                        <th
                          key={region}
                          className="px-2 py-2 text-center font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]"
                        >
                          {region}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {speciesIds.map((sp) => (
                      <tr key={sp}>
                        <th className="whitespace-nowrap px-2 py-2 text-left font-normal">
                          <span className="font-mono text-xs font-semibold text-[#f2e9cf]">
                            {sp}
                          </span>
                          <span className="ml-2 hidden text-xs text-[#9db5a8] sm:inline">
                            {humanizeGuild(speciesGuildMap.get(sp))}
                          </span>
                        </th>
                        {regions.map((region) => {
                          const rec = heatmapMap.get(`${region}::${sp}`);
                          if (!rec) {
                            return (
                              <td
                                key={region}
                                className="rounded-lg bg-[#0f241f] px-3 py-2.5 text-center font-mono text-xs text-[#9db5a8]"
                              >
                                —
                              </td>
                            );
                          }
                          const val =
                            heatmapMode === "raw"
                              ? rec.naive_change
                              : rec.corrected_change;
                          const isLoss = rec.verdict === "GENUINE LOSS";
                          const isGhost = rec.verdict.startsWith("GHOST");
                          const isSelected =
                            selectedRegion === region && selectedSpecies === sp;
                          return (
                            <td key={region} className="p-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedRegion(region);
                                  setSelectedSpecies(sp);
                                }}
                                style={getHeatmapCellStyle(val)}
                                className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 font-mono text-xs font-semibold tabular-nums transition-transform hover:scale-[1.02] ${
                                  isSelected
                                    ? "ring-2 ring-[#e0c98a] ring-offset-1 ring-offset-[#1a2e28]"
                                    : ""
                                }`}
                                title={`${region} ${sp}: ${rec.verdict} (raw ${formatSigned(rec.naive_change)}, corrected ${formatSigned(rec.corrected_change)})`}
                              >
                                <span>{formatSigned(val)}</span>
                                {isLoss && (
                                  <Star
                                    className="h-3.5 w-3.5 shrink-0 fill-[#e0c98a] text-[#e0c98a]"
                                    aria-label="Genuine loss"
                                  />
                                )}
                                {isGhost && (
                                  <Ghost
                                    className="h-3.5 w-3.5 shrink-0 text-[#f2e9cf]"
                                    aria-label="Ghost trend"
                                  />
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#2f4a41] pt-3 text-xs text-[#9db5a8]">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="h-3.5 w-3.5 fill-[#e0c98a] text-[#e0c98a]" aria-hidden="true" />
                  GENUINE LOSS
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ghost className="h-3.5 w-3.5 text-[#f2e9cf]" aria-hidden="true" />
                  GHOST trend (misleading)
                </span>
                <span>Click any cell to plot its trajectory above.</span>
              </div>
            </>
          )}
        </section>

        {/* 5. Verdict Lists */}
        <section aria-label="Verdict lists" className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Star className="h-5 w-5 fill-[#e0c98a] text-[#e0c98a]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#f2e9cf]">
                Genuine losses
              </h2>
              <span className="ml-auto font-mono text-xs text-[#9db5a8] tabular-nums">
                {genuineLosses.length}
              </span>
            </div>

            {genuineLosses.length === 0 ? (
              <div className="mt-4">
                <EmptyCard message="No genuine losses flagged in this dataset." />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#2f4a41]/60">
                {genuineLosses.map((item) => (
                  <li key={`${item.region}-${item.species_id}`} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f2e9cf]">
                        {item.region} · {item.species_id}{" "}
                        <span className="font-normal text-[#9db5a8]">
                          ({humanizeGuild(speciesGuildMap.get(item.species_id))})
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#f2b399]">
                        {formatSigned(item.corrected_change)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9db5a8]">
                      {getVerdictReason(item)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <Ghost className="h-5 w-5 text-[#e8a33d]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#f2e9cf]">
                Ghosts (misleading trends)
              </h2>
              <span className="ml-auto font-mono text-xs text-[#9db5a8] tabular-nums">
                {ghosts.length}
              </span>
            </div>

            {ghosts.length === 0 ? (
              <div className="mt-4">
                <EmptyCard message="No ghost trends flagged in this dataset." />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#2f4a41]/60">
                {ghosts.map((item) => (
                  <li key={`${item.region}-${item.species_id}`} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#f2e9cf]">
                        {item.region} · {item.species_id}{" "}
                        <span className="font-normal text-[#9db5a8]">
                          ({humanizeGuild(speciesGuildMap.get(item.species_id))})
                        </span>
                      </span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#e8a33d]">
                        {item.verdict.includes("INCREASE")
                          ? "Ghost gain"
                          : "Ghost drop"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9db5a8]">
                      {getVerdictReason(item)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 6. Validation Panel */}
        <section
          aria-labelledby="gp-validation-heading"
          className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
            Held-out Verification
          </p>
          <h2
            id="gp-validation-heading"
            className="mt-1 text-xl font-bold text-[#f2e9cf]"
          >
            Naive vs Our model
          </h2>

          {!validation ? (
            <div className="mt-4">
              <EmptyCard message="Validation metrics are not available." />
            </div>
          ) : (
            <>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#2f4a41]">
                      <th className="py-2.5 pr-4 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                        Metric
                      </th>
                      <th className="px-3 py-2.5 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                        Naive
                      </th>
                      <th className="pl-3 py-2.5 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#e0c98a]">
                        Our model
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2f4a41]/60">
                    <tr>
                      <td className="py-3 pr-4 text-[#f2e9cf]">
                        AUC (higher is better)
                        <span className="ml-2 text-xs text-[#9db5a8]">
                          any detection / rate
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#9db5a8]">
                        {validation.naive_any_detection.auc.toFixed(4)} /{" "}
                        {validation.naive_detection_rate.auc.toFixed(4)}
                      </td>
                      <td className="pl-3 py-3 text-right font-mono font-bold tabular-nums text-[#8fd4ac]">
                        {validation.hmm_model.auc.toFixed(4)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-[#f2e9cf]">
                        Brier score (lower is better)
                        <span className="ml-2 text-xs text-[#9db5a8]">
                          any detection / rate
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#9db5a8]">
                        {validation.naive_any_detection.brier.toFixed(4)} /{" "}
                        {validation.naive_detection_rate.brier.toFixed(4)}
                      </td>
                      <td className="pl-3 py-3 text-right font-mono font-bold tabular-nums text-[#8fd4ac]">
                        {validation.hmm_model.brier.toFixed(4)}
                      </td>
                    </tr>
                    {trendRec && (
                      <>
                        <tr>
                          <td className="py-3 pr-4 text-[#f2e9cf]">
                            Trend RMSE (lower is better)
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[#9db5a8]">
                            {trendRec.rmse_naive.toFixed(3)}
                          </td>
                          <td className="pl-3 py-3 text-right font-mono font-bold tabular-nums text-[#8fd4ac]">
                            {trendRec.rmse_model.toFixed(3)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 pr-4 text-[#f2e9cf]">
                            Trend correlation (higher is better)
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[#9db5a8]">
                            {trendRec.corr_naive.toFixed(3)}
                          </td>
                          <td className="pl-3 py-3 text-right font-mono font-bold tabular-nums text-[#8fd4ac]">
                            {trendRec.corr_model.toFixed(3)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-3 pr-4 text-[#f2e9cf]">
                            Trend sign agreement
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[#9db5a8]">
                            {formatPercent(trendRec.sign_agree_naive)}
                          </td>
                          <td className="pl-3 py-3 text-right font-mono font-bold tabular-nums text-[#8fd4ac]">
                            {formatPercent(trendRec.sign_agree_model)}
                          </td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>

              <p className="mt-4 border-t border-[#2f4a41] pt-3 text-xs text-[#9db5a8]">
                Measured on labelled sites held out of training.
              </p>
            </>
          )}
        </section>

        {/* 7. Field Verification */}
        <section
          aria-labelledby="gp-audit-heading"
          className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                Audit Plan
              </p>
              <h2
                id="gp-audit-heading"
                className="mt-1 text-xl font-bold text-[#f2e9cf]"
              >
                Field verification
              </h2>
            </div>

            {auditSummary?.constraint_ok === true && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#4c9f70]/60 bg-[#4c9f70]/16 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8fd4ac]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Constraints met</span>
              </span>
            )}
          </div>

          {auditSummary && (
            <div className="mt-4 rounded-xl border border-[#2f4a41] bg-[#0f241f] p-4">
              <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9db5a8]">
                    Budget used
                  </span>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#f2e9cf]">
                    {auditSummary.cost_used} / {auditSummary.budget} ({budgetPct}%)
                  </p>
                </div>

                <div className="flex flex-wrap gap-4">
                  {Object.entries(auditSummary.per_region || {}).map(
                    ([region, count]) => (
                      <div key={region}>
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9db5a8]">
                          {region}
                        </span>
                        <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#e0c98a]">
                          {count} sites
                        </p>
                      </div>
                    )
                  )}
                </div>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1a2e28]">
                <div
                  className="h-full rounded-full bg-[#4c9f70]"
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>
          )}

          {auditSelected.length === 0 ? (
            <div className="mt-4">
              <EmptyCard message="No field verification sites selected." />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2f4a41]">
                    <th className="py-2.5 pr-4 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Site
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Region
                    </th>
                    <th className="px-3 py-2.5 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Cost
                    </th>
                    <th className="pl-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Why selected
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2f4a41]/60">
                  {auditSelected.map((site) => (
                    <tr
                      key={site.site_id}
                      className="transition-colors hover:bg-[#203830]/50"
                    >
                      <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs font-semibold text-[#f2e9cf]">
                        {site.site_id}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-[#e0c98a]">
                        {site.region}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs tabular-nums text-[#f2e9cf]">
                        {site.audit_cost}
                      </td>
                      <td className="pl-4 py-3 text-xs leading-relaxed text-[#9db5a8]">
                        {site.why}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 8. Collapsible Data Cleaning Report */}
        <section
          aria-labelledby="gp-cleaning-heading"
          className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28]"
        >
          <button
            type="button"
            onClick={() => setCleaningOpen((prev) => !prev)}
            aria-expanded={cleaningOpen}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
                Audit Trail
              </p>
              <h2
                id="gp-cleaning-heading"
                className="mt-0.5 text-lg font-bold text-[#f2e9cf]"
              >
                Data cleaning report
              </h2>
            </div>
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2f4a41] bg-[#0f241f] text-[#f2e9cf]">
              {cleaningOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {cleaningOpen && (
            <div className="border-t border-[#2f4a41] px-5 pb-6 pt-4 sm:px-6">
              {cleaningEntries.scalars.length === 0 ? (
                <EmptyCard message="No cleaning report entries found." />
              ) : (
                <dl className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {cleaningEntries.scalars.map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-baseline justify-between gap-3 border-b border-[#2f4a41]/50 py-1.5 text-xs"
                    >
                      <dt className="text-[#9db5a8]">{humanizeKey(key)}</dt>
                      <dd className="shrink-0 font-mono font-semibold tabular-nums text-[#f2e9cf]">
                        {value.toLocaleString()}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {cleaningEntries.waves.length > 0 && (
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  {cleaningEntries.waves.map(([key, waveObj]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-[#2f4a41] bg-[#0f241f] p-3.5"
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#e0c98a]">
                        {humanizeKey(key)}
                      </p>
                      <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                        {Object.entries(waveObj).map(([wave, val]) => (
                          <div key={wave}>
                            <p className="font-mono text-[10px] text-[#9db5a8]">
                              {wave}
                            </p>
                            <p className="font-mono text-xs font-semibold tabular-nums text-[#f2e9cf]">
                              {Number(val).toFixed(3)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 9. Offline Footer Note */}
        <footer className="flex items-center justify-center gap-2 border-t border-[#2f4a41]/70 pt-6 text-center text-xs text-[#9db5a8]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4c9f70]" aria-hidden="true" />
          <span>The Ghost Population analysis is computed offline by a local Python script. This page only displays its results.</span>
        </footer>
      </div>
    </div>
  );
}

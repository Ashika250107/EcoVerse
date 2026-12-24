import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { AnalysisMap } from "../types";

interface ObservationMapProps {
  map: AnalysisMap;
  verdictLabel: string;
}

interface StarShapeProps {
  cx?: number;
  cy?: number;
}

function RedStarMarker({ cx = 0, cy = 0 }: StarShapeProps) {
  const outer = 13;
  const inner = 5.5;
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }

  return (
    <g aria-label="Your observation location">
      <circle
        cx={cx}
        cy={cy}
        r={18}
        fill="#ef4444"
        fillOpacity={0.18}
        stroke="#ef4444"
        strokeOpacity={0.55}
        strokeWidth={1.2}
      />
      <polygon
        points={points.join(" ")}
        fill="#ef4444"
        stroke="#f2e9cf"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </g>
  );
}

interface TooltipPayloadItem {
  payload?: {
    x: number;
    y: number;
    g?: string;
    label?: string;
    isStar?: boolean;
  };
}

function MapTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#2f4a41] bg-[#0f241f]/95 px-3 py-2 text-xs text-[#f2e9cf] shadow-xl">
      <p className="font-semibold text-[#e0c98a]">
        {item.isStar ? "Your observation" : item.g}
      </p>
      {item.label && <p className="mt-0.5 text-[#9db5a8]">{item.label}</p>}
      <p className="mt-1 font-mono text-[11px] tabular-nums text-[#f2e9cf]/85">
        ({item.x.toFixed(2)}, {item.y.toFixed(2)})
      </p>
    </div>
  );
}

export function ObservationMap({ map, verdictLabel }: ObservationMapProps) {
  const known = map.points.filter((p) => p.g === "known animal");
  const noise = map.points.filter((p) => p.g === "noise");
  const unknown = map.points.filter((p) => p.g === "unknown species");
  const starPoint = [
    { x: map.star[0], y: map.star[1], g: "observation", label: verdictLabel, isStar: true },
  ];

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
            Embedding Space
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#f2e9cf]">
            Observation map
          </h3>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#9db5a8]">
          Star: ({map.star[0].toFixed(2)}, {map.star[1].toFixed(2)})
        </span>
      </div>

      <div className="mt-4 h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 14, right: 16, bottom: 12, left: -12 }}>
            <CartesianGrid stroke="#2f4a41" strokeDasharray="3 3" strokeOpacity={0.65} />
            <XAxis
              type="number"
              dataKey="x"
              name="Dim 1"
              stroke="#9db5a8"
              tick={{ fill: "#9db5a8", fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}
              tickLine={{ stroke: "#2f4a41" }}
              axisLine={{ stroke: "#2f4a41" }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="Dim 2"
              stroke="#9db5a8"
              tick={{ fill: "#9db5a8", fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}
              tickLine={{ stroke: "#2f4a41" }}
              axisLine={{ stroke: "#2f4a41" }}
            />
            <ZAxis range={[52, 52]} />
            <Tooltip content={<MapTooltip />} cursor={{ strokeDasharray: "3 3", stroke: "#e0c98a" }} />
            <Scatter name="Known animal" data={known} fill="#4c9f70" fillOpacity={0.78} />
            <Scatter name="Noise" data={noise} fill="#9aa5b1" fillOpacity={0.72} />
            <Scatter name="Unknown species" data={unknown} fill="#e8a33d" fillOpacity={0.82} />
            <Scatter
              name="Your observation"
              data={starPoint}
              fill="#ef4444"
              shape={<RedStarMarker />}
              isAnimationActive={true}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#2f4a41] pt-3 text-xs text-[#9db5a8]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#4c9f70]" aria-hidden="true" />
          Known animal
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#9aa5b1]" aria-hidden="true" />
          Noise
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e8a33d]" aria-hidden="true" />
          Unknown species
        </span>
        <span className="inline-flex items-center gap-2 font-medium text-[#f2e9cf]">
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
            <polygon
              points="12,2 15,9 22,9.5 16.8,14.2 18.4,21.2 12,17.5 5.6,21.2 7.2,14.2 2,9.5 9,9"
              fill="#ef4444"
              stroke="#f2e9cf"
              strokeWidth="1.5"
            />
          </svg>
          Your observation
        </span>
      </div>
    </div>
  );
}

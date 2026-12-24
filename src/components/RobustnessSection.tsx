import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ROBUSTNESS_ROWS } from "../config";

const CHART_DATA = [
  { condition: "Clean", multimodal: 0.97, audioOnly: 0.97 },
  { condition: "Some noise", multimodal: 0.97, audioOnly: 0.97 },
  { condition: "Heavy noise", multimodal: 0.97, audioOnly: 0.75 },
];

export function RobustnessSection() {
  return (
    <section
      id="robustness"
      className="scroll-mt-20 border-t border-[#2f4a41]/70 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      aria-labelledby="robustness-heading"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#e0c98a]">
            Evaluation
          </p>
          <h2
            id="robustness-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[#f2e9cf] sm:text-3xl"
          >
            Robustness under noise
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9db5a8]">
            Combining sound and camera-trap imagery preserves accuracy even when
            acoustic noise heavily corrupts the audio embedding.
          </p>
        </div>

        <div className="mt-8 grid items-stretch gap-6 lg:grid-cols-12">
          {/* Static benchmark table */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6 lg:col-span-6">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[340px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2f4a41]">
                    <th className="py-3 pr-4 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Input
                    </th>
                    <th className="px-3 py-3 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Clean
                    </th>
                    <th className="px-3 py-3 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Some noise
                    </th>
                    <th className="py-3 pl-3 text-right font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#9db5a8]">
                      Heavy noise
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2f4a41]/60">
                  {ROBUSTNESS_ROWS.map((row) => (
                    <tr key={row.input} className="transition-colors hover:bg-[#203830]/60">
                      <td className="py-4 pr-4 font-semibold text-[#f2e9cf]">
                        {row.input}
                      </td>
                      <td className="px-3 py-4 text-right font-mono tabular-nums text-[#4c9f70]">
                        {row.clean.toFixed(2)}
                      </td>
                      <td className="px-3 py-4 text-right font-mono tabular-nums text-[#4c9f70]">
                        {row.someNoise.toFixed(2)}
                      </td>
                      <td
                        className={`py-4 pl-3 text-right font-mono tabular-nums font-semibold ${
                          row.heavyNoise >= 0.9 ? "text-[#4c9f70]" : "text-[#e8a33d]"
                        }`}
                      >
                        {row.heavyNoise.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-5 border-t border-[#2f4a41] pt-4 text-xs leading-relaxed text-[#9db5a8]">
              Evaluated on held-out clips; noise added at embedding level.
            </p>
          </div>

          {/* Visual comparison chart */}
          <div className="rounded-2xl border border-[#2f4a41] bg-[#1a2e28] p-5 sm:p-6 lg:col-span-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
              Accuracy comparison
            </p>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={CHART_DATA} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                  <CartesianGrid stroke="#2f4a41" strokeDasharray="3 3" strokeOpacity={0.6} />
                  <XAxis
                    dataKey="condition"
                    stroke="#9db5a8"
                    tick={{ fill: "#9db5a8", fontSize: 12 }}
                    axisLine={{ stroke: "#2f4a41" }}
                    tickLine={{ stroke: "#2f4a41" }}
                  />
                  <YAxis
                    domain={[0.5, 1]}
                    ticks={[0.5, 0.75, 1]}
                    stroke="#9db5a8"
                    tick={{ fill: "#9db5a8", fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}
                    axisLine={{ stroke: "#2f4a41" }}
                    tickLine={{ stroke: "#2f4a41" }}
                  />
                  <Tooltip
                    formatter={(val) => [Number(val).toFixed(2), "Accuracy"]}
                    contentStyle={{
                      backgroundColor: "#0f241f",
                      borderColor: "#2f4a41",
                      borderRadius: "8px",
                      color: "#f2e9cf",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", color: "#9db5a8" }} />
                  <Bar
                    dataKey="multimodal"
                    name="Sound + photo"
                    fill="#4c9f70"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="audioOnly"
                    name="Sound only"
                    fill="#e0c98a"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

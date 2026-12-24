import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { PIPELINE_STEPS } from "../config";

export function HowItWorksSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = PIPELINE_STEPS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-t border-[#2f4a41]/70 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      aria-labelledby="how-heading"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#e0c98a]">
            Pipeline
          </p>
          <h2
            id="how-heading"
            className="mt-2 text-2xl font-bold tracking-tight text-[#f2e9cf] sm:text-3xl"
          >
            How it works
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#9db5a8]">
            Five stages turn raw, incomplete field observations into calibrated
            open-set verdicts and human-readable explanations.
          </p>
        </div>

        {/* 5-step horizontal stepper (vertical on mobile) */}
        <ol className="mt-8 grid gap-3 lg:grid-cols-5 lg:gap-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li key={step.id} className="relative flex items-stretch">
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex w-full flex-col rounded-xl border p-4 text-left transition-all ${
                    isActive
                      ? "border-[#e0c98a] bg-[#203830]"
                      : "border-[#2f4a41] bg-[#1a2e28] hover:border-[#e0c98a]/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isActive ? "text-[#e0c98a]" : "text-[#9db5a8]"
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9db5a8]">
                      {step.subtitle}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold leading-snug text-[#f2e9cf]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#9db5a8]">
                    {step.summary}
                  </p>
                </button>

                {idx < PIPELINE_STEPS.length - 1 && (
                  <ChevronRight
                    className="pointer-events-none hidden h-4 w-4 shrink-0 self-center text-[#e0c98a]/55 lg:block lg:mx-0.5"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>

        {/* Selected stage detail bar */}
        <div className="mt-5 rounded-xl border border-[#2f4a41] bg-[#1a2e28] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0c98a]">
              Stage 0{activeIndex + 1} · {current.title}
            </span>
          </div>
          <p className="mt-2 max-w-4xl text-sm leading-relaxed text-[#f2e9cf]/90">
            {current.detail}
          </p>
        </div>
      </div>
    </section>
  );
}

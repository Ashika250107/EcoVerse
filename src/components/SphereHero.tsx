import { ArrowDownRight, ScanSearch, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LOGO_URL } from "../config";
import {
  ARCHIVE_SPECIMENS,
  buildSpecimenArtwork,
  type ArchiveSpecimen,
} from "../lib/archiveSpecimens";
import type { DemoScenarioId, VerdictKind } from "../types";

interface SphereHeroProps {
  onAnalyseSpecimen: (scenario: DemoScenarioId) => void;
  gridView: boolean;
  onToggleGridView: () => void;
  adaptionReady: boolean;
  demoMode: boolean;
}

const RAD = Math.PI / 180;
const PITCH_LIMIT = 32;

const KIND_COLOR: Record<VerdictKind, string> = {
  KNOWN: "#4c9f70",
  UNKNOWN: "#e8a33d",
  NOISE: "#9aa5b1",
  AMBIGUOUS: "#c0572b",
};

interface UnitVec {
  x: number;
  y: number;
  z: number;
  rot: string;
}

export function SphereHero({
  onAnalyseSpecimen,
  gridView,
  onToggleGridView,
  adaptionReady,
  demoMode,
}: SphereHeroProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const [dims, setDims] = useState({ radius: 290, cardW: 138, persp: 1120, hw: 560 });

  const focusedIdxRef = useRef(-1);
  focusedIdxRef.current = focusedIdx;

  const artworks = useMemo(
    () => ARCHIVE_SPECIMENS.map((s) => buildSpecimenArtwork(s)),
    []
  );

  // Fibonacci sphere distribution matching the attached 3D portfolio code
  const units = useMemo<UnitVec[]>(() => {
    const N = ARCHIVE_SPECIMENS.length;
    const GA = Math.PI * (3 - Math.sqrt(5));
    return ARCHIVE_SPECIMENS.map((_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const th = i * GA;
      const x = Math.cos(th) * rad;
      const z = Math.sin(th) * rad;
      const lat = Math.asin(y) * (180 / Math.PI);
      const lon = Math.atan2(x, z) * (180 / Math.PI);
      return {
        x,
        y,
        z,
        rot: ` rotateY(${lon.toFixed(2)}deg) rotateX(${lat.toFixed(2)}deg)`,
      };
    });
  }, []);

  // Measure responsive sphere geometry
  useEffect(() => {
    const measure = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const hr = w <= 380 ? 0.34 : w <= 640 ? 0.38 : 0.42;
      const wr = w <= 380 ? 0.44 : w <= 640 ? 0.48 : 0.5;
      const floor = w <= 380 ? 115 : w <= 640 ? 132 : 175;
      const r = Math.max(floor, Math.min(410, h * hr, w * wr));
      const scale = w <= 380 ? 0.45 : w <= 640 ? 0.46 : 0.47;
      const cardW = Math.round(Math.max(82, r * scale));
      const persp = w <= 380 ? 640 : w <= 640 ? 780 : w <= 900 ? 940 : 1140;
      const hw = Math.min(w * 0.82, 600);
      setDims({ radius: r, cardW, persp, hw });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Escape closes the lightbox
  useEffect(() => {
    if (focusedIdx < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusedIdx(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusedIdx]);

  // Smooth rAF camera loop with drag inertia and subtle idle drift
  useEffect(() => {
    const world = worldRef.current;
    const headline = headlineRef.current;
    const stage = stageRef.current;
    if (!world || !headline || !stage) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let dragX = 0;
    let dragY = -4;
    let velX = 0;
    let velY = 0;
    let dragging = false;
    let px = 0;
    let py = 0;
    let moved = 0;
    let rafId = 0;

    const clampPitch = () => {
      if (dragY > PITCH_LIMIT) {
        dragY = PITCH_LIMIT;
        velY = 0;
      }
      if (dragY < -PITCH_LIMIT) {
        dragY = -PITCH_LIMIT;
        velY = 0;
      }
    };

    const onDown = (e: PointerEvent) => {
      if (focusedIdxRef.current >= 0) return;
      dragging = true;
      velX = 0;
      velY = 0;
      moved = 0;
      px = e.clientX;
      py = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      moved += Math.abs(dx) + Math.abs(dy);
      dragX += dx * 0.16;
      dragY -= dy * 0.14;
      velX = dx * 0.16;
      velY = -dy * 0.14;
      clampPitch();
      px = e.clientX;
      py = e.clientY;
    };

    const onUp = () => {
      dragging = false;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (moved > 8) {
        e.stopPropagation();
        moved = 0;
      }
    };

    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    stage.addEventListener("click", onClickCapture, true);

    const frame = () => {
      const lit = focusedIdxRef.current >= 0;

      if (!lit && !dragging) {
        if (Math.abs(velX) > 0.002 || Math.abs(velY) > 0.002) {
          dragX += velX;
          dragY += velY;
          velX *= 0.94;
          velY *= 0.94;
          clampPitch();
        } else if (!prefersReduced) {
          // Gentle alive drift so the sphere breathes until dragged
          dragX += 0.055;
        }
      }

      world.style.transform = `translateZ(0px) rotateY(${dragX.toFixed(
        3
      )}deg) rotateX(${dragY.toFixed(3)}deg)`;

      // Counter-rotate headline so it stays square to the viewer inside the sphere
      headline.style.transform = `rotateX(${(-dragY).toFixed(
        3
      )}deg) rotateY(${(-dragX).toFixed(3)}deg) translateZ(${(
        dims.radius * 0.62
      ).toFixed(1)}px)`;

      // Per-card depth shading (flat black wash instead of heavy GPU filters)
      const ca = Math.cos(dragX * RAD);
      const sa = Math.sin(dragX * RAD);
      const cb = Math.cos(dragY * RAD);
      const sb = Math.sin(dragY * RAD);

      for (let i = 0; i < units.length; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const u = units[i];
        const pyu = -u.y;
        const rz = pyu * sb + u.z * cb;
        const zf = -sa * u.x + ca * rz;
        const base = 0.16 + 0.84 * Math.pow((zf + 1) / 2, 0.85);
        let dimN = 1 - base;
        let opacity = 1;
        if (lit) {
          dimN = Math.min(1, dimN + 0.72);
          if (i === focusedIdxRef.current) opacity = 0;
        }
        el.style.opacity = opacity.toFixed(2);
        const shade = el.firstElementChild as HTMLElement | null;
        if (shade) {
          shade.style.setProperty("--d", dimN.toFixed(2));
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("click", onClickCapture, true);
    };
  }, [dims.radius, units]);

  const activeSpecimen: ArchiveSpecimen | null =
    focusedIdx >= 0 ? ARCHIVE_SPECIMENS[focusedIdx] : null;

  return (
    <section
      id="top"
      aria-label="Interactive 3D wildlife observation archive"
      className="relative h-[100dvh] min-h-[620px] w-full overflow-hidden border-b border-[#2f4a41]/70 bg-[#050c0a]"
    >
      {/* 3D Perspective Sphere Stage */}
      <div
        ref={stageRef}
        className={`absolute inset-0 cursor-grab select-none overflow-hidden transition-all duration-700 active:cursor-grabbing ${
          gridView ? "pointer-events-none opacity-0 blur-md" : "opacity-100"
        }`}
        style={{
          perspective: `${dims.persp}px`,
          perspectiveOrigin: "50% 50%",
          touchAction: "pan-y",
        }}
      >
        <div
          ref={worldRef}
          className="absolute left-1/2 top-1/2 h-0 w-0"
          style={{ transformStyle: "preserve-3d", willChange: "transform" }}
        >
          {/* Orbiting Fibonacci cards */}
          {ARCHIVE_SPECIMENS.map((specimen, i) => {
            const u = units[i];
            const cardH = specimen.tall ? dims.cardW * 1.18 : dims.cardW / 1.5;
            return (
              <div
                key={specimen.id}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                data-sphere-card
                role="button"
                tabIndex={0}
                aria-label={`Inspect ${specimen.title} (${specimen.kind})`}
                onClick={() => setFocusedIdx(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setFocusedIdx(i);
                  }
                }}
                className="group absolute left-0 top-0 cursor-pointer"
                style={{
                  width: `${dims.cardW}px`,
                  height: `${cardH}px`,
                  marginLeft: `${-dims.cardW / 2}px`,
                  marginTop: `${-cardH / 2}px`,
                  transform: `translate3d(${(u.x * dims.radius).toFixed(
                    1
                  )}px, ${(-u.y * dims.radius).toFixed(1)}px, ${(
                    u.z * dims.radius
                  ).toFixed(1)}px)${u.rot}`,
                }}
              >
                <div
                  className="sphere-card-shade relative h-full w-full overflow-hidden rounded-[4px] bg-[#0a1411] transition-transform duration-300 group-hover:scale-105"
                  style={{ ["--d" as string]: "0" }}
                >
                  <img
                    src={artworks[i]}
                    alt={`${specimen.title} field specimen`}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 rounded-[4px]"
                    style={{ background: "rgba(3, 8, 6, var(--d, 0))" }}
                  />
                </div>
              </div>
            );
          })}

          {/* Centered Serif Headline suspended inside the orb */}
          <div
            ref={headlineRef}
            className="pointer-events-none absolute left-0 top-0 text-center"
            style={{
              width: `${dims.hw}px`,
              marginLeft: `${-dims.hw / 2}px`,
            }}
          >
            <div className="absolute left-0 top-0 w-full -translate-y-1/2 px-4">
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.26em] text-[#e0c98a]/90">
                {demoMode ? "Adaption AI · Field Archive" : "Adaption AI · Live"}
              </p>
              <h1
                className="font-serif-display text-4xl font-normal leading-[1.04] tracking-tight text-[#f2e9cf] drop-shadow-[0_4px_28px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-6xl"
                style={{ textWrap: "balance" }}
              >
                EcoVerse
              </h1>
              <p className="mt-3 text-sm font-medium text-[#f2e9cf]/80 drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)] sm:text-base">
                Every sound. Every shadow. A discovery.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Atmospheric vignette matching the attached archive */}
      {!gridView && focusedIdx < 0 && (
        <div className="sphere-vignette pointer-events-none absolute inset-0 z-10" />
      )}

      {/* Flat Grid View Overlay */}
      <div
        className={`absolute inset-0 z-20 overflow-y-auto bg-[#050c0a]/96 px-4 pb-28 pt-24 transition-opacity duration-500 sm:px-8 ${
          gridView
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ARCHIVE_SPECIMENS.map((specimen, i) => (
            <button
              key={specimen.id}
              type="button"
              data-sphere-card
              onClick={() => setFocusedIdx(i)}
              className="group relative aspect-[3/2] overflow-hidden rounded-md border border-[#2f4a41]/70 bg-[#0b1b17] text-left transition-transform duration-300 hover:border-[#e0c98a]/70"
            >
              <img
                src={artworks[i]}
                alt={`${specimen.title} field specimen`}
                className="h-full w-full object-cover opacity-85 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#050c0a]/95 via-[#050c0a]/55 to-transparent px-4 pb-3 pt-8">
                <div>
                  <p className="font-serif-display text-base text-[#f2e9cf]">
                    {specimen.title}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9db5a8]">
                    {specimen.location}
                  </p>
                </div>
                <span
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: KIND_COLOR[specimen.kind] }}
                >
                  {specimen.kind}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-left Identity & Grid Switch (inspired by attached UI bio block) */}
      <div
        className={`absolute bottom-5 left-5 z-30 flex max-w-xs flex-col gap-3 transition-opacity duration-500 sm:bottom-8 sm:left-8 ${
          focusedIdx >= 0 ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="hidden items-center gap-3.5 sm:flex">
          <img
            src={LOGO_URL}
            alt="EcoVerse animated emblem"
            className="h-12 w-12 shrink-0 rounded-md border border-[#2f4a41]/80 bg-[#0b1b17] object-contain p-1"
          />
          <div>
            <p className="font-serif-display text-lg leading-tight text-[#f2e9cf]">
              Team EverLine
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9db5a8]">
              OOTY HACKS 2026 · Mission 02
            </p>
          </div>
        </div>

        <p className="hidden max-w-[270px] text-xs leading-relaxed text-[#f2e9cf]/65 lg:block">
          Drag the orb to explore acoustic and camera-trap sightings, or click any
          frame to inspect and analyse with{" "}
          <span className="text-[#e0c98a]">
            Adaption AI{adaptionReady ? " (live)" : ""}
          </span>
          .
        </p>

        {/* 4-square grid toggle button matching attached UI */}
        <button
          type="button"
          onClick={onToggleGridView}
          aria-label={gridView ? "Return to 3D sphere view" : "Switch to flat grid view"}
          className="inline-flex h-11 w-fit items-center gap-3 rounded-lg border border-[#2f4a41]/90 bg-[#0b1b17]/80 px-3 backdrop-blur-sm transition-colors hover:border-[#e0c98a]/70"
        >
          <span className="grid h-4 w-4 grid-cols-2 gap-[3px]" aria-hidden="true">
            <span
              className={`rounded-[1px] bg-[#f2e9cf] transition-transform ${
                gridView ? "translate-x-[1px] translate-y-[1px]" : ""
              }`}
            />
            <span className="rounded-[1px] bg-[#f2e9cf]" />
            <span className="rounded-[1px] bg-[#f2e9cf]" />
            <span
              className={`rounded-[1px] bg-[#f2e9cf] transition-transform ${
                gridView ? "-translate-x-[1px] -translate-y-[1px]" : ""
              }`}
            />
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#f2e9cf]">
            {gridView ? "Orb view" : "Grid view"}
          </span>
        </button>
      </div>

      {/* Bottom-center Drag cue matching attached UI */}
      {!gridView && focusedIdx < 0 && (
        <div className="pointer-events-none absolute bottom-8 left-1/2 z-30 hidden -translate-x-1/2 items-center gap-2.5 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.24em] text-[#f2e9cf]/50 md:flex">
          <span className="cue-line relative block h-[1px] w-10 overflow-hidden bg-[#f2e9cf]/25" />
          <span>Drag to rotate</span>
        </div>
      )}

      {/* Bottom-right Primary CTA */}
      <div
        className={`absolute bottom-5 right-5 z-30 transition-opacity duration-500 sm:bottom-8 sm:right-8 ${
          focusedIdx >= 0 ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <a
          href="#analyser"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e0c98a]/70 bg-[#e0c98a] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#0f241f] shadow-lg transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#f2e9cf]"
        >
          <span>Try the analyser</span>
          <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {/* Editorial Specimen Lightbox Plate (matching attached UI) */}
      {activeSpecimen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#030806]/82 p-4 backdrop-blur-sm sm:p-8"
          onClick={() => setFocusedIdx(-1)}
        >
          <div
            className="animate-fade-up w-full max-w-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative overflow-hidden rounded-md border border-[#2f4a41] bg-[#0b1b17] shadow-2xl">
              <img
                src={artworks[focusedIdx]}
                alt={activeSpecimen.title}
                className="aspect-[3/2] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setFocusedIdx(-1)}
                className="absolute right-3 top-3 inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[#f2e9cf]/65 bg-[#050c0a]/65 px-3 py-1.5 text-xs font-medium text-[#f2e9cf] backdrop-blur-sm transition-colors hover:border-[#e0c98a] hover:text-[#e0c98a]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-12 sm:items-start">
              <div className="sm:col-span-5">
                <p
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: KIND_COLOR[activeSpecimen.kind] }}
                >
                  {activeSpecimen.kind} · {activeSpecimen.confidence}
                </p>
                <h2
                  id="lightbox-title"
                  className="font-serif-display mt-1 text-2xl text-[#f2e9cf]"
                >
                  {activeSpecimen.title}
                </h2>
                <p className="mt-1 text-xs text-[#9db5a8]">
                  {activeSpecimen.location}
                </p>
              </div>
              <div className="sm:col-span-7">
                <p className="text-sm leading-relaxed text-[#f2e9cf]/85">
                  {activeSpecimen.note}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const scenario = activeSpecimen.scenario;
                    setFocusedIdx(-1);
                    onAnalyseSpecimen(scenario);
                  }}
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#e0c98a] px-4 py-2 text-xs font-bold text-[#0f241f] transition-colors hover:bg-[#f2e9cf]"
                >
                  <ScanSearch className="h-4 w-4" aria-hidden="true" />
                  <span>Analyse this observation</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

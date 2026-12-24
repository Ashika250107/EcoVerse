import type { DemoScenarioId, VerdictKind } from "../types";

export interface ArchiveSpecimen {
  id: string;
  title: string;
  location: string;
  kind: VerdictKind;
  scenario: DemoScenarioId;
  note: string;
  tall?: boolean;
  code: string;
  confidence: string;
  motif: "canine" | "avian" | "rain" | "overlap" | "frog" | "deer" | "owl" | "wind";
}

export const ARCHIVE_SPECIMENS: ArchiveSpecimen[] = [
  {
    id: "canine-dawn",
    title: "Before the Dust Settled",
    location: "Nilgiri Foothills · Station 04",
    kind: "KNOWN",
    scenario: "dog",
    note: "Harmonic bark bursts aligned cleanly across both audio and silhouette encoders with ambient canopy rain below 18%.",
    code: "REC-014",
    confidence: "98%",
    motif: "canine",
  },
  {
    id: "crow-ridge",
    title: "Unlisted Ridge Call",
    location: "Shola Canopy · Station 09",
    kind: "UNKNOWN",
    scenario: "crow",
    note: "Rapid descending calls landed outside every known species prototype. Preserved without forcing a label for specialist review.",
    code: "OBS-099",
    confidence: "84%",
    motif: "avian",
    tall: true,
  },
  {
    id: "monsoon-veil",
    title: "Small Weather",
    location: "Avalanche Valley · Station 02",
    kind: "NOISE",
    scenario: "rain",
    note: "Broadband rainfall energy dominated the spectrogram without structured harmonic vocalizations.",
    code: "ENV-010",
    confidence: "93%",
    motif: "rain",
  },
  {
    id: "dusk-overlap",
    title: "Two Voices at Dusk",
    location: "Pykara Margin · Station 07",
    kind: "AMBIGUOUS",
    scenario: "mix",
    note: "Overlapping avian whistles and low-frequency barks triggered cross-modal disagreement beneath the certainty gate.",
    code: "AMB-022",
    confidence: "46%",
    motif: "overlap",
  },
  {
    id: "canopy-owl",
    title: "Listening Posture",
    location: "Silent Valley · Station 11",
    kind: "KNOWN",
    scenario: "dog",
    note: "Clear tonal contour captured at dawn. Nearest archived reference matched within tight cosine distance.",
    code: "REC-031",
    confidence: "96%",
    motif: "owl",
  },
  {
    id: "moss-frog",
    title: "Borrowed Trust",
    location: "Mukurthi Stream · Station 15",
    kind: "UNKNOWN",
    scenario: "crow",
    note: "High-frequency amphibian trill fell between catalogued prototypes. Queued inside the open-set novelty cluster.",
    code: "OBS-118",
    confidence: "79%",
    motif: "frog",
  },
  {
    id: "fern-drift",
    title: "Against the Weather",
    location: "Ooty Ridge · Station 03",
    kind: "NOISE",
    scenario: "rain",
    note: "Sustained gust turbulence across the microphone windscreen; visual trap confirmed an empty frame.",
    code: "ENV-044",
    confidence: "91%",
    motif: "wind",
    tall: true,
  },
  {
    id: "pale-edge",
    title: "The Pale Edge",
    location: "Mudumalai Buffer · Station 06",
    kind: "KNOWN",
    scenario: "dog",
    note: "Joint audio-vision fusion remained steady even after synthetic noise was injected at embedding level.",
    code: "REC-052",
    confidence: "97%",
    motif: "deer",
  },
  {
    id: "shadow-wing",
    title: "Perfect Arithmetic",
    location: "Emerald Lake · Station 12",
    kind: "UNKNOWN",
    scenario: "crow",
    note: "Distinct silhouette paired with unfamiliar overtones. Flagged for ornithological review.",
    code: "OBS-141",
    confidence: "82%",
    motif: "avian",
  },
  {
    id: "blur-crossing",
    title: "Everything at Once",
    location: "Kundah Trail · Station 08",
    kind: "AMBIGUOUS",
    scenario: "mix",
    note: "Motion-blurred camera-trap frame paired with heavy rain masking the lower frequency band.",
    code: "AMB-063",
    confidence: "49%",
    motif: "overlap",
  },
  {
    id: "still-bark",
    title: "Nine Hours of Nothing",
    location: "Upper Bhavani · Station 16",
    kind: "KNOWN",
    scenario: "dog",
    note: "Single clear acoustic burst confirmed by high-contrast camera silhouette at first light.",
    code: "REC-077",
    confidence: "95%",
    motif: "canine",
  },
  {
    id: "night-drip",
    title: "Shallow Water",
    location: "Doddabetta Slope · Station 05",
    kind: "NOISE",
    scenario: "rain",
    note: "Repetitive canopy leaf-drip signature cleanly rejected by the ambient noise prototype gate.",
    code: "ENV-081",
    confidence: "90%",
    motif: "rain",
  },
  {
    id: "ridge-echo",
    title: "First Season",
    location: "Coonoor Escarpment · Station 18",
    kind: "UNKNOWN",
    scenario: "crow",
    note: "Self-supervised clustering isolated this clip away from known animals and background noise.",
    code: "OBS-173",
    confidence: "81%",
    motif: "frog",
  },
  {
    id: "low-ground",
    title: "Low Ground",
    location: "Sigur Corridor · Station 10",
    kind: "KNOWN",
    scenario: "dog",
    note: "Dual-modality agreement yielded high calibrated confidence with negligible background interference.",
    code: "REC-088",
    confidence: "98%",
    motif: "deer",
    tall: true,
  },
  {
    id: "twilight-static",
    title: "A Line of Mist",
    location: "Kotagiri Basin · Station 14",
    kind: "AMBIGUOUS",
    scenario: "mix",
    note: "Partial sensor occlusion left competing top candidates with insufficient margin.",
    code: "AMB-092",
    confidence: "44%",
    motif: "wind",
  },
  {
    id: "left-behind",
    title: "Left Behind",
    location: "Shola Sanctuary · Station 19",
    kind: "KNOWN",
    scenario: "dog",
    note: "Even with simulated photo dropout, the audio prototype held above the known-species threshold.",
    code: "REC-104",
    confidence: "91%",
    motif: "owl",
  },
  {
    id: "the-other-side",
    title: "The Other Side",
    location: "Western Ghats · Station 21",
    kind: "UNKNOWN",
    scenario: "crow",
    note: "Unmatched harmonic profile queued for Adaption AI dataset curation and expert verification.",
    code: "OBS-205",
    confidence: "86%",
    motif: "avian",
  },
  {
    id: "heavy-canopy",
    title: "Census",
    location: "Nilgiri Biosphere · Station 01",
    kind: "NOISE",
    scenario: "rain",
    note: "Dense wind shear across high canopy; logged as environmental baseline for future SNR calibration.",
    code: "ENV-119",
    confidence: "92%",
    motif: "rain",
  },
];

const KIND_ACCENT: Record<VerdictKind, { stroke: string; bgTop: string; bgBottom: string }> = {
  KNOWN: { stroke: "#4c9f70", bgTop: "#132c24", bgBottom: "#081410" },
  UNKNOWN: { stroke: "#e8a33d", bgTop: "#2b2213", bgBottom: "#0e0c07" },
  NOISE: { stroke: "#9aa5b1", bgTop: "#1b2429", bgBottom: "#0a1013" },
  AMBIGUOUS: { stroke: "#c0572b", bgTop: "#2a1711", bgBottom: "#0e0907" },
};

/** Generate bespoke dark-forest wildlife specimen plate SVGs (zero broken external URLs). */
export function buildSpecimenArtwork(specimen: ArchiveSpecimen): string {
  const c = KIND_ACCENT[specimen.kind];

  const motifSvg = (() => {
    switch (specimen.motif) {
      case "canine":
        return `<path d="M108 188 L136 134 L162 126 L180 96 L194 114 L208 130 L244 142 L268 176 L282 188 L268 198 L250 166 L242 212 L222 212 L218 176 L174 176 L166 212 L146 212 L144 170 L124 198 Z" fill="${c.stroke}" fill-opacity="0.22" stroke="${c.stroke}" stroke-width="1.8"/>`;
      case "avian":
        return `<path d="M96 142 Q154 88 198 128 Q242 82 304 136 Q244 148 216 164 L224 206 L198 184 L172 206 L182 162 Q142 146 96 142 Z" fill="${c.stroke}" fill-opacity="0.2" stroke="${c.stroke}" stroke-width="1.8"/>`;
      case "deer":
        return `<g stroke="${c.stroke}" stroke-width="1.8" fill="${c.stroke}" fill-opacity="0.18"><path d="M150 206 L160 156 L194 142 L226 146 L238 206 M190 142 L198 104 L214 96"/><path d="M196 102 L180 76 M186 88 L174 84 M206 98 L224 72 M214 86 L228 84" fill="none"/></g>`;
      case "owl":
        return `<g stroke="${c.stroke}" stroke-width="1.7" fill="${c.stroke}" fill-opacity="0.18"><ellipse cx="200" cy="148" rx="44" ry="56"/><circle cx="182" cy="128" r="10" fill="none"/><circle cx="218" cy="128" r="10" fill="none"/><circle cx="182" cy="128" r="3" fill="${c.stroke}"/><circle cx="218" cy="128" r="3" fill="${c.stroke}"/><path d="M194 139 L200 149 L206 139 Z"/></g>`;
      case "frog":
        return `<g stroke="${c.stroke}" stroke-width="1.8" fill="${c.stroke}" fill-opacity="0.2"><ellipse cx="200" cy="156" rx="48" ry="28"/><circle cx="174" cy="128" r="9"/><circle cx="226" cy="128" r="9"/><path d="M154 166 Q124 190 148 202 M246 166 Q276 190 252 202" fill="none"/></g>`;
      case "wind":
        return `<g stroke="${c.stroke}" stroke-width="1.6" fill="none" stroke-opacity="0.72"><path d="M64 114 Q146 86 226 114 T336 108"/><path d="M48 148 Q132 122 212 148 T352 144"/><path d="M78 182 Q164 160 244 182 T326 176"/></g>`;
      case "overlap":
        return `<g><ellipse cx="174" cy="152" rx="68" ry="34" fill="${c.stroke}" fill-opacity="0.2" stroke="${c.stroke}" stroke-width="1.7" stroke-dasharray="6 4"/><ellipse cx="224" cy="128" rx="54" ry="26" fill="#e0c98a" fill-opacity="0.14" stroke="#e0c98a" stroke-width="1.4" stroke-dasharray="4 4"/></g>`;
      default:
        return `<g stroke="${c.stroke}" stroke-opacity="0.58" stroke-width="1.5"><line x1="108" y1="68" x2="88" y2="148"/><line x1="158" y1="54" x2="140" y2="136"/><line x1="214" y1="72" x2="196" y2="156"/><line x1="264" y1="60" x2="246" y2="142"/><line x1="308" y1="84" x2="290" y2="168"/><line x1="184" y1="126" x2="164" y2="210"/><line x1="238" y1="138" x2="218" y2="218"/></g>`;
    }
  })();

  // Subtle acoustic waveform ribbon along the bottom of every plate
  const waveBars = Array.from({ length: 28 }, (_, i) => {
    const h = 4 + Math.round(Math.abs(Math.sin(i * 0.65 + specimen.code.charCodeAt(4)) * Math.cos(i * 0.25)) * 18);
    return `<rect x="${30 + i * 12}" y="${224 - h}" width="5" height="${h}" rx="2" fill="${c.stroke}" fill-opacity="0.55"/>`;
  }).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="266" viewBox="0 0 400 266">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c.bgTop}"/>
        <stop offset="100%" stop-color="${c.bgBottom}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="266" fill="url(#g)"/>
    <g stroke="#2f4a41" stroke-width="0.9" stroke-opacity="0.45">
      <path d="M0 64 Q100 32 200 68 T400 58" fill="none"/>
      <path d="M0 118 Q120 82 220 120 T400 108" fill="none"/>
      <path d="M0 176 Q110 144 240 178 T400 166" fill="none"/>
    </g>
    ${motifSvg}
    ${waveBars}
    <g stroke="#f2e9cf" stroke-opacity="0.3" stroke-width="1">
      <line x1="20" y1="20" x2="42" y2="20"/><line x1="20" y1="20" x2="20" y2="42"/>
      <line x1="380" y1="20" x2="358" y2="20"/><line x1="380" y1="20" x2="380" y2="42"/>
    </g>
    <text x="30" y="34" fill="#f2e9cf" fill-opacity="0.82" font-family="monospace" font-size="11" letter-spacing="1.4">${specimen.code}</text>
    <text x="370" y="34" text-anchor="end" fill="${c.stroke}" font-family="monospace" font-size="11" font-weight="bold" letter-spacing="1.4">${specimen.kind} · ${specimen.confidence}</text>
    <text x="30" y="246" fill="#f2e9cf" fill-opacity="0.9" font-family="Georgia, serif" font-size="15">${specimen.title}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

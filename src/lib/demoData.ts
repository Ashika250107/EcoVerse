import type {
  AnalysisEvidence,
  AnalysisResult,
  DemoScenarioId,
  ExplainResponse,
  MapPoint,
  Modality,
} from "../types";

/** Deterministic pseudo-random helper so demo scatter maps remain stable. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function generateMapPoints(seed: number): MapPoint[] {
  const rand = seeded(seed);
  const points: MapPoint[] = [];

  // Known animal clusters
  const knownCenters: [number, number, string][] = [
    [-2.4, 2.1, "dog cluster"],
    [-1.1, 3.0, "cat / felid cluster"],
    [-3.1, 0.4, "cervid / ungulate"],
    [-0.5, 1.4, "porcine cluster"],
    [0.8, 2.4, "galliform cluster"],
  ];
  knownCenters.forEach(([cx, cy, label]) => {
    for (let i = 0; i < 11; i++) {
      points.push({
        x: Number((cx + (rand() - 0.5) * 1.45).toFixed(2)),
        y: Number((cy + (rand() - 0.5) * 1.35).toFixed(2)),
        g: "known animal",
        label,
      });
    }
  });

  // Noise cluster (ambient rain / wind / rustle)
  for (let i = 0; i < 24; i++) {
    points.push({
      x: Number((2.5 + (rand() - 0.5) * 2.1).toFixed(2)),
      y: Number((-2.0 + (rand() - 0.5) * 1.8).toFixed(2)),
      g: "noise",
      label: i % 2 === 0 ? "rain / canopy drip" : "wind / foliage",
    });
  }

  // Unknown species outlier cluster
  for (let i = 0; i < 16; i++) {
    points.push({
      x: Number((-2.6 + (rand() - 0.5) * 1.65).toFixed(2)),
      y: Number((-2.6 + (rand() - 0.5) * 1.55).toFixed(2)),
      g: "unknown species",
      label: "unassigned bioacoustic outlier",
    });
  }

  return points;
}

/** Build an embedding map placing the observation star inside the matching verdict cluster. */
export function buildMapForResult(kind: AnalysisResult["kind"], label: string) {
  const seed =
    kind === "KNOWN" ? 101 : kind === "UNKNOWN" ? 202 : kind === "NOISE" ? 303 : 404;
  const points = generateMapPoints(seed);
  const hash = label.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const jitterX = ((hash % 17) - 8) * 0.08;
  const jitterY = (((hash >> 2) % 17) - 8) * 0.08;

  const star: [number, number] =
    kind === "KNOWN"
      ? [Number((-1.75 + jitterX).toFixed(2)), Number((1.95 + jitterY).toFixed(2))]
      : kind === "UNKNOWN"
      ? [Number((-2.65 + jitterX).toFixed(2)), Number((-2.55 + jitterY).toFixed(2))]
      : kind === "NOISE"
      ? [Number((2.55 + jitterX).toFixed(2)), Number((-1.95 + jitterY).toFixed(2))]
      : [Number((0.15 + jitterX).toFixed(2)), Number((-0.15 + jitterY).toFixed(2))];

  return { points, star };
}

/** Generate a realistic base64 Mel-spectrogram PNG matching the dark forest aesthetic. */
export function generateSpectrogramDataUrl(scenario: DemoScenarioId): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 240;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const w = canvas.width;
  const h = canvas.height;
  const rand = seeded(
    scenario === "dog" ? 11 : scenario === "crow" ? 23 : scenario === "rain" ? 37 : 53
  );

  // Base deep forest canvas
  ctx.fillStyle = "#0b1b17";
  ctx.fillRect(0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  const palette = (v: number): [number, number, number] => {
    const t = Math.max(0, Math.min(1, v));
    // Deep forest -> sage -> gold/amber -> bright cream peak
    if (t < 0.35) {
      const k = t / 0.35;
      return [
        Math.round(11 + k * 24),
        Math.round(27 + k * 56),
        Math.round(23 + k * 46),
      ];
    }
    if (t < 0.72) {
      const k = (t - 0.35) / 0.37;
      return [
        Math.round(35 + k * 145),
        Math.round(83 + k * 90),
        Math.round(69 + k * 16),
      ];
    }
    const k = (t - 0.72) / 0.28;
    return [
      Math.round(180 + k * 66),
      Math.round(173 + k * 62),
      Math.round(85 + k * 112),
    ];
  };

  for (let x = 0; x < w; x++) {
    const u = x / w;
    for (let y = 0; y < h; y++) {
      const f = 1 - y / h; // normalized frequency 0..1
      let energy = 0.05 + rand() * 0.07;

      if (scenario === "dog") {
        // Two sharp harmonic bark bursts with clear overtones
        const bursts = [0.22, 0.52, 0.76];
        for (const b of bursts) {
          const dt = (u - b) / 0.055;
          if (Math.abs(dt) < 2.2) {
            const env = Math.exp(-dt * dt * 1.6);
            const pitch = 0.22 + 0.08 * Math.exp(-Math.pow((u - b + 0.02) * 14, 2));
            for (let k = 1; k <= 4; k++) {
              const df = (f - pitch * k) / 0.032;
              energy += env * Math.exp(-df * df) * (0.85 / k);
            }
          }
        }
      } else if (scenario === "crow") {
        // Rapid descending frequency-modulated unknown avian/corvid calls
        const calls = [0.14, 0.3, 0.46, 0.68, 0.83];
        for (let i = 0; i < calls.length; i++) {
          const c = calls[i];
          const dt = (u - c) / 0.048;
          if (Math.abs(dt) < 2.0) {
            const env = Math.exp(-dt * dt * 1.2);
            const sweep = 0.72 - 0.26 * (u - c) * 6 + Math.sin(u * 90 + i) * 0.035;
            const d1 = (f - sweep) / 0.026;
            const d2 = (f - (sweep - 0.18)) / 0.022;
            energy += env * (Math.exp(-d1 * d1) * 0.82 + Math.exp(-d2 * d2) * 0.52);
          }
        }
      } else if (scenario === "rain") {
        // Broadband rain texture with random micro-droplet vertical streaks
        const broadband = 0.25 + 0.14 * Math.sin(f * Math.PI);
        const ripple = Math.sin(u * 40 + f * 18) * 0.04;
        const drop = rand() > 0.992 ? 0.42 : 0;
        energy += broadband + ripple + rand() * 0.22 + drop;
        energy *= 0.85;
      } else {
        // Ambiguous overlapping bark + rain broadband + high insect chirp
        energy += 0.14 + rand() * 0.16 + Math.sin(f * Math.PI) * 0.08;
        const bark = Math.exp(-Math.pow((u - 0.35) / 0.09, 2));
        energy += bark * Math.exp(-Math.pow((f - 0.28) / 0.045, 2)) * 0.68;
        energy += bark * Math.exp(-Math.pow((f - 0.54) / 0.04, 2)) * 0.36;
        const bird = Math.exp(-Math.pow((u - 0.64) / 0.07, 2));
        energy += bird * Math.exp(-Math.pow((f - 0.72) / 0.03, 2)) * 0.72;
      }

      const [r, g, b] = palette(energy);
      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Subtle frequency / time axis ticks
  ctx.strokeStyle = "rgba(242, 233, 207, 0.14)";
  ctx.lineWidth = 1;
  ctx.font = "11px 'JetBrains Mono', monospace";
  ctx.fillStyle = "rgba(242, 233, 207, 0.68)";
  const freqs = ["16 kHz", "8 kHz", "4 kHz", "1 kHz"];
  freqs.forEach((lbl, idx) => {
    const yy = 22 + idx * 62;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
    ctx.fillText(lbl, 10, yy - 5);
  });

  const times = ["0.0s", "1.0s", "2.0s", "3.0s", "4.0s"];
  times.forEach((lbl, idx) => {
    const xx = 68 + idx * 165;
    ctx.fillText(lbl, xx, h - 8);
  });

  return canvas.toDataURL("image/png");
}

/** Synthesize a short playable WAV file in memory so demo presets have real audio playback. */
export function buildDemoAudioFile(scenario: DemoScenarioId): File {
  const sampleRate = 16000;
  const duration = 2.4;
  const length = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, length * 2, true);

  const rand = seeded(scenario.charCodeAt(0) * 97);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sample = 0;
    if (scenario === "dog") {
      const burst = (c: number) => Math.exp(-Math.pow((t - c) / 0.11, 2));
      const env = burst(0.5) + burst(1.25) + burst(1.85);
      sample = env * (0.45 * Math.sin(2 * Math.PI * 360 * t) + 0.28 * Math.sin(2 * Math.PI * 720 * t));
    } else if (scenario === "crow") {
      const env = Math.exp(-Math.pow((t - 0.6) / 0.18, 2)) + Math.exp(-Math.pow((t - 1.55) / 0.2, 2));
      const freq = 1120 - 280 * Math.sin(t * 7);
      sample = env * (0.36 * Math.sin(2 * Math.PI * freq * t) + 0.18 * Math.sin(2 * Math.PI * freq * 1.5 * t));
    } else if (scenario === "rain") {
      sample = (rand() * 2 - 1) * 0.26 * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.7 * t));
    } else {
      const bark = Math.exp(-Math.pow((t - 0.85) / 0.15, 2));
      const bird = Math.exp(-Math.pow((t - 1.55) / 0.14, 2));
      sample =
        (rand() * 2 - 1) * 0.14 +
        bark * 0.35 * Math.sin(2 * Math.PI * 390 * t) +
        bird * 0.32 * Math.sin(2 * Math.PI * 1640 * t);
    }
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const names: Record<DemoScenarioId, string> = {
    dog: "dog_canopy_sample.wav",
    crow: "crow_ridge_unknown.wav",
    rain: "rain_monsoon_ambient.wav",
    mix: "mix_dusk_overlap.wav",
  };

  return new File([buffer], names[scenario], { type: "audio/wav" });
}

/** Generate a stylized camera-trap field-frame SVG data URL (no stock photos) for demo presets. */
export function buildDemoImageDataUrl(scenario: DemoScenarioId): string {
  const palette: Record<DemoScenarioId, { bg: string; accent: string; caption: string; stamp: string }> = {
    dog: { bg: "#142721", accent: "#4c9f70", caption: "CANINE SILHOUETTE", stamp: "CAM-04 · 06:42 IST" },
    crow: { bg: "#242117", accent: "#e8a33d", caption: "UNCATALOGUED AVIAN", stamp: "CAM-09 · 17:18 IST" },
    rain: { bg: "#182328", accent: "#9aa5b1", caption: "EMPTY RAIN FRAME", stamp: "CAM-02 · 02:11 IST" },
    mix: { bg: "#251a15", accent: "#c0572b", caption: "MOTION BLUR OVERLAP", stamp: "CAM-07 · 19:04 IST" },
  };
  const cfg = palette[scenario];

  const subject =
    scenario === "dog"
      ? `<path d="M128 196 L154 146 L178 138 L194 112 L206 126 L216 142 L248 152 L268 186 L284 196 L272 204 L254 176 L246 218 L228 218 L224 184 L184 184 L176 218 L158 218 L156 178 L138 206 Z" fill="${cfg.accent}" fill-opacity="0.32" stroke="${cfg.accent}" stroke-width="2"/>`
      : scenario === "crow"
      ? `<path d="M118 148 Q166 102 204 134 Q244 96 292 142 Q242 152 216 164 L224 202 L202 182 L180 202 L188 162 Q154 150 118 148 Z" fill="${cfg.accent}" fill-opacity="0.3" stroke="${cfg.accent}" stroke-width="2"/>`
      : scenario === "rain"
      ? `<g stroke="${cfg.accent}" stroke-opacity="0.48" stroke-width="1.5"><line x1="120" y1="74" x2="104" y2="146"/><line x1="168" y1="62" x2="152" y2="138"/><line x1="226" y1="78" x2="210" y2="162"/><line x1="274" y1="66" x2="258" y2="148"/><line x1="196" y1="124" x2="180" y2="198"/><line x1="252" y1="138" x2="236" y2="210"/></g>`
      : `<g><ellipse cx="182" cy="158" rx="64" ry="30" fill="${cfg.accent}" fill-opacity="0.24" stroke="${cfg.accent}" stroke-width="1.8" stroke-dasharray="6 4"/><ellipse cx="222" cy="138" rx="46" ry="22" fill="#e0c98a" fill-opacity="0.18" stroke="#e0c98a" stroke-width="1.4" stroke-dasharray="4 4"/></g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260">
    <rect width="400" height="260" fill="${cfg.bg}"/>
    <g stroke="#2f4a41" stroke-width="1" stroke-opacity="0.55">
      <line x1="20" y1="20" x2="62" y2="20"/><line x1="20" y1="20" x2="20" y2="54"/>
      <line x1="380" y1="20" x2="338" y2="20"/><line x1="380" y1="20" x2="380" y2="54"/>
      <line x1="20" y1="240" x2="62" y2="240"/><line x1="20" y1="240" x2="20" y2="206"/>
      <line x1="380" y1="240" x2="338" y2="240"/><line x1="380" y1="240" x2="380" y2="206"/>
    </g>
    ${subject}
    <text x="28" y="38" fill="#f2e9cf" font-family="monospace" font-size="11" letter-spacing="1.4">${cfg.stamp}</text>
    <text x="28" y="226" fill="${cfg.accent}" font-family="monospace" font-size="11" letter-spacing="1.6">${cfg.caption}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Pick demo scenario by filename keywords (dog, crow, rain, mix). */
export function detectScenarioFromFiles(
  audioName: string,
  imageName: string
): DemoScenarioId {
  const combined = `${audioName} ${imageName}`.toLowerCase();
  if (combined.includes("crow") || combined.includes("unknown") || combined.includes("new")) {
    return "crow";
  }
  if (combined.includes("rain") || combined.includes("noise") || combined.includes("wind")) {
    return "rain";
  }
  if (combined.includes("mix") || combined.includes("ambig") || combined.includes("overlap")) {
    return "mix";
  }
  return "dog";
}

export function buildDemoAnalysis(params: {
  audioName: string;
  imageName: string;
  hasAudio: boolean;
  hasImage: boolean;
  killAudio: boolean;
  killImage: boolean;
  scenarioOverride?: DemoScenarioId;
}): AnalysisResult {
  const scenario =
    params.scenarioOverride ?? detectScenarioFromFiles(params.audioName, params.imageName);

  const used: Modality[] = [];
  if (params.hasAudio && !params.killAudio) used.push("audio");
  if (params.hasImage && !params.killImage) used.push("image");

  const share =
    used.length === 2
      ? { audio: 0.54, image: 0.46 }
      : used[0] === "audio"
      ? { audio: 1, image: 0 }
      : used[0] === "image"
      ? { audio: 0, image: 1 }
      : { audio: 0, image: 0 };

  const notes: string[] = [];
  if (params.killAudio) {
    notes.push("Audio input was simulated as missing and excluded from fusion.");
  }
  if (params.killImage) {
    notes.push("Camera-trap photo was simulated as missing and excluded from fusion.");
  }

  const mapPoints = generateMapPoints(
    scenario === "dog" ? 101 : scenario === "crow" ? 202 : scenario === "rain" ? 303 : 404
  );

  if (used.length === 0) {
    return {
      label: "AMBIGUOUS (no usable input)",
      kind: "AMBIGUOUS",
      confidence: 0.12,
      used: [],
      notes: [
        ...notes,
        "Neither audio nor image evidence was available, so the system abstained.",
      ],
      share: { audio: 0, image: 0 },
      nearest_clip: "none",
      audio_top3: [
        ["dog", 0.0],
        ["cat", 0.0],
        ["pig", 0.0],
      ],
      noise_top1: [["rain", 0.0]],
      image_top3: [
        ["dog", 0.0],
        ["cat", 0.0],
        ["cow", 0.0],
      ],
      spectrogram: generateSpectrogramDataUrl("mix"),
      map: { points: mapPoints, star: [0.0, 0.0] },
    };
  }

  if (scenario === "dog") {
    const conf = used.length === 2 ? 0.98 : used[0] === "audio" ? 0.91 : 0.87;
    if (used.length === 1) {
      notes.push(
        `Single-modality inference (${used[0]} only) remained strongly aligned with the dog prototype.`
      );
    } else {
      notes.push("Audio and photo top predictions agree on dog with low noise similarity.");
    }
    return {
      label: "KNOWN (dog)",
      kind: "KNOWN",
      confidence: conf,
      used,
      notes,
      share,
      nearest_clip: "1-100038-A-14.wav",
      audio_top3: [
        ["dog", 0.86],
        ["cat", 0.34],
        ["pig", 0.21],
      ],
      noise_top1: [["rain", 0.16]],
      image_top3: [
        ["dog", 0.82],
        ["cat", 0.28],
        ["cow", 0.14],
      ],
      spectrogram: generateSpectrogramDataUrl("dog"),
      map: { points: mapPoints, star: [-2.25, 2.02] },
    };
  }

  if (scenario === "crow") {
    notes.push(
      "Observation sits outside every known species prototype radius in the joint embedding space."
    );
    if (used.length === 2) {
      notes.push("Both audio harmonics and avian silhouette fell below the known-class margin.");
    }
    return {
      label: "UNKNOWN (possible novel species)",
      kind: "UNKNOWN",
      confidence: used.length === 2 ? 0.84 : 0.74,
      used,
      notes,
      share,
      nearest_clip: "2-048112-B-99.wav",
      audio_top3: [
        ["crow", 0.41],
        ["rooster", 0.36],
        ["hen", 0.29],
      ],
      noise_top1: [["wind", 0.22]],
      image_top3: [
        ["crow", 0.44],
        ["hen", 0.24],
        ["frog", 0.17],
      ],
      spectrogram: generateSpectrogramDataUrl("crow"),
      map: { points: mapPoints, star: [-2.92, -2.74] },
    };
  }

  if (scenario === "rain") {
    notes.push("Broadband acoustic energy dominates the spectrum without harmonic bioacoustic calls.");
    notes.push("Ambient noise prototype exceeded all animal class thresholds.");
    return {
      label: "NOISE (rain)",
      kind: "NOISE",
      confidence: used.length === 2 ? 0.93 : 0.88,
      used,
      notes,
      share,
      nearest_clip: "1-56311-A-10.wav",
      audio_top3: [
        ["dog", 0.14],
        ["cat", 0.11],
        ["frog", 0.09],
      ],
      noise_top1: [["rain", 0.89]],
      image_top3: [
        ["frog", 0.18],
        ["cat", 0.12],
        ["cow", 0.08],
      ],
      spectrogram: generateSpectrogramDataUrl("rain"),
      map: { points: mapPoints, star: [2.78, -1.94] },
    };
  }

  // Ambiguous scenario
  notes.push("Modality conflict: audio resembles dog/bird overlap while photo is blurred across classes.");
  notes.push("Elevated ambient rain score lowers certainty below the automatic assignment threshold.");
  return {
    label: "AMBIGUOUS (conflicting cues)",
    kind: "AMBIGUOUS",
    confidence: 0.46,
    used,
    notes,
    share: used.length === 2 ? { audio: 0.58, image: 0.42 } : share,
    nearest_clip: "3-142008-C-22.wav",
    audio_top3: [
      ["dog", 0.52],
      ["crow", 0.49],
      ["cat", 0.41],
    ],
    noise_top1: [["rain", 0.48]],
    image_top3: [
      ["cat", 0.46],
      ["dog", 0.42],
      ["cow", 0.35],
    ],
    spectrogram: generateSpectrogramDataUrl("mix"),
    map: { points: mapPoints, star: [0.32, -0.45] },
  };
}

export function buildDemoExplanation(evidence: AnalysisEvidence): ExplainResponse {
  const pct = Math.round(evidence.confidence * 100);
  const topAudio = evidence.audio_top3[0];
  const topImage = evidence.image_top3[0];
  const noise = evidence.noise_top1[0];
  const mods =
    evidence.used.length === 2
      ? "both audio and camera-trap photo"
      : evidence.used.length === 1
      ? `the ${evidence.used[0]} input alone`
      : "no active modalities";

  if (evidence.kind === "KNOWN") {
    return {
      adaption_used: true,
      text: `Using ${mods}, the system classified this observation as ${evidence.label} with ${pct}% confidence. The acoustic match led with ${topAudio[0]} (${Math.round(topAudio[1] * 100)}%) and visual evidence supported ${topImage[0]} (${Math.round(topImage[1] * 100)}%), while background ${noise[0]} stayed low at ${Math.round(noise[1] * 100)}%. The nearest archived reference is ${evidence.nearest_clip}.`,
    };
  }

  if (evidence.kind === "UNKNOWN") {
    return {
      adaption_used: true,
      text: `Using ${mods}, this recording and frame did not match any catalogued species closely enough to assign a label. Even the closest candidate (${topAudio[0]} at ${Math.round(topAudio[1] * 100)}% audio similarity) sat well outside our known species boundary, and ambient ${noise[0]} remained modest (${Math.round(noise[1] * 100)}%). It is flagged at ${pct}% open-set novelty confidence for specialist review alongside ${evidence.nearest_clip}.`,
    };
  }

  if (evidence.kind === "NOISE") {
    return {
      adaption_used: false,
      text: `Based on ${mods}, this sample is best explained as background ${noise[0]} (${Math.round(noise[1] * 100)}% match) rather than wildlife. All animal prototypes scored near baseline (highest: ${topAudio[0]} at ${Math.round(topAudio[1] * 100)}%). Closest reference clip: ${evidence.nearest_clip}.`,
    };
  }

  return {
    adaption_used: true,
    text: `Using ${mods}, the system withheld a firm species label (${pct}% confidence) because signals compete closely. Audio favours ${topAudio[0]} (${Math.round(topAudio[1] * 100)}%) alongside elevated ${noise[0]} (${Math.round(noise[1] * 100)}%), while the image favours ${topImage[0]} (${Math.round(topImage[1] * 100)}%). Review ${evidence.nearest_clip} or provide a clearer second modality before logging this sighting.`,
  };
}

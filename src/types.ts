export type VerdictKind = "KNOWN" | "UNKNOWN" | "NOISE" | "AMBIGUOUS";

export type Modality = "audio" | "image";

export type MapGroup = "known animal" | "noise" | "unknown species";

export interface MapPoint {
  x: number;
  y: number;
  g: MapGroup;
  label?: string;
}

export interface AnalysisMap {
  points: MapPoint[];
  star: [number, number];
}

export interface AnalysisResult {
  label: string;
  kind: VerdictKind;
  confidence: number;
  used: Modality[];
  notes: string[];
  share: {
    audio: number;
    image: number;
  };
  nearest_clip: string;
  audio_top3: [string, number][];
  noise_top1: [string, number][];
  image_top3: [string, number][];
  spectrogram?: string;
  map?: AnalysisMap;
  error?: string;
}

export type AnalysisEvidence = Omit<AnalysisResult, "spectrogram" | "map">;

export interface ExplainResponse {
  text: string;
  adaption_used: boolean;
  notice?: string;
  model?: string;
}

export interface HealthResponse {
  ok: boolean;
  adaption: boolean;
  multimodal?: boolean;
  model?: string;
  source?: string;
}

export type DemoScenarioId = "dog" | "crow" | "rain" | "mix";

import type {
  AnalysisEvidence,
  AnalysisResult,
  ExplainResponse,
  HealthResponse,
} from "../types";

const BASE_HEADERS: Record<string, string> = {
  "ngrok-skip-browser-warning": "true",
};

function normalizeBase(base: string): string {
  return base.trim().replace(/\/+$/, "");
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function inferAudioMime(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".flac")) return "audio/flac";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".webm")) return "audio/webm";
  return "audio/wav";
}

function inferImageMime(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/** Check backend reachability and Adaption AI / multimodal status via external API_BASE or local server /api/health. */
export async function checkHealth(
  apiBase: string,
  signal?: AbortSignal
): Promise<HealthResponse> {
  const root = normalizeBase(apiBase);
  const url = root ? `${root}/health` : "/api/health";

  const res = await fetch(url, {
    method: "GET",
    headers: BASE_HEADERS,
    signal,
  });

  if (!res.ok) {
    throw new Error(`Health check failed with status ${res.status}.`);
  }

  const data = (await res.json()) as Partial<HealthResponse>;
  return {
    ok: Boolean(data.ok),
    adaption: Boolean(data.adaption),
    multimodal: data.multimodal,
    model: data.model,
    source: data.source || (root ? "external" : "server"),
  };
}

/**
 * Submit optional audio and image files for real-time multimodal analysis.
 * Uses the user's external API_BASE/analyze (multipart/form-data) when configured,
 * otherwise calls our built-in server route POST /api/analyze powered by @google/genai.
 */
export async function analyzeObservation(
  apiBase: string,
  payload: {
    audio: File | null;
    image: File | null;
    killAudio: boolean;
    killImage: boolean;
  },
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const root = normalizeBase(apiBase);

  if (root) {
    const form = new FormData();
    if (payload.audio) {
      form.append("audio", payload.audio);
    }
    if (payload.image) {
      form.append("image", payload.image);
    }
    form.append("kill_audio", String(payload.killAudio));
    form.append("kill_image", String(payload.killImage));

    const res = await fetch(`${root}/analyze`, {
      method: "POST",
      headers: BASE_HEADERS,
      body: form,
      signal,
    });

    const data = (await res.json().catch(() => null)) as
      | (AnalysisResult & { error?: string })
      | null;

    if (!res.ok || data?.error) {
      throw new Error(
        data?.error || `Analysis request failed with status ${res.status}.`
      );
    }

    if (!data) {
      throw new Error("Server returned an empty response.");
    }

    return data;
  }

  // Built-in server-side real-time multimodal analysis
  const body: Record<string, unknown> = {
    killAudio: payload.killAudio,
    killImage: payload.killImage,
    audioName: payload.audio?.name || "",
    imageName: payload.image?.name || "",
  };

  if (payload.audio && !payload.killAudio) {
    body.audioBase64 = await fileToBase64(payload.audio);
    body.audioMime = inferAudioMime(payload.audio);
  }

  if (payload.image && !payload.killImage) {
    body.imageBase64 = await fileToBase64(payload.image);
    body.imageMime = inferImageMime(payload.image);
  }

  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });

  const data = (await res.json().catch(() => null)) as
    | (AnalysisResult & { error?: string })
    | null;

  if (!res.ok || data?.error) {
    throw new Error(
      data?.error || `Live analysis failed with status ${res.status}.`
    );
  }

  if (!data) {
    throw new Error("Server returned an empty analysis response.");
  }

  return data;
}

/** Strip heavy image/map payloads before sending evidence to POST /explain. */
export function extractEvidence(result: AnalysisResult): AnalysisEvidence {
  const { spectrogram: _s, map: _m, ...evidence } = result;
  return evidence;
}

/**
 * Request a plain-English explanation grounded in the analysis evidence.
 * Uses the user's external API_BASE/explain when configured, otherwise calls
 * our built-in server-side Adaption AI proxy at POST /api/explain.
 */
export async function explainObservation(
  apiBase: string,
  evidence: AnalysisEvidence,
  signal?: AbortSignal
): Promise<ExplainResponse> {
  const root = normalizeBase(apiBase);
  const url = root ? `${root}/explain` : "/api/explain";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ evidence }),
    signal,
  });

  const data = (await res.json().catch(() => null)) as
    | (Partial<ExplainResponse> & { error?: string })
    | null;

  if (!res.ok || data?.error) {
    throw new Error(
      data?.error || `Explanation request failed with status ${res.status}.`
    );
  }

  return {
    text:
      typeof data?.text === "string" && data.text.trim()
        ? data.text.trim()
        : "No explanation text was returned by the server.",
    adaption_used: Boolean(data?.adaption_used),
    notice: typeof data?.notice === "string" ? data.notice : undefined,
    model: typeof data?.model === "string" ? data.model : undefined,
  };
}

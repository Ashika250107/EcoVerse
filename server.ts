import { GoogleGenAI } from "@google/genai";
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === "production";
function resolveAdaptionBaseUrl(raw?: string): string {
  const cleaned = (raw || "https://api.prod.adaptionlabs.ai")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "")
    .replace(/\/api\/v1\/responses$/i, "")
    .replace(/\/api\/v1\/chat\/completions$/i, "")
    .replace(/\/api\/v1$/i, "")
    .replace(/\/+$/, "");
  try {
    const parsed = new URL(cleaned);
    if (
      parsed.hostname === "adaptionlabs.ai" ||
      parsed.hostname === "www.adaptionlabs.ai"
    ) {
      return "https://api.prod.adaptionlabs.ai";
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return "https://api.prod.adaptionlabs.ai";
  }
}

const ADAPTION_BASE_URL = resolveAdaptionBaseUrl(process.env.ADAPTION_BASE_URL);
const ADAPTION_MODEL = (process.env.ADAPTION_MODEL || "qwen3.5-397b")
  .trim()
  .replace(/^["']|["']$/g, "");

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/flac",
  "audio/x-flac",
  "audio/ogg",
  "audio/mp4",
  "audio/webm",
]);

interface EvidencePayload {
  label?: string;
  kind?: string;
  confidence?: number;
  used?: string[];
  notes?: string[];
  share?: { audio?: number; image?: number };
  nearest_clip?: string;
  audio_top3?: [string, number][];
  noise_top1?: [string, number][];
  image_top3?: [string, number][];
}

interface GeminiAnalysisOutput {
  label: string;
  kind: "KNOWN" | "UNKNOWN" | "NOISE" | "AMBIGUOUS";
  confidence: number;
  species: string;
  notes: string[];
  nearest_clip: string;
  audio_top3: [string, number][];
  noise_top1: [string, number][];
  image_top3: [string, number][];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
      timeout: 30000,
    },
  });
}

function isValidEvidence(input: unknown): input is EvidencePayload {
  return Boolean(input && typeof input === "object" && !Array.isArray(input));
}

function clamp01(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, Number(n.toFixed(2))));
}

function normalizeMime(raw: unknown, kind: "audio" | "image"): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.split(";")[0].trim().toLowerCase();
  if (kind === "image") {
    if (!ALLOWED_IMAGE_MIMES.has(cleaned)) return null;
    return cleaned === "image/jpg" ? "image/jpeg" : cleaned;
  }
  if (!ALLOWED_AUDIO_MIMES.has(cleaned)) return null;
  if (cleaned === "audio/mp3") return "audio/mpeg";
  if (cleaned === "audio/x-wav" || cleaned === "audio/wave") return "audio/wav";
  if (cleaned === "audio/x-flac") return "audio/flac";
  return cleaned;
}

function buildFallbackExplanation(evidence: EvidencePayload): string {
  const kind = String(evidence.kind || "AMBIGUOUS").toUpperCase();
  const label = String(evidence.label || "Unknown observation");
  const pct = Math.round(clamp01(evidence.confidence) * 100);
  const used = Array.isArray(evidence.used) ? evidence.used : [];
  const mods =
    used.length === 2
      ? "both audio and camera-trap photo"
      : used.length === 1
      ? `the ${used[0]} input alone`
      : "no active modalities";
  const topAudio = Array.isArray(evidence.audio_top3) ? evidence.audio_top3[0] : undefined;
  const topImage = Array.isArray(evidence.image_top3) ? evidence.image_top3[0] : undefined;
  const noise = Array.isArray(evidence.noise_top1) ? evidence.noise_top1[0] : undefined;
  const nearest = String(evidence.nearest_clip || "none");

  const audioPart = topAudio
    ? `${topAudio[0]} (${Math.round(clamp01(topAudio[1]) * 100)}%)`
    : "no audio match";
  const imagePart = topImage
    ? `${topImage[0]} (${Math.round(clamp01(topImage[1]) * 100)}%)`
    : "no image match";
  const noisePart = noise
    ? `${noise[0]} (${Math.round(clamp01(noise[1]) * 100)}%)`
    : "low background noise";

  if (kind === "KNOWN") {
    return `Using ${mods}, the system classified this observation as ${label} with ${pct}% confidence. Audio led with ${audioPart} and photo evidence aligned with ${imagePart}, while background ${noisePart} stayed subdued. Nearest reference clip: ${nearest}.`;
  }
  if (kind === "UNKNOWN") {
    return `Using ${mods}, no catalogued species matched closely enough to assign a label. Even the closest candidate (${used.includes("image") ? imagePart : audioPart}) sat outside our confident species boundary, and noise matched ${noisePart}. Flagged for specialist review at ${pct}% open-set confidence (nearest clip: ${nearest}).`;
  }
  if (kind === "NOISE") {
    return `Based on ${mods}, this sample matches ambient background ${noisePart} rather than wildlife. Animal prototypes stayed low (top audio: ${audioPart}). Nearest reference clip: ${nearest}.`;
  }
  return `Using ${mods}, the system withheld a firm label (${pct}% confidence) because evidence signals conflict. Audio led with ${audioPart}, photo led with ${imagePart}, and ambient noise reached ${noisePart}. Review ${nearest} or add a clearer modality.`;
}

/** Extract assistant text across common Responses / Chat Completions JSON shapes. */
function extractAdaptionText(payload: Record<string, unknown>): string | null {
  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }
  if (Array.isArray(payload.output)) {
    for (const item of payload.output) {
      if (!item || typeof item !== "object") continue;
      const content = (item as { content?: unknown }).content;
      if (Array.isArray(content)) {
        for (const chunk of content) {
          if (
            chunk &&
            typeof chunk === "object" &&
            typeof (chunk as { text?: unknown }).text === "string"
          ) {
            const text = (chunk as { text: string }).text.trim();
            if (text) return text;
          }
        }
      }
    }
  }
  if (Array.isArray(payload.choices) && payload.choices.length > 0) {
    const first = payload.choices[0] as { message?: { content?: unknown } };
    if (typeof first?.message?.content === "string" && first.message.content.trim()) {
      return first.message.content.trim();
    }
  }
  return null;
}

/** Parse and validate model JSON into clean EcoVerse AnalysisResult fields. */
function buildValidatedResult(
  raw: Partial<GeminiAnalysisOutput>,
  used: ("audio" | "image")[]
) {
  const allowedKinds = new Set(["KNOWN", "UNKNOWN", "NOISE", "AMBIGUOUS"]);
  const kind = (
    typeof raw.kind === "string" && allowedKinds.has(raw.kind.toUpperCase())
      ? raw.kind.toUpperCase()
      : "AMBIGUOUS"
  ) as "KNOWN" | "UNKNOWN" | "NOISE" | "AMBIGUOUS";

  const sanitizePairs = (arr: unknown): [string, number][] => {
    if (!Array.isArray(arr)) return [];
    const out: [string, number][] = [];
    for (const item of arr) {
      if (Array.isArray(item) && item.length >= 2) {
        out.push([String(item[0] || "unknown").slice(0, 48), clamp01(item[1])]);
      } else if (item && typeof item === "object") {
        const rec = item as { name?: unknown; score?: unknown };
        out.push([String(rec.name || "unknown").slice(0, 48), clamp01(rec.score)]);
      }
      if (out.length >= 3) break;
    }
    return out;
  };

  const audioTop3 = used.includes("audio") ? sanitizePairs(raw.audio_top3) : [];
  const imageTop3 = used.includes("image") ? sanitizePairs(raw.image_top3) : [];
  const noiseRaw = sanitizePairs(raw.noise_top1);
  const noiseTop1: [string, number][] =
    noiseRaw.length > 0 ? [noiseRaw[0]] : [["ambient forest", 0.12]];

  const species =
    typeof raw.species === "string" && raw.species.trim()
      ? raw.species.trim().slice(0, 64)
      : "";
  const label =
    typeof raw.label === "string" && raw.label.trim()
      ? raw.label.trim().slice(0, 80)
      : species
      ? `${kind} (${species})`
      : kind;

  const share =
    used.length === 2
      ? { audio: 0.5, image: 0.5 }
      : used[0] === "audio"
      ? { audio: 1, image: 0 }
      : used[0] === "image"
      ? { audio: 0, image: 1 }
      : { audio: 0, image: 0 };

  const notes = Array.isArray(raw.notes)
    ? raw.notes
        .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
        .map((n) => n.trim().slice(0, 220))
        .slice(0, 4)
    : [];

  return {
    label,
    kind,
    confidence: clamp01(raw.confidence ?? 0.5),
    used,
    notes,
    share,
    nearest_clip:
      typeof raw.nearest_clip === "string" && raw.nearest_clip.trim()
        ? raw.nearest_clip.trim().slice(0, 80)
        : "live_field_observation",
    audio_top3: audioTop3,
    noise_top1: noiseTop1,
    image_top3: imageTop3,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Health route exposing capability readiness (never exposes API keys)
  app.get("/api/health", (_req, res) => {
    const adaptionConfigured = Boolean(process.env.ADAPTION_API_KEY?.trim());
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      ok: true,
      adaption: adaptionConfigured,
      multimodal: geminiConfigured,
      model: ADAPTION_MODEL,
      source: "server",
    });
  });

  // Real-time multimodal analysis using @google/genai on actual uploaded audio/image
  app.post("/api/analyze", async (req, res) => {
    const body = req.body ?? {};
    const killAudio = Boolean(body.killAudio);
    const killImage = Boolean(body.killImage);

    const hasAudioRaw =
      !killAudio && typeof body.audioBase64 === "string" && body.audioBase64.length > 0;
    const hasImageRaw =
      !killImage && typeof body.imageBase64 === "string" && body.imageBase64.length > 0;

    const used: ("audio" | "image")[] = [];
    const notes: string[] = [];
    if (killAudio) notes.push("Audio input was simulated as missing and excluded.");
    if (killImage) notes.push("Camera-trap photo was simulated as missing and excluded.");

    if (!hasAudioRaw && !hasImageRaw) {
      res.json({
        label: "AMBIGUOUS (no usable input)",
        kind: "AMBIGUOUS",
        confidence: 0.0,
        used: [],
        notes: [
          ...notes,
          "Upload at least one audio recording or camera-trap image to run live analysis.",
        ],
        share: { audio: 0, image: 0 },
        nearest_clip: "none",
        audio_top3: [],
        noise_top1: [],
        image_top3: [],
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Live multimodal analysis requires GEMINI_API_KEY on the server. Add it in Settings -> Secrets or switch to Demo data.",
      });
      return;
    }

    const contentParts: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "audio"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    if (hasImageRaw) {
      const mime = normalizeMime(body.imageMime, "image");
      if (!mime) {
        res.status(400).json({ error: "Unsupported image format. Use JPG, PNG, or WEBP." });
        return;
      }
      contentParts.push({
        type: "image",
        mime_type: mime,
        data: body.imageBase64,
      });
      used.push("image");
    }

    if (hasAudioRaw) {
      const mime = normalizeMime(body.audioMime, "audio");
      if (!mime) {
        res.status(400).json({
          error: "Unsupported audio format. Use WAV, MP3, FLAC, OGG, M4A, or WEBM.",
        });
        return;
      }
      contentParts.push({
        type: "audio",
        mime_type: mime,
        data: body.audioBase64,
      });
      used.push("audio");
    }

    const audioName = typeof body.audioName === "string" ? body.audioName.slice(0, 80) : "none";
    const imageName = typeof body.imageName === "string" ? body.imageName.slice(0, 80) : "none";

    contentParts.push({
      type: "text",
      text: [
        `Inspect the attached wildlife observation strictly based on what is actually visible in the image and/or audible in the audio.`,
        `Active modalities: ${used.join(", ")}.`,
        `Filenames (context only, do NOT blindly trust): image="${imageName}", audio="${audioName}".`,
        `Identify the REAL species accurately (e.g., tiger, cat, dog, lion, leopard, elephant, deer, peacock, crow, owl, frog, insect, snake, monkey, etc.). NEVER default to "dog".`,
        `Classification rules:`,
        `- KNOWN: clearly identifiable animal species (domestic or wild).`,
        `- UNKNOWN: real animal/creature present, OR unfamiliar bioacoustic call, that is too obscured, rare, hybrid, or unrecognizable to identify confidently.`,
        `- NOISE: only rain, wind, static, empty landscape, foliage, water, traffic, or non-wildlife background with no clear animal.`,
        `- AMBIGUOUS: conflicting signals between audio and photo, multiple overlapping species, or very heavy blur/noise.`,
        `Return ONLY valid JSON matching the schema. All scores must be realistic probabilities between 0 and 1.`,
      ].join("\n"),
    });

    const controller = new AbortController();
    const requestTimer = setTimeout(() => controller.abort(), 35000);

    try {
      const interaction = await ai.interactions.create(
        {
          model: "gemini-3.5-flash-lite",
          system_instruction:
            "You are EcoVerse's real-time multimodal wildlife classifier. Examine the actual image pixels and/or audio waveform carefully. Be scientifically honest: identify cats as cats, tigers as tigers, birds as the specific bird, rain/wind as NOISE, and conflicting or unclear inputs as AMBIGUOUS or UNKNOWN. Provide grounded top-3 candidates with realistic similarity scores (0..1) and concise observation notes.",
          input: contentParts,
          generation_config: { thinking_level: "minimal" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              kind: {
                type: "string",
                enum: ["KNOWN", "UNKNOWN", "NOISE", "AMBIGUOUS"],
              },
              species: {
                type: "string",
                description: "Specific identified common name, e.g. tiger, domestic cat, elephant, rain",
              },
              label: {
                type: "string",
                description: "Short display verdict such as 'KNOWN (Bengal tiger)' or 'NOISE (rain)'",
              },
              confidence: {
                type: "number",
                description: "Calibrated confidence between 0 and 1",
              },
              nearest_clip: {
                type: "string",
                description: "Short descriptive reference id like 'tiger_camera_ref.jpg' or 'felid_call_ref.wav'",
              },
              audio_top3: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string", description: "Species or sound name" },
                    score: { type: "number", description: "Similarity score 0 to 1" },
                  },
                  required: ["name", "score"],
                },
                description: "Top 3 candidate matches from audio (empty if no audio)",
              },
              image_top3: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string", description: "Species name" },
                    score: { type: "number", description: "Similarity score 0 to 1" },
                  },
                  required: ["name", "score"],
                },
                description: "Top 3 candidate matches from photo (empty if no image)",
              },
              noise_top1: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string", description: "Ambient noise type e.g. rain, wind, silence" },
                    score: { type: "number", description: "Similarity score 0 to 1" },
                  },
                  required: ["name", "score"],
                },
                description: "Single top ambient noise match",
              },
              notes: {
                type: "array",
                items: { type: "string" },
                description: "1 to 3 concise factual reasons explaining the visual/acoustic features observed",
              },
            },
            required: [
              "kind",
              "species",
              "label",
              "confidence",
              "noise_top1",
              "notes",
            ],
            },
          },
        },
        { signal: controller.signal }
      );
      clearTimeout(requestTimer);

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Model returned an empty analysis response." });
        return;
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
      const parsed = JSON.parse(cleanedJson) as Partial<GeminiAnalysisOutput>;
      const result = buildValidatedResult(parsed, used);
      result.notes = [...notes, ...result.notes].slice(0, 4);
      res.json(result);
    } catch (err) {
      clearTimeout(requestTimer);
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" || /timeout|timed out|deadline/i.test(err.message));
      if (isTimeout) {
        res.status(504).json({
          error:
            "Live analysis timed out while waiting for the model. Please try again.",
        });
        return;
      }
      const msg =
        err instanceof Error ? err.message : "Failed to analyse uploaded observation.";
      res.status(502).json({ error: `Live analysis failed: ${msg}` });
    }
  });

  // Server-side proxy to Adaption Labs Responses API for plain-English explanations
  app.post("/api/explain", async (req, res) => {
    const rawEvidence = req.body?.evidence;
    if (!isValidEvidence(rawEvidence)) {
      res.status(400).json({ error: "Missing or invalid evidence payload." });
      return;
    }

    const apiKey = process.env.ADAPTION_API_KEY?.trim();
    if (!apiKey) {
      res.json({
        text: buildFallbackExplanation(rawEvidence),
        adaption_used: false,
        notice:
          "ADAPTION_API_KEY is not configured in server secrets yet. Showing a grounded template explanation.",
      });
      return;
    }

    const safeEvidence = {
      label: rawEvidence.label,
      kind: rawEvidence.kind,
      confidence: rawEvidence.confidence,
      used: rawEvidence.used,
      notes: rawEvidence.notes,
      share: rawEvidence.share,
      nearest_clip: rawEvidence.nearest_clip,
      audio_top3: rawEvidence.audio_top3,
      noise_top1: rawEvidence.noise_top1,
      image_top3: rawEvidence.image_top3,
    };

    const instructions = [
      "You are the scientific explanation assistant for EcoVerse, an open-set wildlife biodiversity classifier.",
      "Write 2 to 3 crisp, plain-English sentences explaining why the system produced this verdict.",
      "Reference ONLY the numbers and labels present in the JSON evidence (confidence, top audio/photo matches, noise match, modality share, nearest clip, and conflicts).",
      "If kind is UNKNOWN, explicitly state that no known species matched so the system did not force a label and flagged it for expert review.",
      "Do not invent facts, locations, or markdown headings.",
    ].join(" ");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    const userPrompt = `Explain this biodiversity observation evidence:\n${JSON.stringify(
      safeEvidence
    )}`;
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };

    const readUpstreamError = async (resp: Response): Promise<string> => {
      const raw = await resp.text().catch(() => "");
      if (!raw) return "";
      try {
        const parsed = JSON.parse(raw) as {
          error?: { message?: string } | string;
          message?: string;
        };
        const msg =
          typeof parsed?.error === "string"
            ? parsed.error
            : parsed?.error?.message || parsed?.message || "";
        return msg.replace(apiKey, "[redacted]").trim().slice(0, 140);
      } catch {
        return raw
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .replace(apiKey, "[redacted]")
          .trim()
          .slice(0, 120);
      }
    };

    try {
      const baseHost = ADAPTION_BASE_URL || "https://api.prod.adaptionlabs.ai";
      const attempts: Array<{ url: string; body: Record<string, unknown> }> = [
        {
          url: `${baseHost}/api/v1/responses`,
          body: {
            model: ADAPTION_MODEL,
            instructions,
            input: userPrompt,
          },
        },
        {
          url: `${baseHost}/api/v1/chat/completions`,
          body: {
            model: ADAPTION_MODEL,
            messages: [
              { role: "system", content: instructions },
              { role: "user", content: userPrompt },
            ],
          },
        },
      ];

      let lastStatus = 0;
      let lastDetail = "";
      let lastHost = "";

      for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        try {
          lastHost = new URL(attempt.url).host;
        } catch {
          lastHost = "adaption";
        }

        const upstream = await fetch(attempt.url, {
          method: "POST",
          headers,
          body: JSON.stringify(attempt.body),
          signal: controller.signal,
        });

        if (upstream.ok) {
          clearTimeout(timeout);
          const data = (await upstream.json()) as Record<string, unknown>;
          const text = extractAdaptionText(data);
          if (!text) {
            res.json({
              text: buildFallbackExplanation(rawEvidence),
              adaption_used: false,
              notice:
                "Adaption API returned an unexpected format. Showing template explanation.",
            });
            return;
          }
          res.json({
            text,
            adaption_used: true,
            model: ADAPTION_MODEL,
          });
          return;
        }

        lastStatus = upstream.status;
        lastDetail = await readUpstreamError(upstream);

        // Retry with /chat/completions if /responses rejects the method or path
        if (i === 0 && (upstream.status === 404 || upstream.status === 405)) {
          continue;
        }
        break;
      }

      clearTimeout(timeout);
      const detailSuffix = lastDetail ? ` (${lastDetail})` : "";
      res.json({
        text: buildFallbackExplanation(rawEvidence),
        adaption_used: false,
        notice: `Adaption API (${lastHost}) returned HTTP ${lastStatus}${detailSuffix}. Falling back to template explanation.`,
      });
    } catch (err) {
      clearTimeout(timeout);
      const reason =
        err instanceof Error && err.name === "AbortError"
          ? "request timed out"
          : "could not reach Adaption API";
      res.json({
        text: buildFallbackExplanation(rawEvidence),
        adaption_used: false,
        notice: `Adaption AI ${reason}. Showing template explanation.`,
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`EcoVerse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

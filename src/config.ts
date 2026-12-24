/**
 * Default backend endpoint for EcoVerse.
 * Leave empty to start cleanly in Demo mode; override at runtime via the Settings drawer.
 * Stored strictly in memory (no localStorage) and no API keys belong in the frontend.
 */
export const API_BASE = "";

export const LOGO_URL = "/assets/aistudio/ecoverse-logo_a5eb2c76.gif";

export const ROBUSTNESS_ROWS = [
  { input: "Sound + photo", clean: 0.97, someNoise: 0.97, heavyNoise: 0.97 },
  { input: "Sound only", clean: 0.97, someNoise: 0.97, heavyNoise: 0.75 },
] as const;

export const PIPELINE_STEPS = [
  {
    id: "encode",
    title: "Encode",
    subtitle: "CLAP / CLIP",
    summary:
      "Separate audio and visual encoders project raw wildlife calls and camera-trap frames into a shared semantic embedding space.",
    detail:
      "Using contrastive pretrained backbones (CLAP for spectrograms, CLIP for imagery), embeddings capture species-level acoustics and morphology without retraining when a sensor drops out.",
  },
  {
    id: "prototypes",
    title: "Compare to species prototypes",
    subtitle: "Metric space",
    summary:
      "Each incoming embedding is measured against learned prototypes for known animals and background environmental sound classes.",
    detail:
      "Cosine similarity ranks top-3 audio and photo candidates alongside a dedicated ambient noise prototype (rain, wind, foliage, insects) while logging the nearest archived clip.",
  },
  {
    id: "openset",
    title: "Open-set decision",
    subtitle: "Rejection gate",
    summary:
      "Instead of forcing a known label, calibrated distance thresholds flag unfamiliar signatures as UNKNOWN, ambient clips as NOISE, or conflicts as AMBIGUOUS.",
    detail:
      "Self-supervised clustering keeps unlabelled outliers separated from known species manifolds so genuinely novel calls surface for field biologists to review.",
  },
  {
    id: "fuse",
    title: "Fuse sound + photo",
    subtitle: "Missing-modality safe",
    summary:
      "Adaptive weighting combines available modalities proportionally and degrades gracefully whenever sound or photo is missing.",
    detail:
      "When both sensors are present, cross-modal agreement sharpens confidence and survives heavy acoustic noise. When one drops out, the surviving modality carries 100% weight.",
  },
  {
    id: "explain",
    title: "Explain",
    subtitle: "Adaption AI",
    summary:
      "Structured evidence is handed to Adaption AI to produce a concise, jargon-free explanation grounded strictly in the model's scores.",
    detail:
      "Every claim cites the top matches, noise baseline, modality share, and conflicts—falling back seamlessly to a deterministic template when Adaption is offline.",
  },
] as const;

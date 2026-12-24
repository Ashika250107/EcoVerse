import { useCallback, useEffect, useRef, useState } from "react";
import { AdaptionSection } from "./components/AdaptionSection";
import { AnalyserSection } from "./components/AnalyserSection";
import { CustomCursor } from "./components/CustomCursor";
import { Footer } from "./components/Footer";
import { GhostPopulationErrorBoundary } from "./components/GhostPopulationErrorBoundary";
import { GhostPopulationPage } from "./components/GhostPopulationPage";
import { HowItWorksSection } from "./components/HowItWorksSection";
import { Navbar } from "./components/Navbar";
import { ResultSection } from "./components/ResultSection";
import { ResultSkeleton } from "./components/ResultSkeleton";
import { RobustnessSection } from "./components/RobustnessSection";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { SphereHero } from "./components/SphereHero";
import { API_BASE } from "./config";
import {
  analyzeObservation,
  checkHealth,
  explainObservation,
  extractEvidence,
} from "./lib/api";
import { generateRealSpectrogramDataUrl } from "./lib/audioSpectrogram";
import {
  buildDemoAnalysis,
  buildDemoAudioFile,
  buildDemoExplanation,
  buildDemoImageDataUrl,
  buildMapForResult,
} from "./lib/demoData";
import type {
  AnalysisResult,
  DemoScenarioId,
  ExplainResponse,
  HealthResponse,
} from "./types";

export default function App() {
  // All API settings stay strictly in React memory (no localStorage).
  const [apiBase, setApiBase] = useState<string>(API_BASE);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [gridView, setGridView] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<"home" | "ghost">("home");

  // Health state from GET /api/health (server-side Adaption AI) or external API_BASE/health
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<
    "idle" | "checking" | "ok" | "error"
  >("idle");
  const [healthError, setHealthError] = useState<string | null>(null);

  // Uploaded / selected inputs
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [killAudio, setKillAudio] = useState<boolean>(false);
  const [killImage, setKillImage] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<DemoScenarioId | null>(null);

  // Analysis & explanation state
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultIsDemo, setResultIsDemo] = useState<boolean>(true);
  const [explanation, setExplanation] = useState<ExplainResponse | null>(null);
  const [explainLoading, setExplainLoading] = useState<boolean>(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  // Clean up object URLs on unmount or replacement
  useEffect(() => {
    return () => {
      if (audioUrl && audioUrl.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (imageUrl && imageUrl.startsWith("blob:")) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const handleCheckHealth = useCallback(
    async (overrideBase?: string) => {
      const target = (overrideBase ?? apiBase).trim().replace(/\/+$/, "");
      setHealthStatus("checking");
      setHealthError(null);
      try {
        const res = await checkHealth(target);
        setHealth(res);
        setHealthStatus("ok");
        if (target && res.ok) {
          setDemoMode(false);
        }
      } catch (err) {
        setHealth(null);
        setHealthStatus("error");
        setHealthError(
          err instanceof Error ? err.message : "Could not reach health endpoint."
        );
      }
    },
    [apiBase]
  );

  // Check health on mount (hits /api/health to detect server ADAPTION_API_KEY, or API_BASE/health)
  useEffect(() => {
    void handleCheckHealth(API_BASE);
  }, [handleCheckHealth]);

  const handleSelectAudio = (file: File | null) => {
    setActivePreset(null);
    if (file) setDemoMode(false);
    setAudioFile(file);
    setError(null);
    setAudioUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleSelectImage = (file: File | null) => {
    setActivePreset(null);
    if (file) setDemoMode(false);
    setImageFile(file);
    setError(null);
    setImageUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const fetchExplanation = useCallback(
    async (
      analysis: AnalysisResult,
      targetBase: string,
      signal: AbortSignal
    ) => {
      setExplainLoading(true);
      setExplainError(null);
      try {
        const exp = await explainObservation(
          targetBase,
          extractEvidence(analysis),
          signal
        );
        if (!signal.aborted) {
          setExplanation(exp);
        }
      } catch {
        if (!signal.aborted) {
          const fallback = buildDemoExplanation(extractEvidence(analysis));
          setExplanation({
            text: fallback.text,
            adaption_used: false,
            notice:
              "Could not reach the explanation service. Showing a grounded template explanation.",
          });
        }
      } finally {
        if (!signal.aborted) {
          setExplainLoading(false);
        }
      }
    },
    []
  );

  const runAnalysis = useCallback(
    async (opts?: {
      scenarioOverride?: DemoScenarioId;
      forceDemo?: boolean;
      audioOverride?: File | null;
      imageOverride?: File | null;
      hasImageUrl?: boolean;
      killAudioOverride?: boolean;
      killImageOverride?: boolean;
      scrollToResult?: boolean;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const useDemo = opts?.forceDemo ?? demoMode;
      const effAudio =
        opts && "audioOverride" in opts ? opts.audioOverride ?? null : audioFile;
      const effImage =
        opts && "imageOverride" in opts ? opts.imageOverride ?? null : imageFile;
      const effKillAudio = opts?.killAudioOverride ?? killAudio;
      const effKillImage = opts?.killImageOverride ?? killImage;
      const effHasImage =
        opts?.hasImageUrl !== undefined
          ? opts.hasImageUrl
          : Boolean(effImage || imageUrl);

      setError(null);
      setExplainError(null);
      setLoading(true);
      setResult(null);
      setExplanation(null);

      try {
        if (useDemo) {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          if (controller.signal.aborted) return;

          const demoRes = buildDemoAnalysis({
            audioName: effAudio?.name || "",
            imageName: effImage?.name || "",
            hasAudio: Boolean(effAudio),
            hasImage: effHasImage,
            killAudio: effKillAudio,
            killImage: effKillImage,
            scenarioOverride: opts?.scenarioOverride,
          });

          setResult(demoRes);
          setResultIsDemo(true);
          setLoading(false);

          if (opts?.scrollToResult !== false) {
            window.setTimeout(() => {
              resultAnchorRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }, 60);
          }

          // Always request real server-side Adaption AI explanation via POST /api/explain
          await fetchExplanation(demoRes, apiBase, controller.signal);
          return;
        }

        const liveRes = await analyzeObservation(
          apiBase,
          {
            audio: effAudio,
            image: effImage,
            killAudio: effKillAudio,
            killImage: effKillImage,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        // Compute genuine spectrogram from uploaded audio file if backend didn't return one
        let spectrogram = liveRes.spectrogram;
        if (!spectrogram && effAudio && !effKillAudio) {
          spectrogram = await generateRealSpectrogramDataUrl(effAudio);
        }

        // Populate embedding scatter map anchored to the real predicted verdict cluster
        const map = liveRes.map ?? buildMapForResult(liveRes.kind, liveRes.label);

        const enrichedResult: AnalysisResult = {
          ...liveRes,
          spectrogram,
          map,
        };

        setResult(enrichedResult);
        setResultIsDemo(false);
        setLoading(false);

        if (opts?.scrollToResult !== false) {
          window.setTimeout(() => {
            resultAnchorRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "start",
            });
          }, 60);
        }

        await fetchExplanation(enrichedResult, apiBase, controller.signal);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoading(false);
        setExplainLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while calling the live API."
        );
      }
    },
    [
      apiBase,
      audioFile,
      demoMode,
      fetchExplanation,
      imageFile,
      imageUrl,
      killAudio,
      killImage,
    ]
  );

  const handleLoadPreset = (preset: DemoScenarioId) => {
    const sampleAudio = buildDemoAudioFile(preset);
    const sampleImageUrl = buildDemoImageDataUrl(preset);

    setActivePreset(preset);
    setDemoMode(true);
    setKillAudio(false);
    setKillImage(false);
    setError(null);
    setAudioFile(sampleAudio);
    setAudioUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(sampleAudio);
    });
    setImageFile(null);
    setImageUrl((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return sampleImageUrl;
    });

    void runAnalysis({
      scenarioOverride: preset,
      forceDemo: true,
      audioOverride: sampleAudio,
      imageOverride: null,
      hasImageUrl: true,
      killAudioOverride: false,
      killImageOverride: false,
      scrollToResult: true,
    });
  };

  const handleSwitchToDemo = () => {
    setDemoMode(true);
    setError(null);
    void runAnalysis({ forceDemo: true, scrollToResult: true });
  };

  return (
    <div className="min-h-screen bg-[#0f241f] text-[#f2e9cf]">
      <CustomCursor />

      <Navbar
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenGrid={() => {
          setActivePage("home");
          setGridView(true);
        }}
        onOpenGhost={() => {
          setActivePage("ghost");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onNavigateHome={() => setActivePage("home")}
        activePage={activePage}
      />

      {activePage === "ghost" ? (
        <main>
          <GhostPopulationErrorBoundary onBack={() => setActivePage("home")}>
            <GhostPopulationPage onBack={() => setActivePage("home")} />
          </GhostPopulationErrorBoundary>
        </main>
      ) : (
      <main>
        {/* Interactive 3D Fibonacci Spherical Wildlife Archive UI */}
        <SphereHero
          onAnalyseSpecimen={handleLoadPreset}
          gridView={gridView}
          onToggleGridView={() => setGridView((prev) => !prev)}
          adaptionReady={Boolean(health?.adaption)}
          demoMode={demoMode}
        />

        {/* Dark Forest Topographic Workbench */}
        <div className="topo-bg">
          <AnalyserSection
            audioFile={audioFile}
            audioUrl={audioUrl}
            imageFile={imageFile}
            imageUrl={imageUrl}
            killAudio={killAudio}
            killImage={killImage}
            demoMode={demoMode}
            apiBase={apiBase}
            loading={loading}
            error={error}
            activePreset={activePreset}
            onSelectAudio={handleSelectAudio}
            onSelectImage={handleSelectImage}
            onToggleKillAudio={setKillAudio}
            onToggleKillImage={setKillImage}
            onToggleDemoMode={(next) => {
              setDemoMode(next);
              setError(null);
            }}
            onLoadPreset={handleLoadPreset}
            onAnalyze={() => void runAnalysis({ scrollToResult: true })}
            onSwitchToDemo={handleSwitchToDemo}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          <div ref={resultAnchorRef} className="scroll-mt-20">
            {loading && <ResultSkeleton />}
            {!loading && result && (
              <ResultSection
                result={result}
                resultIsDemo={resultIsDemo}
                explanation={explanation}
                explainLoading={explainLoading}
                explainError={explainError}
              />
            )}
          </div>

          <HowItWorksSection />

          <RobustnessSection />

          <AdaptionSection
            apiBase={apiBase}
            demoMode={demoMode}
            health={health}
            healthStatus={healthStatus}
            healthError={healthError}
            onCheckHealth={() => void handleCheckHealth()}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
      </main>
      )}

      <Footer />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiBase={apiBase}
        onChangeApiBase={setApiBase}
        demoMode={demoMode}
        onChangeDemoMode={setDemoMode}
        health={health}
        healthStatus={healthStatus}
        healthError={healthError}
        onCheckHealth={handleCheckHealth}
      />
    </div>
  );
}

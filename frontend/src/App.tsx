import { useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MusicProvider, useMusic } from "@/lib/music";
import { SoundProvider } from "@/lib/sound";
import { analyzeChats, fetchDemoBundle, inspectChats } from "@/lib/api";
import { DropzoneHero } from "@/components/upload/DropzoneHero";
import { ConfiguratorView } from "@/components/upload/ConfiguratorView";
import { StoryDeck } from "@/components/story/StoryDeck";
import { BentoDashboard } from "@/components/bento/BentoDashboard";
import type { AnalyzeRequest, InspectResponse, WrappedReport } from "@/types/wrapped";

type Screen = "upload" | "configure" | "story" | "bento";

function AppShell() {
  const [screen, setScreen] = useState<Screen>("upload");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [inspectData, setInspectData] = useState<InspectResponse | null>(null);
  const [analyzeContext, setAnalyzeContext] = useState<AnalyzeRequest | null>(null);
  const [report, setReport] = useState<WrappedReport | null>(null);

  const { syncReport, setActiveChapter, pauseMusic } = useMusic();

  const handleFilesSelected = async (files: File[]) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await inspectChats(files);
      setInspectData(res);
      setScreen("configure");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect uploaded files");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLaunchDemo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const demo = await fetchDemoBundle();
      setInspectData(demo.inspect);
      setAnalyzeContext({
        upload_id: demo.inspect.upload_id,
        thread_ids: [demo.inspect.threads[0]?.id ?? "demo-thread"],
        partner_a_aliases: ["Maya"],
        partner_b_aliases: ["Liam"],
        partner_a_label: "Maya",
        partner_b_label: "Liam",
        year_filter: demo.inspect.available_years[0] ?? 2026,
        tracked_words: ["sorry", "love you", "miss you", "dumplings", "omw"],
      });
      setReport(demo.report);
      syncReport(demo.report);
      setScreen("story");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to start the local analysis engine.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async (req: AnalyzeRequest) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await analyzeChats(req);
      setAnalyzeContext(req);
      setReport(res);
      syncReport(res);
      setScreen("story");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze conversations");
    } finally {
      setIsLoading(false);
    }
  };

  const resetAll = () => {
    setScreen("upload");
    setError(null);
    setReport(null);
    syncReport(null);
    pauseMusic();
  };

  return (
    <>
      {screen === "upload" && (
        <DropzoneHero
          isLoading={isLoading}
          error={error}
          onFilesSelected={handleFilesSelected}
          onLaunchDemo={handleLaunchDemo}
          onClearError={() => setError(null)}
        />
      )}

      {screen === "configure" && inspectData && (
        <ConfiguratorView
          inspect={inspectData}
          isAnalyzing={isLoading}
          error={error}
          onBack={resetAll}
          onAnalyze={handleAnalyze}
        />
      )}

      {screen === "story" && report && (
        <StoryDeck
          report={report}
          onOpenBento={() => {
            pauseMusic();
            setActiveChapter("bento");
            setScreen("bento");
          }}
          onReset={resetAll}
        />
      )}

      {screen === "bento" && report && analyzeContext && (
        <BentoDashboard
          report={report}
          analyzeContext={analyzeContext}
          onReplayStory={() => setScreen("story")}
          onNewUpload={resetAll}
        />
      )}
      {typeof window !== "undefined" &&
        window.location.hostname.endsWith("vercel.app") && <Analytics />}
    </>
  );
}

export function App() {
  return (
    <TooltipProvider>
      <SoundProvider>
        <MusicProvider>
          <AppShell />
        </MusicProvider>
      </SoundProvider>
    </TooltipProvider>
  );
}

export default App;

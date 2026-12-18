"use client";

import type { ChangeEvent, DragEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, FileVideo, Upload, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { fetchHealth, postAnalyzeRally } from "@/lib/api";
import type { HealthResponse, RallyAnalysisResponse } from "@/types/padel";

const ACCEPTED_EXTENSIONS = [".mp4", ".mov", ".avi"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSupportedVideo(file: File): boolean {
  const lower = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function RallyAnalyzerView() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthStatus, setHealthStatus] = useState<"loading" | "connected" | "offline">("loading");
  const [healthTick, setHealthTick] = useState(0);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult] = useState<RallyAnalysisResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setHealthStatus("loading");
    fetchHealth(controller.signal)
      .then((data) => {
        setHealth(data);
        setHealthStatus(data.status === "ok" ? "connected" : "offline");
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setHealth(null);
        setHealthStatus("offline");
      });
    return () => controller.abort();
  }, [healthTick]);

  const acceptFile = (file: File | null) => {
    setAnalysisError(null);
    if (!file) {
      setSelectedFile(null);
      setValidationError(null);
      return;
    }
    if (!isSupportedVideo(file)) {
      setSelectedFile(null);
      setValidationError("Unsupported format. Select an .mp4, .mov, or .avi clip.");
      return;
    }
    setValidationError(null);
    setSelectedFile(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    acceptFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    acceptFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setValidationError(null);
    setAnalysisError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const runAnalysis = async () => {
    if (!selectedFile) {
      setValidationError("Select a rally video (.mp4, .mov, or .avi) before running analysis.");
      return;
    }
    setAnalyzing(true);
    setAnalysisError(null);
    setValidationError(null);
    try {
      const data = await postAnalyzeRally(selectedFile);
      setResult(data);
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : "Could not process rally video.",
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runAnalysis();
  };

  const dominantZone: "net" | "baseline" | "even" = !result
    ? "even"
    : result.net_zone_pct > result.baseline_zone_pct
      ? "net"
      : result.baseline_zone_pct > result.net_zone_pct
        ? "baseline"
        : "even";

  return (
    <AppShell
      activeModule="rally-analyzer"
      health={health}
      healthStatus={healthStatus}
      onRetryHealth={() => setHealthTick((t) => t + 1)}
    >
      {/* Header */}
      <header className="border-b border-[#27272A] bg-[#09090B] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Module 04 / YOLOv8n + Perspective Homography
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#FAFAFA] sm:text-2xl">
              Video Rally Analyzer
            </h1>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#A1A1AA]">
            Court Mapping: 20m x 10m FIP Standard
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px]">
        {/* Upload & Processing Controls */}
        <section
          aria-labelledby="upload-heading"
          className="border-b border-[#27272A] bg-[#121215] p-4 sm:p-5"
        >
          <h2
            id="upload-heading"
            className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]"
          >
            Rally Footage Input
          </h2>

          <form onSubmit={handleSubmit} className="mt-3 space-y-4">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-md border border-dashed p-5 transition-colors duration-150 ${
                dragActive
                  ? "border-[#0284C7] bg-[#09090B]"
                  : "border-[#71717A] bg-[#09090B]"
              }`}
            >
              <input
                ref={fileInputRef}
                id="rally-video-input"
                type="file"
                accept=".mp4,.mov,.avi,video/mp4,video/quicktime,video/x-msvideo"
                onChange={handleFileChange}
                className="sr-only"
              />

              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#27272A] bg-[#121215]">
                    {selectedFile ? (
                      <FileVideo className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
                    ) : (
                      <Upload className="h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#FAFAFA]">
                      {selectedFile
                        ? selectedFile.name
                        : "Drag and drop a short padel rally clip here"}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#A1A1AA]">
                      {selectedFile
                        ? `${formatFileSize(selectedFile.size)} | Ready for YOLOv8n + homography pass`
                        : "Accepted formats: .mp4, .mov, .avi (max 100 MB)"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="rally-video-input"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#71717A] bg-[#121215] px-3.5 text-xs font-medium text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B]"
                  >
                    {selectedFile ? "Change Video" : "Select Video"}
                  </label>

                  {selectedFile && (
                    <button
                      type="button"
                      onClick={handleClearFile}
                      disabled={analyzing}
                      aria-label="Clear selected video"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[#71717A] bg-[#121215] px-2.5 text-xs text-[#FAFAFA] hover:border-[#FAFAFA] hover:bg-[#18181B]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={analyzing || !selectedFile}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#0284C7] px-4 text-xs font-semibold text-[#09090B] transition-colors duration-150 hover:bg-[#38BDF8] disabled:bg-[#27272A] disabled:text-[#A1A1AA]"
                  >
                    {analyzing ? "Processing Rally..." : "Analyze Rally Video"}
                  </button>
                </div>
              </div>
            </div>

            {validationError && (
              <p role="alert" className="text-xs font-medium text-[#FAFAFA]">
                Validation error: {validationError}
              </p>
            )}
          </form>
        </section>

        {/* Processing / Error / Empty / Results Area */}
        {analyzing ? (
          <section
            aria-live="polite"
            className="border-b border-[#27272A] bg-[#121215] p-5"
          >
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
              Computer Vision Pipeline Running
            </p>
            <p className="mt-1.5 text-sm text-[#FAFAFA]">
              Running YOLOv8n player detection, perspective homography onto 20m x 10m court coordinates, and rendering 2D heatmap...
            </p>
            <p className="mt-1 font-mono text-xs text-[#A1A1AA]">
              Target file: {selectedFile?.name}
            </p>
          </section>
        ) : analysisError ? (
          <section
            role="alert"
            className="border-b border-[#27272A] bg-[#121215] p-5"
          >
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Analysis Error
            </p>
            <p className="mt-1.5 text-sm text-[#FAFAFA]">
              {analysisError}
            </p>
            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={!selectedFile}
              className="mt-3 min-h-[44px] rounded-md border border-[#71717A] bg-[#09090B] px-3.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B]"
            >
              Retry Analysis
            </button>
          </section>
        ) : !result ? (
          <section className="bg-[#121215] p-5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
              Awaiting Rally Footage
            </p>
            <p className="mt-1.5 text-sm text-[#FAFAFA]">
              Upload a short match clip (.mp4, .mov, or .avi) to generate a 2D court movement heatmap and Net vs Baseline positioning telemetry.
            </p>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Best results come from elevated broadcast-angle padel clips showing the full court perimeter.
            </p>
          </section>
        ) : (
          <section
            aria-labelledby="heatmap-results-heading"
            className="grid grid-cols-1 divide-y divide-[#27272A] bg-[#121215] xl:grid-cols-12 xl:divide-x xl:divide-y-0"
          >
            {/* Left (7 cols): 2D Court Heatmap PNG */}
            <div className="min-w-0 p-4 sm:p-5 xl:col-span-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    2D Court Projection ({result.court_dimensions_m})
                  </p>
                  <h2
                    id="heatmap-results-heading"
                    className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]"
                  >
                    Player Positioning Heatmap: {result.video_filename}
                  </h2>
                </div>
                <a
                  href={result.heatmap_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#71717A] bg-[#09090B] px-3 text-xs font-medium text-[#FAFAFA] hover:border-[#0284C7] hover:bg-[#18181B]"
                >
                  <span>Open PNG</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="mt-4 flex justify-center rounded-md border border-[#27272A] bg-[#09090B] p-4">
                <img
                  src={result.heatmap_url}
                  alt={`2D padel court player movement heatmap for ${result.video_filename} showing ${result.net_zone_pct.toFixed(1)}% net zone and ${result.baseline_zone_pct.toFixed(1)}% baseline zone occupancy`}
                  width={810}
                  height={1260}
                  className="h-auto w-full max-w-[420px] rounded-md border border-[#27272A]"
                />
              </div>

              <dl className="mt-4 grid grid-cols-2 divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B] font-mono text-xs tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3">
                  <dt className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    Frames Sampled
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                    {result.frames_processed} / {result.total_frames}
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    Resolution
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                    {result.video_width}x{result.video_height}
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    Clip Duration
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#FAFAFA]">
                    {result.duration_seconds.toFixed(1)}s @ {result.video_fps.toFixed(0)}fps
                  </dd>
                </div>
                <div className="p-3">
                  <dt className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                    Detector
                  </dt>
                  <dd className="mt-1 truncate text-sm font-semibold text-[#38BDF8]">
                    {result.detection_backend}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right (5 cols): Zone Occupancy Summary */}
            <div className="min-w-0 p-4 sm:p-5 xl:col-span-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Court Zone Occupancy
              </p>
              <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#FAFAFA]">
                Net Zone vs Baseline Zone
              </h2>

              {/* Primary Binary Split Cards */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#38BDF8]">
                    Net Zone (Attack)
                  </p>
                  <p
                    className={`mt-1.5 font-mono text-3xl font-semibold tabular-nums ${
                      dominantZone === "net" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                    }`}
                  >
                    {result.net_zone_pct.toFixed(1)}%
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#A1A1AA]">
                    Within 5.0m of net
                  </p>
                </div>

                <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                    Baseline Zone (Defense)
                  </p>
                  <p
                    className={`mt-1.5 font-mono text-3xl font-semibold tabular-nums ${
                      dominantZone === "baseline" ? "text-[#A3E635]" : "text-[#FAFAFA]"
                    }`}
                  >
                    {result.baseline_zone_pct.toFixed(1)}%
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#A1A1AA]">
                    Beyond 5.0m to glass
                  </p>
                </div>
              </div>

              {/* Proportion Bar */}
              <div
                role="img"
                aria-label={`Court occupancy bar: ${result.net_zone_pct.toFixed(1)}% net zone versus ${result.baseline_zone_pct.toFixed(1)}% baseline zone`}
                className="mt-3 flex h-2.5 w-full overflow-hidden rounded-xs bg-[#27272A]"
              >
                <div
                  className="bg-[#0284C7]"
                  style={{ width: `${result.net_zone_pct}%` }}
                />
                <div
                  className="bg-[#71717A]"
                  style={{ width: `${result.baseline_zone_pct}%` }}
                />
              </div>

              {/* Granular Zone & Detection Table */}
              <div className="mt-5 overflow-hidden rounded-md border border-[#27272A] bg-[#09090B]">
                <div className="border-b border-[#27272A] px-3.5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Tactical Zone Breakdown
                </div>
                <div className="divide-y divide-[#27272A] text-[13px]">
                  {[
                    { label: "Attack Net Zone (0 - 4.0m)", value: `${result.attack_net_pct.toFixed(1)}%` },
                    { label: "Transition Mid-Court (4.0 - 6.95m)", value: `${result.transition_zone_pct.toFixed(1)}%` },
                    { label: "Deep Baseline Behind Service Line", value: `${result.deep_baseline_pct.toFixed(1)}%` },
                    { label: "Left Wing Occupancy (Reves)", value: `${result.left_side_pct.toFixed(1)}%` },
                    { label: "Right Wing Occupancy (Drive)", value: `${result.right_side_pct.toFixed(1)}%` },
                    { label: "Mapped Player Detections", value: String(result.player_detections) },
                    { label: "Mapped Ball Detections", value: String(result.ball_detections) },
                    { label: "Avg Players Detected / Frame", value: result.avg_players_per_frame.toFixed(2) },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <span className="text-[#A1A1AA]">{row.label}</span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

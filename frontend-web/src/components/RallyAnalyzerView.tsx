"use client";

import type { ChangeEvent, DragEvent, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, ExternalLink, FileVideo, Upload, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useLanguage } from "@/components/LanguageProvider";
import { MotionCard } from "@/components/MotionCard";
import { PadelCourtBlueprint } from "@/components/PadelCourtBlueprint";
import { WordReveal } from "@/components/WordReveal";
import { postAnalyzeRally } from "@/lib/api";
import { translateApiError, translateDetectorBackend } from "@/lib/i18n";
import type { RallyAnalysisResponse } from "@/types/padel";

const ACCEPTED_EXTENSIONS = [".mp4", ".mov", ".avi"];
const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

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
  const { lang, t } = useLanguage();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [lastClearedFile, setLastClearedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisDoneName, setAnalysisDoneName] = useState<string | null>(null);
  const [result, setResult] = useState<RallyAnalysisResponse | null>(null);
  const [heatmapLoadError, setHeatmapLoadError] = useState(false);
  const [heatmapRetryKey, setHeatmapRetryKey] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const validationAlertRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (validationError) {
      validationAlertRef.current?.focus();
    }
  }, [validationError]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      analysisAbortRef.current?.abort();
    };
  }, []);

  const acceptFile = (file: File | null) => {
    setAnalysisError(null);
    if (!file) {
      return;
    }
    if (!isSupportedVideo(file)) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setValidationError(t.rally.errUnsupported);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setValidationError(t.rally.errSizeLimit(formatFileSize(file.size)));
      return;
    }
    setValidationError(null);
    setLastClearedFile(null);
    setAnalysisDoneName(null);
    setSelectedFile(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    acceptFile(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (analyzing) {
      setDragActive(false);
      return;
    }
    setDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragActive(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (analyzing) {
      return;
    }
    const file = event.dataTransfer.files?.[0] ?? null;
    acceptFile(file);
  };

  const handleClearFile = () => {
    if (selectedFile) {
      setLastClearedFile(selectedFile);
    }
    setSelectedFile(null);
    setValidationError(null);
    setAnalysisError(null);
    setAnalysisDoneName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleUndoClear = () => {
    if (!lastClearedFile) return;
    setSelectedFile(lastClearedFile);
    setLastClearedFile(null);
    setValidationError(null);
  };

  const runAnalysis = async () => {
    if (!selectedFile) {
      setValidationError(t.rally.errSelectFirst);
      return;
    }
    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setAnalyzing(true);
    setAnalysisError(null);
    setValidationError(null);
    setAnalysisDoneName(null);
    setLastClearedFile(null);
    setHeatmapLoadError(false);
    setHeatmapRetryKey(0);
    try {
      const data = await postAnalyzeRally(selectedFile, controller.signal);
      if (controller.signal.aborted) return;
      setResult(data);
      setHeatmapLoadError(false);
      setHeatmapRetryKey(0);
      setAnalysisDoneName(data.video_filename);
    } catch (err: unknown) {
      if ((err as Error).name === "AbortError" || controller.signal.aborted) {
        return;
      }
      setAnalysisError(
        err instanceof Error ? err.message : t.rally.errGeneric,
      );
    } finally {
      if (!controller.signal.aborted) {
        setAnalyzing(false);
      }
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
    <AppShell activeModule="rally-analyzer">
      {/* Command Header */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
          <WordReveal
            as="h1"
            text={t.rally.title}
            className="text-balance font-display text-2xl font-bold uppercase leading-tight tracking-wide text-ink sm:text-3xl"
          />
          <p className="mt-1 max-w-prose text-xs text-ink-muted sm:text-sm">
            {t.rally.awaitingBody}
          </p>
        </div>
      </header>

      {/* Studio Dual-Pane Layout (5 : 7) */}
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div
          className={`grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 ${
            result ? "lg:items-start" : "lg:items-stretch"
          }`}
        >
          {/* Left Pane (5 cols): Input & Controls */}
          <MotionCard
            as="section"
            ariaLabelledBy="upload-heading"
            immediate
            className={`rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:col-span-5 lg:p-6 ${
              result ? "lg:sticky lg:top-6" : "flex flex-col justify-between"
            }`}
          >
            <WordReveal
              as="h2"
              id="upload-heading"
              text={t.rally.uploadSrHeading}
              className="text-sm font-medium tracking-tight text-ink sm:text-base"
            />

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`rounded-lg border border-dashed p-5 text-center transition-colors duration-150 ${
                  dragActive
                    ? "border-court bg-canvas"
                    : "border-control bg-canvas/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="rally-video-input"
                  type="file"
                  tabIndex={-1}
                  aria-hidden="true"
                  accept=".mp4,.mov,.avi,video/mp4,video/quicktime,video/x-msvideo"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-surface">
                  {selectedFile ? (
                    <FileVideo className="h-5 w-5 text-court-bright" aria-hidden="true" />
                  ) : (
                    <Upload className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                  )}
                </div>

                <p className="mt-3 break-all text-sm font-medium text-ink">
                  {selectedFile ? selectedFile.name : t.rally.dropPrompt}
                </p>
                <p className="mx-auto mt-1.5 max-w-[34ch] text-balance font-mono text-xs leading-relaxed tracking-tight tabular-nums text-ink-muted">
                  {selectedFile
                    ? t.rally.readyPrompt(formatFileSize(selectedFile.size))
                    : t.rally.acceptedFormats}
                </p>

                {selectedFile && previewUrl && (
                  <video
                    src={previewUrl}
                    muted
                    playsInline
                    controls
                    preload="metadata"
                    aria-label={t.rally.previewAria(selectedFile.name)}
                    className="mx-auto mt-3 aspect-video max-h-48 w-full rounded-md border border-hairline bg-canvas object-contain"
                  />
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={analyzing}
                    aria-describedby={validationError ? "rally-validation-error" : undefined}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-control bg-surface px-3.5 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {selectedFile ? t.rally.changeVideo : t.rally.selectVideo}
                  </button>

                  {selectedFile && (
                    <button
                      type="button"
                      onClick={handleClearFile}
                      disabled={analyzing}
                      aria-label={t.rally.clearVideoAria}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-control bg-surface text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={analyzing || !selectedFile}
                aria-busy={analyzing}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-court px-4 text-xs font-semibold text-canvas transition-colors duration-150 enabled:hover:bg-court-bright enabled:active:bg-court-bright disabled:cursor-not-allowed disabled:border disabled:border-control/60 disabled:bg-canvas disabled:text-ink-muted"
              >
                {analyzing ? t.rally.processingBtn : t.rally.analyzeBtn}
              </button>

              {validationError && (
                <div
                  ref={validationAlertRef}
                  id="rally-validation-error"
                  role="alert"
                  tabIndex={-1}
                  className="flex items-start gap-2 border-l-2 border-error py-0.5 pl-3 text-xs font-medium text-error"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <p>
                    {t.rally.validationPrefix}: {validationError}
                  </p>
                </div>
              )}

              {lastClearedFile && !selectedFile && !validationError && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-canvas px-3.5 py-2 text-xs text-ink-muted"
                >
                  <span className="min-w-0 break-all">
                    {t.rally.fileClearedPrefix}{" "}
                    <strong className="font-medium text-ink">{lastClearedFile.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoClear}
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-court bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-elevated active:bg-hairline"
                  >
                    {t.rally.undoClear}
                  </button>
                </div>
              )}

              {analyzing && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-md border border-hairline bg-canvas p-3.5"
                >
                  <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-court-bright">
                    {t.rally.pipelineRunning}
                  </p>
                  <p className="mt-1 max-w-prose text-xs leading-relaxed text-ink">
                    {t.rally.pipelineDetail}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-surface-elevated">
                    <div className="h-full w-2/3 rounded-sm bg-court motion-safe:animate-pulse" />
                  </div>
                </div>
              )}

              {analysisDoneName && !analyzing && !analysisError && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-volt"
                >
                  {t.rally.analysisDoneStatus(analysisDoneName)}
                </p>
              )}

              <p className="max-w-prose border-t border-hairline pt-3 text-xs leading-relaxed text-ink-muted">
                {t.rally.awaitingHint}
              </p>
            </form>
          </MotionCard>

          {/* Right Pane (7 cols): 2D Spatial Visualization & Zone Telemetry */}
          <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
            {analyzing ? (
              <section
                role="status"
                aria-live="polite"
                className="flex min-h-[420px] flex-col justify-center rounded-lg border border-hairline bg-surface p-6"
              >
                <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-court-bright">
                  {t.rally.pipelineRunning}
                </p>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink">
                  {t.rally.pipelineDetail}
                </p>
                <p className="mt-1.5 break-all font-mono text-xs text-ink-muted">
                  {t.rally.targetFilePrefix} {selectedFile?.name}
                </p>
                <div className="mt-5 h-2 w-full overflow-hidden rounded-sm bg-canvas">
                  <div className="h-full w-2/3 rounded-sm bg-court motion-safe:animate-pulse" />
                </div>
              </section>
            ) : analysisError ? (
              <section
                role="alert"
                className="rounded-lg border border-error/60 bg-surface p-4 sm:p-5 lg:p-6"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-error">
                      {t.rally.analysisErrorHeading}
                    </p>
                    <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink">
                      {translateApiError(analysisError, lang)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void runAnalysis()}
                  disabled={!selectedFile}
                  className="mt-4 min-h-[44px] rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-surface-elevated enabled:active:bg-hairline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t.rally.retryAnalysis}
                </button>
              </section>
            ) : !result ? (
              <MotionCard
                as="section"
                ariaLabelledBy="blueprint-preview-heading"
                immediate
                className="flex h-full flex-col justify-between rounded-lg border border-hairline bg-surface p-4 sm:p-5 lg:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
                  <WordReveal
                    as="h2"
                    id="blueprint-preview-heading"
                    text={t.rally.blueprintPreviewTitle}
                    className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                  />
                  <span className="rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-[0.6875rem] tracking-tight tabular-nums text-ink-muted">
                    20m × 10m
                  </span>
                </div>

                <div className="my-auto pt-4">
                  <PadelCourtBlueprint />
                </div>
              </MotionCard>
            ) : (
              <>
                {/* Heatmap Card */}
                <MotionCard
                  as="section"
                  ariaLabelledBy="heatmap-results-heading"
                  delay={0.04}
                  className="overflow-hidden rounded-lg border border-hairline bg-surface"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <h2
                        id="heatmap-results-heading"
                        className="text-balance break-all text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                      >
                        {t.rally.heatmapHeadingPrefix} {result.video_filename}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs tracking-tight tabular-nums text-ink-muted">
                        {t.rally.projectionMeta(result.court_dimensions_m)}
                      </p>
                    </div>
                    <a
                      href={result.heatmap_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-control bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-court hover:bg-surface-elevated active:bg-hairline"
                    >
                      <span>{t.rally.openPng}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="flex justify-center border-b border-hairline bg-canvas p-4 sm:p-6">
                    {heatmapLoadError ? (
                      <div
                        role="alert"
                        className="flex aspect-[810/1260] w-full max-w-[380px] flex-col items-center justify-center rounded-md border border-hairline bg-surface p-5 text-center"
                      >
                        <AlertCircle
                          className="h-5 w-5 shrink-0 text-error"
                          aria-hidden="true"
                        />
                        <p className="mt-2.5 text-sm font-semibold text-ink">
                          {t.rally.heatmapUnavailableTitle}
                        </p>
                        <p className="mt-1.5 max-w-prose text-xs leading-relaxed text-ink-muted">
                          {t.rally.heatmapUnavailableBody}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setHeatmapLoadError(false);
                            setHeatmapRetryKey((key) => key + 1);
                          }}
                          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-md border border-control bg-canvas px-3.5 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-surface-elevated active:bg-hairline"
                        >
                          {t.rally.reloadHeatmap}
                        </button>
                      </div>
                    ) : (
                      <img
                        key={`${result.heatmap_url}-${heatmapRetryKey}`}
                        src={
                          heatmapRetryKey > 0
                            ? `${result.heatmap_url}${result.heatmap_url.includes("?") ? "&" : "?"}retry=${heatmapRetryKey}`
                            : result.heatmap_url
                        }
                        alt={`${t.rally.heatmapHeadingPrefix} ${result.video_filename} (${result.net_zone_pct.toFixed(1)}% Net / ${result.baseline_zone_pct.toFixed(1)}% Baseline)`}
                        width={810}
                        height={1260}
                        onError={() => setHeatmapLoadError(true)}
                        className="aspect-[810/1260] h-auto w-full max-w-[380px] object-contain"
                      />
                    )}
                  </div>

                  <dl className="grid grid-cols-2 font-mono text-xs tracking-tight tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-hairline">
                    <div className="border-b border-hairline p-3.5 sm:border-b-0">
                      <dt className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                        {t.rally.framesSampled}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink">
                        {result.frames_processed} / {result.total_frames}
                      </dd>
                    </div>
                    <div className="border-b border-hairline p-3.5 sm:border-b-0">
                      <dt className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                        {t.rally.resolution}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink">
                        {result.video_width}x{result.video_height}
                      </dd>
                    </div>
                    <div className="p-3.5">
                      <dt className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                        {t.rally.clipDuration}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-ink">
                        {result.duration_seconds.toFixed(1)}s @ {result.video_fps.toFixed(0)}fps
                      </dd>
                    </div>
                    <div className="p-3.5">
                      <dt className="text-[0.6875rem] uppercase tracking-wider text-ink-muted">
                        {t.rally.detector}
                      </dt>
                      <dd className="mt-1 truncate text-sm font-semibold text-court-bright">
                        {translateDetectorBackend(result.detection_backend, lang)}
                      </dd>
                    </div>
                  </dl>
                </MotionCard>

                {/* Zone Occupancy Card */}
                <MotionCard
                  as="section"
                  ariaLabelledBy="zone-occupancy-heading"
                  delay={0.08}
                  className="overflow-hidden rounded-lg border border-hairline bg-surface"
                >
                  <div className="border-b border-hairline p-4 sm:p-5">
                    <WordReveal
                      as="h2"
                      id="zone-occupancy-heading"
                      text={t.rally.zoneHeading}
                      className="text-balance text-sm font-medium leading-snug tracking-tight text-ink sm:text-base"
                    />
                  </div>

                  {/* Primary Net vs Baseline Split */}
                  <div className="grid grid-cols-1 gap-3 border-b border-hairline p-4 sm:grid-cols-2 sm:p-5">
                    <div className="rounded-md border border-hairline bg-canvas p-4">
                      <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-court-bright">
                        {t.rally.netZoneLabel}
                      </p>
                      <p
                        className={`mt-2 font-display text-4xl font-bold leading-none tracking-tight tabular-nums ${
                          dominantZone === "net" ? "text-volt" : "text-ink"
                        }`}
                      >
                        {result.net_zone_pct.toFixed(1)}%
                      </p>
                      <p className="mt-1 font-mono text-[0.6875rem] text-ink-muted">
                        {t.rally.netZoneHint}
                      </p>
                    </div>

                    <div className="rounded-md border border-hairline bg-canvas p-4">
                      <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted">
                        {t.rally.baselineZoneLabel}
                      </p>
                      <p
                        className={`mt-2 font-display text-4xl font-bold leading-none tracking-tight tabular-nums ${
                          dominantZone === "baseline" ? "text-volt" : "text-ink"
                        }`}
                      >
                        {result.baseline_zone_pct.toFixed(1)}%
                      </p>
                      <p className="mt-1 font-mono text-[0.6875rem] text-ink-muted">
                        {t.rally.baselineZoneHint}
                      </p>
                    </div>
                  </div>

                  {/* Proportion Bar */}
                  <div className="border-b border-hairline px-4 py-3 sm:px-5">
                    <div
                      role="img"
                      data-bar-track
                      aria-label={`${result.net_zone_pct.toFixed(1)}% Net / ${result.baseline_zone_pct.toFixed(1)}% Baseline`}
                      className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-sm bg-canvas"
                    >
                      <div
                        data-bar-fill
                        className="bg-court"
                        style={{ width: `${result.net_zone_pct}%` }}
                      />
                      <div
                        data-bar-fill
                        className="bg-control"
                        style={{ width: `${result.baseline_zone_pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Granular Breakdown */}
                  <div className="divide-y divide-hairline text-sm">
                    {[
                      { label: t.rally.breakdownAttackNet, value: `${result.attack_net_pct.toFixed(1)}%` },
                      { label: t.rally.breakdownTransition, value: `${result.transition_zone_pct.toFixed(1)}%` },
                      { label: t.rally.breakdownDeepBaseline, value: `${result.deep_baseline_pct.toFixed(1)}%` },
                      { label: t.rally.breakdownLeftWing, value: `${result.left_side_pct.toFixed(1)}%` },
                      { label: t.rally.breakdownRightWing, value: `${result.right_side_pct.toFixed(1)}%` },
                      { label: t.rally.breakdownPlayerDet, value: String(result.player_detections) },
                      { label: t.rally.breakdownBallDet, value: String(result.ball_detections) },
                      { label: t.rally.breakdownAvgPlayers, value: result.avg_players_per_frame.toFixed(2) },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                      >
                        <span className="min-w-0 text-ink-muted">{row.label}</span>
                        <span className="shrink-0 font-mono text-xs font-semibold tracking-tight tabular-nums text-ink">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </MotionCard>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

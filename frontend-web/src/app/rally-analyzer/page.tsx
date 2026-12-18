import type { Metadata } from "next";
import { RallyAnalyzerView } from "@/components/RallyAnalyzerView";

export const metadata: Metadata = {
  title: "Video Rally Analyzer | Padel Intelligence Suite",
  description:
    "YOLOv8n computer vision player detection and 2D padel court heatmap telemetry.",
};

export default function RallyAnalyzerPage() {
  return <RallyAnalyzerView />;
}

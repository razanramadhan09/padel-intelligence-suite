import type { Metadata } from "next";
import { RallyAnalyzerView } from "@/components/RallyAnalyzerView";

export const metadata: Metadata = {
  title: "Analisis Video Reli | Padel Intelligence Suite",
  description:
    "Pemetaan Heatmap 2D pergerakan pemain dan porsi zona Net vs Baseline dari klip video reli padel.",
};

export default function RallyAnalyzerPage() {
  return <RallyAnalyzerView />;
}

import type { Metadata } from "next";
import { MatchupSimulatorView } from "@/components/MatchupSimulatorView";

export const metadata: Metadata = {
  title: "Matchup Simulator | Padel Intelligence Suite",
  description:
    "XGBoost padel matchup win probability and duo synergy predictor.",
};

export default function MatchupSimulatorPage() {
  return <MatchupSimulatorView />;
}

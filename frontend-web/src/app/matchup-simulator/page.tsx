import type { Metadata } from "next";
import { MatchupSimulatorView } from "@/components/MatchupSimulatorView";

export const metadata: Metadata = {
  title: "Simulator Duel | Padel Intelligence Suite",
  description:
    "Simulasi peluang menang duel pasangan padel berdasarkan poin FIP, rasio Winners/UE, dan sinergi duo.",
};

export default function MatchupSimulatorPage() {
  return <MatchupSimulatorView />;
}

import type { Metadata } from "next";
import { RacketEstimatorView } from "@/components/RacketEstimatorView";

export const metadata: Metadata = {
  title: "Estimator Raket & Gaya Bermain | Padel Intelligence Suite",
  description:
    "Rekomendasi spesifikasi raket padel berdasarkan gaya bermain dan statistik pemain Premier Padel.",
};

export default function RacketEstimatorPage() {
  return <RacketEstimatorView />;
}

import type { Metadata } from "next";
import { RacketEstimatorView } from "@/components/RacketEstimatorView";

export const metadata: Metadata = {
  title: "Racket & Playstyle Estimator | Padel Intelligence Suite",
  description:
    "KMeans player playstyle clustering and padel racket specification recommender.",
};

export default function RacketEstimatorPage() {
  return <RacketEstimatorView />;
}

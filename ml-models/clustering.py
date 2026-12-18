"""Player playstyle clustering and racket specification mapping for Padel Intelligence Suite.

Extracts aggregated per-player telemetry from `database/padel.db`, normalizes
features with `StandardScaler`, trains a 3-cluster `KMeans` model
(`Aggressive Finisher`, `Tactical Playmaker`, `Defensive Wall`), maps each
cluster to padel racket engineering specs, and persists artifacts to
`ml-models/artifacts/`.
"""

from __future__ import annotations

import argparse
import json
import logging
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Sequence

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
LOGGER = logging.getLogger("padel_clustering")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "database" / "padel.db"
DEFAULT_ARTIFACTS_DIR = PROJECT_ROOT / "ml-models" / "artifacts"
MODEL_FILENAME = "playstyle_clustering.joblib"
SUMMARY_FILENAME = "playstyle_summary.json"

FEATURE_COLUMNS: List[str] = [
    "avg_winners",
    "avg_unforced_errors",
    "avg_smashes",
    "avg_lob_accuracy_pct",
    "avg_defensive_saves",
    "avg_break_points_saved",
]

RACKET_SPECS_BY_CLUSTER: Dict[str, Dict[str, Any]] = {
    "Aggressive Finisher": {
        "head_shape": "Diamond",
        "balance_point": "High (270-280 mm)",
        "balance_category": "Head-Heavy",
        "weight_min_g": 365,
        "weight_max_g": 375,
        "weight_range_g": "365-375 g",
        "core_foam": "High-Density EVA Pro",
        "surface_material": "12K / 18K Carbon",
        "sweet_spot": "Upper Head (Power Focused)",
        "power_rating": 95,
        "control_rating": 74,
        "maneuverability_rating": 76,
        "tactical_summary": (
            "Maximizes overhead smash velocity and vibora penetration for aggressive "
            "finishers who press the net and end rallies quickly."
        ),
        "recommended_for": (
            "Players generating high winner and smash output who prioritize finishing power."
        ),
    },
    "Tactical Playmaker": {
        "head_shape": "Teardrop",
        "balance_point": "Medium (260-268 mm)",
        "balance_category": "Even Balance",
        "weight_min_g": 360,
        "weight_max_g": 370,
        "weight_range_g": "360-370 g",
        "core_foam": "Multi-Density EVA",
        "surface_material": "3K Carbon / Fiberglass Hybrid",
        "sweet_spot": "Mid-Upper Centered (Balanced)",
        "power_rating": 85,
        "control_rating": 86,
        "maneuverability_rating": 84,
        "tactical_summary": (
            "Balances transition volley control with crisp bandejas and counter-attacking "
            "acceleration across indoor and outdoor conditions."
        ),
        "recommended_for": (
            "All-court builders who dictate tempo, convert break points, and switch cleanly "
            "between defense and attack."
        ),
    },
    "Defensive Wall": {
        "head_shape": "Round",
        "balance_point": "Low (250-258 mm)",
        "balance_category": "Handle-Heavy",
        "weight_min_g": 350,
        "weight_max_g": 365,
        "weight_range_g": "350-365 g",
        "core_foam": "Soft EVA",
        "surface_material": "3K Carbon / Elastic Glass",
        "sweet_spot": "Wide Central (Control Focused)",
        "power_rating": 72,
        "control_rating": 96,
        "maneuverability_rating": 94,
        "tactical_summary": (
            "Widens the sweet spot for deep glass recoveries, accurate lobs, and fast "
            "defensive blocks while keeping unforced errors low."
        ),
        "recommended_for": (
            "Low-error defenders who neutralize heavy smashes, hold serve under pressure, "
            "and sustain high lob precision."
        ),
    },
}


def load_player_telemetry(db_path: Path) -> pd.DataFrame:
    """Query aggregated match statistics per player from the SQLite database."""
    if not db_path.exists():
        raise FileNotFoundError(
            f"SQLite database not found at {db_path}. Run data-pipeline/ingest.py first."
        )

    conn = sqlite3.connect(str(db_path))
    try:
        query = """
            SELECT
                p.id AS player_id,
                p.player_code,
                p.full_name,
                p.short_name,
                p.preferred_side,
                p.playstyle_archetype,
                COUNT(ms.id) AS matches_analyzed,
                AVG(ms.winners) AS avg_winners,
                AVG(ms.unforced_errors) AS avg_unforced_errors,
                AVG(ms.smashes) AS avg_smashes,
                AVG(ms.lob_accuracy_pct) AS avg_lob_accuracy_pct,
                AVG(ms.defensive_saves) AS avg_defensive_saves,
                AVG(ms.break_points_saved) AS avg_break_points_saved,
                CASE
                    WHEN SUM(ms.net_points_total) > 0
                    THEN (CAST(SUM(ms.net_points_won) AS REAL) / SUM(ms.net_points_total)) * 100.0
                    ELSE 0.0
                END AS net_win_pct,
                CASE
                    WHEN SUM(ms.unforced_errors) > 0
                    THEN CAST(SUM(ms.winners) AS REAL) / SUM(ms.unforced_errors)
                    ELSE CAST(SUM(ms.winners) AS REAL)
                END AS winner_error_ratio
            FROM players p
            JOIN match_stats ms ON ms.player_id = p.id
            GROUP BY p.id
            ORDER BY p.id ASC
        """
        df = pd.read_sql_query(query, conn)
    finally:
        conn.close()

    if len(df) < 3:
        raise ValueError(
            f"Need at least 3 players with match_stats to train 3 clusters; found {len(df)}."
        )

    return df


def _assign_semantic_cluster_labels(centroids_scaled: np.ndarray) -> Dict[int, str]:
    """Deterministically map arbitrary KMeans cluster IDs to tactical playstyles."""
    idx_winners = FEATURE_COLUMNS.index("avg_winners")
    idx_ue = FEATURE_COLUMNS.index("avg_unforced_errors")
    idx_smashes = FEATURE_COLUMNS.index("avg_smashes")
    idx_lob = FEATURE_COLUMNS.index("avg_lob_accuracy_pct")
    idx_def = FEATURE_COLUMNS.index("avg_defensive_saves")
    idx_bp = FEATURE_COLUMNS.index("avg_break_points_saved")

    aggression_scores = {
        cid: float(centroids_scaled[cid, idx_smashes] + centroids_scaled[cid, idx_winners])
        for cid in range(3)
    }
    aggressive_id = max(aggression_scores, key=lambda cid: aggression_scores[cid])

    remaining_ids = [cid for cid in range(3) if cid != aggressive_id]
    defensive_scores = {
        cid: float(
            centroids_scaled[cid, idx_def]
            + centroids_scaled[cid, idx_lob]
            + centroids_scaled[cid, idx_bp]
            - centroids_scaled[cid, idx_ue]
        )
        for cid in remaining_ids
    }
    defensive_id = max(defensive_scores, key=lambda cid: defensive_scores[cid])
    playmaker_id = next(cid for cid in remaining_ids if cid != defensive_id)

    return {
        int(aggressive_id): "Aggressive Finisher",
        int(playmaker_id): "Tactical Playmaker",
        int(defensive_id): "Defensive Wall",
    }


def _compute_confidence_pct(distances: np.ndarray, assigned_cluster: int) -> float:
    """Convert Euclidean distance-to-centroids into a normalized softmax confidence %."""
    inv_dist = 1.0 / (distances + 1e-6)
    probs = inv_dist / np.sum(inv_dist)
    return round(float(probs[assigned_cluster] * 100.0), 1)


def train_playstyle_clustering(
    db_path: Path = DEFAULT_DB_PATH,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    random_state: int = 42,
) -> Dict[str, Any]:
    """Train StandardScaler + KMeans(n_clusters=3) and save model artifacts."""
    df = load_player_telemetry(db_path)
    feature_matrix = df[FEATURE_COLUMNS].to_numpy(dtype=float)

    scaler = StandardScaler()
    scaled_features = scaler.fit_transform(feature_matrix)

    kmeans = KMeans(n_clusters=3, n_init=20, random_state=random_state)
    cluster_ids = kmeans.fit_predict(scaled_features)
    distances_matrix = kmeans.transform(scaled_features)

    sil_score = round(float(silhouette_score(scaled_features, cluster_ids)), 4)
    cluster_label_map = _assign_semantic_cluster_labels(kmeans.cluster_centers_)
    centroids_original_arr = scaler.inverse_transform(kmeans.cluster_centers_)

    centroids_by_label: Dict[str, Dict[str, float]] = {}
    for cid, label in cluster_label_map.items():
        centroids_by_label[label] = {
            col: round(float(centroids_original_arr[cid, idx]), 2)
            for idx, col in enumerate(FEATURE_COLUMNS)
        }

    tour_averages = {
        col: round(float(df[col].mean()), 2) for col in FEATURE_COLUMNS
    }

    player_clusters: Dict[int, Dict[str, Any]] = {}
    cluster_counts: Dict[str, int] = {label: 0 for label in RACKET_SPECS_BY_CLUSTER}
    matches_archetype = 0

    for row_idx, row in df.iterrows():
        cid = int(cluster_ids[row_idx])
        label = cluster_label_map[cid]
        confidence = _compute_confidence_pct(distances_matrix[row_idx], cid)
        cluster_counts[label] += 1
        if str(row["playstyle_archetype"]) == label:
            matches_archetype += 1

        pid = int(row["player_id"])
        player_clusters[pid] = {
            "player_id": pid,
            "player_code": str(row["player_code"]),
            "full_name": str(row["full_name"]),
            "short_name": str(row["short_name"]),
            "cluster_id": cid,
            "playstyle_cluster": label,
            "cluster_confidence_pct": confidence,
            "metrics": {
                "matches_analyzed": int(row["matches_analyzed"]),
                "avg_winners": round(float(row["avg_winners"]), 2),
                "avg_unforced_errors": round(float(row["avg_unforced_errors"]), 2),
                "avg_smashes": round(float(row["avg_smashes"]), 2),
                "avg_lob_accuracy_pct": round(float(row["avg_lob_accuracy_pct"]), 1),
                "avg_defensive_saves": round(float(row["avg_defensive_saves"]), 2),
                "avg_break_points_saved": round(float(row["avg_break_points_saved"]), 2),
                "net_win_pct": round(float(row["net_win_pct"]), 1),
                "winner_error_ratio": round(float(row["winner_error_ratio"]), 2),
            },
        }

    trained_at_utc = datetime.now(timezone.utc).isoformat()
    artifact_payload: Dict[str, Any] = {
        "model_version": "1.0.0",
        "trained_at_utc": trained_at_utc,
        "feature_columns": FEATURE_COLUMNS,
        "scaler": scaler,
        "kmeans": kmeans,
        "cluster_label_map": cluster_label_map,
        "centroids_by_label": centroids_by_label,
        "tour_averages": tour_averages,
        "silhouette_score": sil_score,
        "racket_specs": RACKET_SPECS_BY_CLUSTER,
        "player_clusters": player_clusters,
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    model_path = artifacts_dir / MODEL_FILENAME
    summary_path = artifacts_dir / SUMMARY_FILENAME

    joblib.dump(artifact_payload, model_path)

    summary_payload = {
        "model_version": artifact_payload["model_version"],
        "trained_at_utc": trained_at_utc,
        "players_clustered": len(df),
        "silhouette_score": sil_score,
        "archetype_alignment_pct": round((matches_archetype / len(df)) * 100.0, 1),
        "cluster_counts": cluster_counts,
        "cluster_label_map": {str(k): v for k, v in cluster_label_map.items()},
        "centroids_by_label": centroids_by_label,
        "tour_averages": tour_averages,
        "racket_specs": RACKET_SPECS_BY_CLUSTER,
        "players": list(player_clusters.values()),
    }
    summary_path.write_text(json.dumps(summary_payload, indent=2), encoding="utf-8")

    LOGGER.info("Saved clustering model artifact to %s", model_path)
    LOGGER.info("Saved clustering summary to %s", summary_path)
    LOGGER.info(
        "Silhouette score: %.4f | Archetype alignment: %d/%d (%.1f%%)",
        sil_score,
        matches_archetype,
        len(df),
        summary_payload["archetype_alignment_pct"],
    )
    for label, count in cluster_counts.items():
        racket = RACKET_SPECS_BY_CLUSTER[label]
        LOGGER.info(
            "  - %-20s : %2d players -> %s | %s | %s",
            label,
            count,
            racket["head_shape"],
            racket["balance_point"],
            racket["weight_range_g"],
        )

    return summary_payload


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train KMeans player playstyle clustering and export artifacts.",
    )
    parser.add_argument(
        "--db-path",
        type=Path,
        default=DEFAULT_DB_PATH,
        help=f"Path to SQLite database (default: {DEFAULT_DB_PATH})",
    )
    parser.add_argument(
        "--artifacts-dir",
        type=Path,
        default=DEFAULT_ARTIFACTS_DIR,
        help=f"Output directory for artifacts (default: {DEFAULT_ARTIFACTS_DIR})",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed for KMeans reproducibility",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        train_playstyle_clustering(
            db_path=args.db_path,
            artifacts_dir=args.artifacts_dir,
            random_state=args.seed,
        )
        return 0
    except Exception as exc:
        LOGGER.exception("Clustering training failed: %s", exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())

"""Matchup & Duo Synergy Predictor (XGBoost) for Padel Intelligence Suite.

Extracts match history, player rankings, and per-player telemetry from
`database/padel.db`, engineers padel-specific pair features (Winner-to-Error Ratio,
average FIP points differential, court-type win rate, duo synergy, and overhead/net
differentials), trains an `XGBClassifier`, and saves artifacts to `ml-models/artifacts/`.
"""

from __future__ import annotations

import argparse
import json
import logging
import sqlite3
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Sequence, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from xgboost import XGBClassifier

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
LOGGER = logging.getLogger("padel_predictor")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "database" / "padel.db"
DEFAULT_ARTIFACTS_DIR = PROJECT_ROOT / "ml-models" / "artifacts"
MODEL_FILENAME = "matchup_predictor.joblib"
SUMMARY_FILENAME = "matchup_summary.json"

FEATURE_COLUMNS: List[str] = [
    "fip_points_diff",
    "wer_diff",
    "court_win_rate_diff",
    "duo_synergy_diff",
    "smash_output_diff",
    "net_win_pct_diff",
    "team_a_wer",
    "team_b_wer",
    "is_indoor",
]

FEATURE_LABELS: Dict[str, str] = {
    "fip_points_diff": "Average FIP Points Differential",
    "wer_diff": "Winner-to-Error Ratio Differential",
    "court_win_rate_diff": "Court Condition Win Rate",
    "duo_synergy_diff": "Duo Synergy & Handedness Fit",
    "smash_output_diff": "Overhead Smash Output Differential",
    "net_win_pct_diff": "Net Dominance Differential",
    "team_a_wer": "Team A Winner-to-Error Ratio",
    "team_b_wer": "Team B Winner-to-Error Ratio",
    "is_indoor": "Court Condition (Indoor / Outdoor)",
}


def compute_duo_synergy_score(
    left_profile: Dict[str, Any],
    right_profile: Dict[str, Any],
    court_type: str,
    duo_stats: Dict[str, Any],
) -> float:
    """Compute a 0-100 padel duo synergy score from handedness, roles, chemistry, and court fit."""
    score = 52.0

    # Left-handed right-side (drive) + right-handed left-side (reves) center-court smash overlap
    if left_profile["dominant_hand"] == "right" and right_profile["dominant_hand"] == "left":
        score += 12.0
    elif left_profile["dominant_hand"] != right_profile["dominant_hand"]:
        score += 6.0

    # Natural court-side specialization bonus
    if left_profile["preferred_side"] == "left":
        score += 5.0
    if right_profile["preferred_side"] == "right":
        score += 5.0

    # Archetype complementarity
    roles = {left_profile["playstyle_archetype"], right_profile["playstyle_archetype"]}
    if "Aggressive Finisher" in roles and "Defensive Wall" in roles:
        score += 10.0
    elif "Aggressive Finisher" in roles and "Tactical Playmaker" in roles:
        score += 8.0
    elif len(roles) == 2:
        score += 6.0
    else:
        score += 4.0

    # Historical partnership chemistry
    together = int(duo_stats.get("matches_together", 0))
    duo_win_rate = float(duo_stats.get("win_rate", 0.5))
    if together > 0:
        chemistry_weight = min(1.0, together / 8.0)
        score += (duo_win_rate - 0.5) * 20.0 * chemistry_weight + min(6.0, together * 0.75)

    # Court environment alignment
    finishers = sum(
        1
        for p in (left_profile, right_profile)
        if p["playstyle_archetype"] == "Aggressive Finisher"
    )
    defenders = sum(
        1
        for p in (left_profile, right_profile)
        if p["playstyle_archetype"] == "Defensive Wall"
    )
    if court_type == "indoor":
        score += finishers * 2.5 - defenders * 0.5
    else:
        score += defenders * 1.5 + finishers * 0.5

    return round(float(max(10.0, min(99.0, score))), 1)


def compute_pair_court_win_rate(
    left_profile: Dict[str, Any],
    right_profile: Dict[str, Any],
    court_type: str,
    duo_stats: Dict[str, Any],
) -> float:
    """Compute smoothed win rate [0, 1] for a pair under a specific court condition."""
    key_played = f"{court_type}_played"
    key_won = f"{court_type}_won"

    pair_played = int(duo_stats.get(key_played, 0))
    pair_won = int(duo_stats.get(key_won, 0))

    # Individual smoothed court rates (fallback to overall win rate when a court type has 0 matches)
    indiv_rates: List[float] = []
    for p in (left_profile, right_profile):
        c_played = int(p.get(key_played, 0))
        c_won = int(p.get(key_won, 0))
        o_played = int(p.get("matches_played", 0))
        o_won = int(p.get("matches_won", 0))
        overall_prior = (o_won + 1.5) / (o_played + 3.0)
        if c_played > 0:
            rate = (c_won + 2.0 * overall_prior) / (c_played + 2.0)
        else:
            # Small deterministic court affinity shift when no direct matches on that surface exist
            affinity = 0.025 if (
                (court_type == "indoor" and p["playstyle_archetype"] == "Aggressive Finisher")
                or (court_type == "outdoor" and p["playstyle_archetype"] == "Defensive Wall")
            ) else -0.01
            rate = max(0.05, min(0.95, overall_prior + affinity))
        indiv_rates.append(rate)

    avg_indiv = sum(indiv_rates) / 2.0
    if pair_played > 0:
        return round((pair_won + 3.0 * avg_indiv) / (pair_played + 3.0), 4)
    return round(avg_indiv, 4)


def compute_pair_wer(left_profile: Dict[str, Any], right_profile: Dict[str, Any]) -> float:
    """Compute combined Winner-to-Error Ratio for a pair."""
    winners = float(left_profile["avg_winners"]) + float(right_profile["avg_winners"])
    ue = float(left_profile["avg_unforced_errors"]) + float(right_profile["avg_unforced_errors"])
    return round(winners / max(1.0, ue), 3)


def build_feature_vector(
    a_left: Dict[str, Any],
    a_right: Dict[str, Any],
    b_left: Dict[str, Any],
    b_right: Dict[str, Any],
    court_type: str,
    duo_a_stats: Dict[str, Any],
    duo_b_stats: Dict[str, Any],
) -> Dict[str, float]:
    """Build the exact ordered feature dictionary expected by the XGBoost classifier."""
    a_fip = (float(a_left["fip_points"]) + float(a_right["fip_points"])) / 2.0
    b_fip = (float(b_left["fip_points"]) + float(b_right["fip_points"])) / 2.0

    a_wer = compute_pair_wer(a_left, a_right)
    b_wer = compute_pair_wer(b_left, b_right)

    a_court_wr = compute_pair_court_win_rate(a_left, a_right, court_type, duo_a_stats)
    b_court_wr = compute_pair_court_win_rate(b_left, b_right, court_type, duo_b_stats)

    a_synergy = compute_duo_synergy_score(a_left, a_right, court_type, duo_a_stats)
    b_synergy = compute_duo_synergy_score(b_left, b_right, court_type, duo_b_stats)

    a_smash = float(a_left["avg_smashes"]) + float(a_right["avg_smashes"])
    b_smash = float(b_left["avg_smashes"]) + float(b_right["avg_smashes"])

    a_net = (float(a_left["net_win_pct"]) + float(a_right["net_win_pct"])) / 2.0
    b_net = (float(b_left["net_win_pct"]) + float(b_right["net_win_pct"])) / 2.0

    return {
        "fip_points_diff": round(a_fip - b_fip, 2),
        "wer_diff": round(a_wer - b_wer, 4),
        "court_win_rate_diff": round(a_court_wr - b_court_wr, 4),
        "duo_synergy_diff": round(a_synergy - b_synergy, 2),
        "smash_output_diff": round(a_smash - b_smash, 2),
        "net_win_pct_diff": round(a_net - b_net, 2),
        "team_a_wer": a_wer,
        "team_b_wer": b_wer,
        "is_indoor": 1.0 if court_type == "indoor" else 0.0,
    }


def _load_database_tables(
    db_path: Path,
) -> Tuple[Dict[int, Dict[str, Any]], pd.DataFrame, Dict[Tuple[int, int], Dict[str, Any]]]:
    """Load players, latest rankings, aggregated telemetry, matches, and duo history."""
    if not db_path.exists():
        raise FileNotFoundError(
            f"SQLite database not found at {db_path}. Run data-pipeline/ingest.py first."
        )

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        player_rows = conn.execute(
            """
            SELECT
                p.id,
                p.player_code,
                p.full_name,
                p.short_name,
                p.nationality,
                p.preferred_side,
                p.dominant_hand,
                p.height_cm,
                p.playstyle_archetype,
                COALESCE(r.rank_position, 999) AS rank_position,
                COALESCE(r.fip_points, 0) AS fip_points,
                COALESCE(ms.matches_played, 0) AS matches_played,
                COALESCE(ms.matches_won, 0) AS matches_won,
                COALESCE(ms.indoor_played, 0) AS indoor_played,
                COALESCE(ms.indoor_won, 0) AS indoor_won,
                COALESCE(ms.outdoor_played, 0) AS outdoor_played,
                COALESCE(ms.outdoor_won, 0) AS outdoor_won,
                COALESCE(ms.avg_winners, 13.5) AS avg_winners,
                COALESCE(ms.avg_unforced_errors, 8.2) AS avg_unforced_errors,
                COALESCE(ms.avg_smashes, 8.0) AS avg_smashes,
                COALESCE(ms.net_win_pct, 62.0) AS net_win_pct
            FROM players p
            LEFT JOIN rankings r
                ON r.player_id = p.id
               AND r.ranking_date = (
                   SELECT MAX(r2.ranking_date) FROM rankings r2 WHERE r2.player_id = p.id
               )
            LEFT JOIN (
                SELECT
                    s.player_id,
                    COUNT(*) AS matches_played,
                    SUM(CASE WHEN s.team_side = m.winner_team THEN 1 ELSE 0 END) AS matches_won,
                    SUM(CASE WHEN m.court_type = 'indoor' THEN 1 ELSE 0 END) AS indoor_played,
                    SUM(CASE WHEN m.court_type = 'indoor' AND s.team_side = m.winner_team THEN 1 ELSE 0 END) AS indoor_won,
                    SUM(CASE WHEN m.court_type = 'outdoor' THEN 1 ELSE 0 END) AS outdoor_played,
                    SUM(CASE WHEN m.court_type = 'outdoor' AND s.team_side = m.winner_team THEN 1 ELSE 0 END) AS outdoor_won,
                    AVG(s.winners) AS avg_winners,
                    AVG(s.unforced_errors) AS avg_unforced_errors,
                    AVG(s.smashes) AS avg_smashes,
                    CASE
                        WHEN SUM(s.net_points_total) > 0
                        THEN (CAST(SUM(s.net_points_won) AS REAL) / SUM(s.net_points_total)) * 100.0
                        ELSE 62.0
                    END AS net_win_pct
                FROM match_stats s
                JOIN matches m ON m.id = s.match_id
                GROUP BY s.player_id
            ) ms ON ms.player_id = p.id
            """
        ).fetchall()

        player_profiles: Dict[int, Dict[str, Any]] = {}
        for row in player_rows:
            pid = int(row["id"])
            player_profiles[pid] = {
                "id": pid,
                "player_code": str(row["player_code"]),
                "full_name": str(row["full_name"]),
                "short_name": str(row["short_name"]),
                "nationality": str(row["nationality"]),
                "preferred_side": str(row["preferred_side"]),
                "dominant_hand": str(row["dominant_hand"]),
                "height_cm": int(row["height_cm"]),
                "playstyle_archetype": str(row["playstyle_archetype"]),
                "rank_position": int(row["rank_position"]),
                "fip_points": int(row["fip_points"]),
                "matches_played": int(row["matches_played"]),
                "matches_won": int(row["matches_won"]),
                "indoor_played": int(row["indoor_played"]),
                "indoor_won": int(row["indoor_won"]),
                "outdoor_played": int(row["outdoor_played"]),
                "outdoor_won": int(row["outdoor_won"]),
                "avg_winners": round(float(row["avg_winners"]), 2),
                "avg_unforced_errors": round(float(row["avg_unforced_errors"]), 2),
                "avg_smashes": round(float(row["avg_smashes"]), 2),
                "net_win_pct": round(float(row["net_win_pct"]), 1),
            }

        matches_df = pd.read_sql_query(
            """
            SELECT
                id, season, match_date, court_type,
                team_a_left_id, team_a_right_id,
                team_b_left_id, team_b_right_id,
                winner_team
            FROM matches
            ORDER BY match_date ASC, id ASC
            """,
            conn,
        )
    finally:
        conn.close()

    if len(matches_df) < 10:
        raise ValueError(f"Need at least 10 matches to train XGBClassifier; found {len(matches_df)}.")

    # Build unordered duo partnership stats keyed by tuple(sorted((id1, id2)))
    duo_agg: Dict[Tuple[int, int], Dict[str, int]] = defaultdict(
        lambda: {
            "matches_together": 0,
            "wins": 0,
            "indoor_played": 0,
            "indoor_won": 0,
            "outdoor_played": 0,
            "outdoor_won": 0,
        }
    )
    for row in matches_df.itertuples(index=False):
        pair_a = tuple(sorted((int(row.team_a_left_id), int(row.team_a_right_id))))
        pair_b = tuple(sorted((int(row.team_b_left_id), int(row.team_b_right_id))))
        ct = str(row.court_type)
        win_a = 1 if str(row.winner_team) == "A" else 0
        win_b = 1 - win_a

        for pair_key, won in ((pair_a, win_a), (pair_b, win_b)):
            entry = duo_agg[pair_key]
            entry["matches_together"] += 1
            entry["wins"] += won
            entry[f"{ct}_played"] += 1
            entry[f"{ct}_won"] += won

    duo_history: Dict[Tuple[int, int], Dict[str, Any]] = {}
    for pair_key, entry in duo_agg.items():
        played = entry["matches_together"]
        duo_history[pair_key] = {
            **entry,
            "win_rate": round(entry["wins"] / played, 4) if played > 0 else 0.5,
        }

    return player_profiles, matches_df, duo_history


def train_matchup_predictor(
    db_path: Path = DEFAULT_DB_PATH,
    artifacts_dir: Path = DEFAULT_ARTIFACTS_DIR,
    random_state: int = 42,
) -> Dict[str, Any]:
    """Engineer pair matchup features, train XGBClassifier, and export artifacts."""
    player_profiles, matches_df, duo_history = _load_database_tables(db_path)

    rows: List[Dict[str, float]] = []
    targets: List[int] = []
    groups: List[int] = []

    for row in matches_df.itertuples(index=False):
        mid = int(row.id)
        al, ar = int(row.team_a_left_id), int(row.team_a_right_id)
        bl, br = int(row.team_b_left_id), int(row.team_b_right_id)
        ct = str(row.court_type)
        y_ab = 1 if str(row.winner_team) == "A" else 0

        duo_a = duo_history.get(tuple(sorted((al, ar))), {})
        duo_b = duo_history.get(tuple(sorted((bl, br))), {})

        # Orientation 1: Team A vs Team B
        feats_ab = build_feature_vector(
            player_profiles[al],
            player_profiles[ar],
            player_profiles[bl],
            player_profiles[br],
            ct,
            duo_a,
            duo_b,
        )
        rows.append(feats_ab)
        targets.append(y_ab)
        groups.append(mid)

        # Orientation 2 (symmetric mirror): Team B vs Team A
        feats_ba = build_feature_vector(
            player_profiles[bl],
            player_profiles[br],
            player_profiles[al],
            player_profiles[ar],
            ct,
            duo_b,
            duo_a,
        )
        rows.append(feats_ba)
        targets.append(1 - y_ab)
        groups.append(mid)

    X = pd.DataFrame(rows, columns=FEATURE_COLUMNS)
    y = np.array(targets, dtype=int)
    groups_arr = np.array(groups, dtype=int)

    # Match-grouped split guarantees mirrored rows never leak between train and validation
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=random_state)
    train_idx, test_idx = next(splitter.split(X, y, groups=groups_arr))

    xgb_params = dict(
        n_estimators=120,
        max_depth=3,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_lambda=2.0,
        min_child_weight=3,
        eval_metric="logloss",
        random_state=random_state,
    )

    eval_model = XGBClassifier(**xgb_params)
    eval_model.fit(X.iloc[train_idx], y[train_idx])
    y_pred = eval_model.predict(X.iloc[test_idx])
    y_prob = eval_model.predict_proba(X.iloc[test_idx])[:, 1]

    val_accuracy = round(float(accuracy_score(y[test_idx], y_pred)) * 100.0, 1)
    val_roc_auc = (
        round(float(roc_auc_score(y[test_idx], y_prob)), 4)
        if len(np.unique(y[test_idx])) > 1
        else 0.5
    )

    # Refit final production model on all available match rows
    final_model = XGBClassifier(**xgb_params)
    final_model.fit(X, y)

    raw_importances = final_model.feature_importances_.astype(float)
    total_imp = float(np.sum(raw_importances)) or 1.0
    feature_importances = {
        col: round(float(raw_importances[idx] / total_imp) * 100.0, 2)
        for idx, col in enumerate(FEATURE_COLUMNS)
    }
    ranked_importances = sorted(
        feature_importances.items(),
        key=lambda item: -item[1],
    )

    trained_at_utc = datetime.now(timezone.utc).isoformat()
    artifact_payload: Dict[str, Any] = {
        "model_version": "1.0.0",
        "trained_at_utc": trained_at_utc,
        "feature_columns": FEATURE_COLUMNS,
        "feature_labels": FEATURE_LABELS,
        "feature_importances": feature_importances,
        "model": final_model,
        "player_profiles": player_profiles,
        "duo_history": {f"{k[0]}-{k[1]}": v for k, v in duo_history.items()},
        "metrics": {
            "matches_trained": int(len(matches_df)),
            "rows_trained": int(len(X)),
            "validation_accuracy_pct": val_accuracy,
            "validation_roc_auc": val_roc_auc,
        },
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    model_path = artifacts_dir / MODEL_FILENAME
    summary_path = artifacts_dir / SUMMARY_FILENAME

    joblib.dump(artifact_payload, model_path)

    summary_payload = {
        "model_version": artifact_payload["model_version"],
        "trained_at_utc": trained_at_utc,
        "metrics": artifact_payload["metrics"],
        "feature_importances": [
            {
                "feature_key": key,
                "label": FEATURE_LABELS[key],
                "importance_pct": pct,
            }
            for key, pct in ranked_importances
        ],
    }
    summary_path.write_text(json.dumps(summary_payload, indent=2), encoding="utf-8")

    LOGGER.info("Saved XGBoost matchup predictor artifact to %s", model_path)
    LOGGER.info("Saved matchup summary to %s", summary_path)
    LOGGER.info(
        "Matches: %d (%d symmetric rows) | Val Accuracy: %.1f%% | Val ROC-AUC: %.4f",
        len(matches_df),
        len(X),
        val_accuracy,
        val_roc_auc,
    )
    LOGGER.info("Top XGBoost Feature Importances:")
    for key, pct in ranked_importances[:5]:
        LOGGER.info("  - %-24s : %5.2f%% (%s)", key, pct, FEATURE_LABELS[key])

    return summary_payload


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train XGBClassifier matchup & duo synergy predictor and export artifacts.",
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
        help="Random seed for reproducibility",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        train_matchup_predictor(
            db_path=args.db_path,
            artifacts_dir=args.artifacts_dir,
            random_state=args.seed,
        )
        return 0
    except Exception as exc:
        LOGGER.exception("Matchup predictor training failed: %s", exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())

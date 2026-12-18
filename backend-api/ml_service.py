"""ML artifact loader and inference helpers for Padel Intelligence Suite."""

from __future__ import annotations

import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

from schemas import (
    ClusterPeerSummary,
    CustomTelemetryInput,
    MatchPlayerSlot,
    MatchupFactor,
    MatchupPredictRequest,
    MatchupPredictResponse,
    PlayerClusterMetrics,
    PlayerPlaystyleResponse,
    PlaystyleArchetype,
    RacketRecommendRequest,
    RacketRecommendResponse,
    RacketSpecification,
    TeamMatchupProfile,
    TourAverageMetrics,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CLUSTERING_ARTIFACT = (
    PROJECT_ROOT / "ml-models" / "artifacts" / "playstyle_clustering.joblib"
)
DEFAULT_MATCHUP_ARTIFACT = (
    PROJECT_ROOT / "ml-models" / "artifacts" / "matchup_predictor.joblib"
)

_ARTIFACT_CACHE: Dict[str, Any] = {
    "path": None,
    "mtime": None,
    "payload": None,
}

_MATCHUP_CACHE: Dict[str, Any] = {
    "path": None,
    "mtime": None,
    "payload": None,
}


def get_clustering_artifact_path() -> Path:
    raw = os.getenv("PADEL_CLUSTERING_ARTIFACT")
    if raw:
        return Path(raw).expanduser().resolve()
    return DEFAULT_CLUSTERING_ARTIFACT


def load_clustering_artifact() -> Dict[str, Any]:
    """Load and mtime-cache the trained KMeans playstyle artifact."""
    artifact_path = get_clustering_artifact_path()
    if not artifact_path.exists():
        raise FileNotFoundError(
            f"Clustering artifact not found at {artifact_path}. "
            "Run ml-models/clustering.py first."
        )

    mtime = artifact_path.stat().st_mtime
    if (
        _ARTIFACT_CACHE["payload"] is not None
        and _ARTIFACT_CACHE["path"] == artifact_path
        and _ARTIFACT_CACHE["mtime"] == mtime
    ):
        return _ARTIFACT_CACHE["payload"]

    payload = joblib.load(artifact_path)
    _ARTIFACT_CACHE["path"] = artifact_path
    _ARTIFACT_CACHE["mtime"] = mtime
    _ARTIFACT_CACHE["payload"] = payload
    return payload


def _build_racket_spec(
    base_spec: Dict[str, Any],
    skill_level: str = "advanced",
    arm_comfort_priority: bool = False,
) -> Tuple[RacketSpecification, List[str]]:
    """Apply transparent biomechanical adjustments to base cluster racket specs."""
    spec = dict(base_spec)
    adjustments: List[str] = []

    weight_min = int(spec["weight_min_g"])
    weight_max = int(spec["weight_max_g"])
    power = int(spec["power_rating"])
    control = int(spec["control_rating"])
    maneuverability = int(spec["maneuverability_rating"])

    if skill_level == "intermediate":
        weight_min = max(345, weight_min - 5)
        weight_max = max(355, weight_max - 5)
        maneuverability = min(99, maneuverability + 4)
        control = min(99, control + 3)
        if spec["head_shape"] == "Diamond":
            spec["core_foam"] = "Medium-Soft EVA (forgiving sweet spot)"
        adjustments.append(
            "Intermediate calibration: -5 g weight range for faster swing recovery and wider sweet spot forgiveness."
        )
    elif skill_level == "pro":
        weight_min = min(375, weight_min + 3)
        weight_max = min(380, weight_max + 3)
        power = min(99, power + 3)
        adjustments.append(
            "Pro tour calibration: +3 g frame mass for higher plow-through against fast tour volleys."
        )

    if arm_comfort_priority:
        weight_min = max(345, weight_min - 5)
        weight_max = max(355, weight_max - 5)
        spec["core_foam"] = "Soft EVA / Low-Vibration Core"
        spec["surface_material"] = "Fiberglass / 3K Elastic Carbon Blend"
        maneuverability = min(99, maneuverability + 3)
        power = max(65, power - 4)
        adjustments.append(
            "Arm comfort priority: -5 g mass with Soft EVA core and elastic surface to reduce elbow shock."
        )

    spec["weight_min_g"] = weight_min
    spec["weight_max_g"] = weight_max
    spec["weight_range_g"] = f"{weight_min}-{weight_max} g"
    spec["power_rating"] = power
    spec["control_rating"] = control
    spec["maneuverability_rating"] = maneuverability

    return RacketSpecification(**spec), adjustments


def _fetch_cluster_peers(
    conn: sqlite3.Connection,
    artifact: Dict[str, Any],
    cluster_label: str,
    exclude_player_id: Optional[int] = None,
) -> List[ClusterPeerSummary]:
    """Return pro players assigned to the same KMeans cluster ordered by FIP rank."""
    player_clusters: Dict[int, Dict[str, Any]] = artifact["player_clusters"]
    matching_ids = [
        pid
        for pid, info in player_clusters.items()
        if info["playstyle_cluster"] == cluster_label and pid != exclude_player_id
    ]
    if not matching_ids:
        return []

    placeholders = ",".join("?" for _ in matching_ids)
    rows = conn.execute(
        f"""
        SELECT
            p.id, p.player_code, p.full_name, p.short_name,
            p.nationality, p.preferred_side, p.racket_brand,
            r.rank_position, r.fip_points
        FROM players p
        JOIN rankings r
            ON r.player_id = p.id
           AND r.ranking_date = (
               SELECT MAX(r2.ranking_date) FROM rankings r2 WHERE r2.player_id = p.id
           )
        WHERE p.id IN ({placeholders})
        ORDER BY r.rank_position ASC
        """,
        matching_ids,
    ).fetchall()

    peers: List[ClusterPeerSummary] = []
    for row in rows:
        pid = int(row["id"])
        cluster_info = player_clusters[pid]
        peers.append(
            ClusterPeerSummary(
                id=pid,
                player_code=str(row["player_code"]),
                full_name=str(row["full_name"]),
                short_name=str(row["short_name"]),
                nationality=str(row["nationality"]),
                preferred_side=row["preferred_side"],
                racket_brand=str(row["racket_brand"]),
                rank_position=int(row["rank_position"]),
                fip_points=int(row["fip_points"]),
                cluster_confidence_pct=float(cluster_info["cluster_confidence_pct"]),
                avg_winners=float(cluster_info["metrics"]["avg_winners"]),
                avg_smashes=float(cluster_info["metrics"]["avg_smashes"]),
                avg_unforced_errors=float(cluster_info["metrics"]["avg_unforced_errors"]),
            )
        )
    return peers


def _fetch_single_peer_summary(
    conn: sqlite3.Connection,
    artifact: Dict[str, Any],
    player_id: int,
) -> Optional[ClusterPeerSummary]:
    row = conn.execute(
        """
        SELECT
            p.id, p.player_code, p.full_name, p.short_name,
            p.nationality, p.preferred_side, p.racket_brand,
            r.rank_position, r.fip_points
        FROM players p
        JOIN rankings r
            ON r.player_id = p.id
           AND r.ranking_date = (
               SELECT MAX(r2.ranking_date) FROM rankings r2 WHERE r2.player_id = p.id
           )
        WHERE p.id = ?
        """,
        (player_id,),
    ).fetchone()
    if row is None:
        return None
    cluster_info = artifact["player_clusters"].get(player_id)
    if cluster_info is None:
        return None
    return ClusterPeerSummary(
        id=int(row["id"]),
        player_code=str(row["player_code"]),
        full_name=str(row["full_name"]),
        short_name=str(row["short_name"]),
        nationality=str(row["nationality"]),
        preferred_side=row["preferred_side"],
        racket_brand=str(row["racket_brand"]),
        rank_position=int(row["rank_position"]),
        fip_points=int(row["fip_points"]),
        cluster_confidence_pct=float(cluster_info["cluster_confidence_pct"]),
        avg_winners=float(cluster_info["metrics"]["avg_winners"]),
        avg_smashes=float(cluster_info["metrics"]["avg_smashes"]),
        avg_unforced_errors=float(cluster_info["metrics"]["avg_unforced_errors"]),
    )


def _classify_custom_telemetry(
    artifact: Dict[str, Any],
    custom: CustomTelemetryInput,
) -> Tuple[int, PlaystyleArchetype, float, PlayerClusterMetrics]:
    feature_cols: List[str] = artifact["feature_columns"]
    values_map = {
        "avg_winners": custom.avg_winners,
        "avg_unforced_errors": custom.avg_unforced_errors,
        "avg_smashes": custom.avg_smashes,
        "avg_lob_accuracy_pct": custom.avg_lob_accuracy_pct,
        "avg_defensive_saves": custom.avg_defensive_saves,
        "avg_break_points_saved": custom.avg_break_points_saved,
    }
    vec = np.array([[values_map[col] for col in feature_cols]], dtype=float)
    scaled = artifact["scaler"].transform(vec)
    cluster_id = int(artifact["kmeans"].predict(scaled)[0])
    distances = artifact["kmeans"].transform(scaled)[0]
    inv_dist = 1.0 / (distances + 1e-6)
    confidence = round(float((inv_dist[cluster_id] / np.sum(inv_dist)) * 100.0), 1)
    label: PlaystyleArchetype = artifact["cluster_label_map"][cluster_id]

    wer = (
        round(custom.avg_winners / custom.avg_unforced_errors, 2)
        if custom.avg_unforced_errors > 0
        else round(custom.avg_winners, 2)
    )
    metrics = PlayerClusterMetrics(
        matches_analyzed=0,
        avg_winners=round(custom.avg_winners, 2),
        avg_unforced_errors=round(custom.avg_unforced_errors, 2),
        avg_smashes=round(custom.avg_smashes, 2),
        avg_lob_accuracy_pct=round(custom.avg_lob_accuracy_pct, 1),
        avg_defensive_saves=round(custom.avg_defensive_saves, 2),
        avg_break_points_saved=round(custom.avg_break_points_saved, 2),
        net_win_pct=65.0,
        winner_error_ratio=wer,
    )
    return cluster_id, label, confidence, metrics


def get_player_playstyle_profile(
    conn: sqlite3.Connection,
    player_id: int,
) -> Optional[PlayerPlaystyleResponse]:
    """Return trained KMeans playstyle cluster, telemetry, and racket spec for a player."""
    artifact = load_clustering_artifact()
    player_summary = _fetch_single_peer_summary(conn, artifact, player_id)
    if player_summary is None:
        return None

    cluster_entry = artifact["player_clusters"][player_id]
    label: PlaystyleArchetype = cluster_entry["playstyle_cluster"]
    racket_spec, _ = _build_racket_spec(artifact["racket_specs"][label])
    peers = _fetch_cluster_peers(conn, artifact, label, exclude_player_id=player_id)

    return PlayerPlaystyleResponse(
        player=player_summary,
        cluster_id=int(cluster_entry["cluster_id"]),
        playstyle_cluster=label,
        cluster_confidence_pct=float(cluster_entry["cluster_confidence_pct"]),
        silhouette_score=float(artifact["silhouette_score"]),
        metrics=PlayerClusterMetrics(**cluster_entry["metrics"]),
        tour_averages=TourAverageMetrics(**artifact["tour_averages"]),
        racket_recommendation=racket_spec,
        similar_players=peers,
    )


def build_racket_recommendation(
    conn: sqlite3.Connection,
    req: RacketRecommendRequest,
) -> RacketRecommendResponse:
    """Recommend padel racket specifications from a pro player, playstyle preset, or custom stats."""
    artifact = load_clustering_artifact()
    tour_avg = TourAverageMetrics(**artifact["tour_averages"])
    label_to_id: Dict[str, int] = {
        label: int(cid) for cid, label in artifact["cluster_label_map"].items()
    }

    reference_player: Optional[ClusterPeerSummary] = None
    metrics: Optional[PlayerClusterMetrics] = None
    source_mode: str

    if req.player_id is not None:
        reference_player = _fetch_single_peer_summary(conn, artifact, req.player_id)
        if reference_player is None:
            raise LookupError(f"Player ID {req.player_id} not found in clustering model.")
        cluster_entry = artifact["player_clusters"][req.player_id]
        cluster_id = int(cluster_entry["cluster_id"])
        cluster_label: PlaystyleArchetype = cluster_entry["playstyle_cluster"]
        confidence = float(cluster_entry["cluster_confidence_pct"])
        metrics = PlayerClusterMetrics(**cluster_entry["metrics"])
        source_mode = "pro_player"
    elif req.custom_stats is not None:
        cluster_id, cluster_label, confidence, metrics = _classify_custom_telemetry(
            artifact, req.custom_stats
        )
        source_mode = "custom_telemetry"
    elif req.preferred_playstyle is not None:
        cluster_label = req.preferred_playstyle
        cluster_id = label_to_id[cluster_label]
        confidence = 100.0
        centroid = artifact["centroids_by_label"][cluster_label]
        wer = (
            round(centroid["avg_winners"] / centroid["avg_unforced_errors"], 2)
            if centroid["avg_unforced_errors"] > 0
            else centroid["avg_winners"]
        )
        metrics = PlayerClusterMetrics(
            matches_analyzed=0,
            avg_winners=centroid["avg_winners"],
            avg_unforced_errors=centroid["avg_unforced_errors"],
            avg_smashes=centroid["avg_smashes"],
            avg_lob_accuracy_pct=centroid["avg_lob_accuracy_pct"],
            avg_defensive_saves=centroid["avg_defensive_saves"],
            avg_break_points_saved=centroid["avg_break_points_saved"],
            net_win_pct=65.0,
            winner_error_ratio=wer,
        )
        source_mode = "playstyle_preset"
    else:
        raise ValueError(
            "Provide one of: player_id, preferred_playstyle, or custom_stats."
        )

    racket_spec, adjustments = _build_racket_spec(
        artifact["racket_specs"][cluster_label],
        skill_level=req.skill_level,
        arm_comfort_priority=req.arm_comfort_priority,
    )
    matched_peers = _fetch_cluster_peers(
        conn,
        artifact,
        cluster_label,
        exclude_player_id=req.player_id,
    )

    return RacketRecommendResponse(
        source_mode=source_mode,  # type: ignore[arg-type]
        cluster_id=cluster_id,
        playstyle_cluster=cluster_label,
        cluster_confidence_pct=confidence,
        silhouette_score=float(artifact["silhouette_score"]),
        racket_recommendation=racket_spec,
        applied_adjustments=adjustments,
        reference_player=reference_player,
        metrics=metrics,
        tour_averages=tour_avg,
        matched_pro_players=matched_peers,
    )


# --- Tahap 4: Matchup & Duo Synergy Predictor Inference ---


def get_matchup_artifact_path() -> Path:
    raw = os.getenv("PADEL_MATCHUP_ARTIFACT")
    if raw:
        return Path(raw).expanduser().resolve()
    return DEFAULT_MATCHUP_ARTIFACT


def load_matchup_artifact() -> Dict[str, Any]:
    """Load and mtime-cache the trained XGBClassifier matchup predictor artifact."""
    artifact_path = get_matchup_artifact_path()
    if not artifact_path.exists():
        raise FileNotFoundError(
            f"Matchup predictor artifact not found at {artifact_path}. "
            "Run ml-models/predictor.py first."
        )

    mtime = artifact_path.stat().st_mtime
    if (
        _MATCHUP_CACHE["payload"] is not None
        and _MATCHUP_CACHE["path"] == artifact_path
        and _MATCHUP_CACHE["mtime"] == mtime
    ):
        return _MATCHUP_CACHE["payload"]

    payload = joblib.load(artifact_path)
    _MATCHUP_CACHE["path"] = artifact_path
    _MATCHUP_CACHE["mtime"] = mtime
    _MATCHUP_CACHE["payload"] = payload
    return payload


def _duo_key(id1: int, id2: int) -> str:
    low, high = sorted((id1, id2))
    return f"{low}-{high}"


def _compute_duo_synergy(
    left_profile: Dict[str, Any],
    right_profile: Dict[str, Any],
    court_type: str,
    duo_stats: Dict[str, Any],
) -> float:
    score = 52.0
    if left_profile["dominant_hand"] == "right" and right_profile["dominant_hand"] == "left":
        score += 12.0
    elif left_profile["dominant_hand"] != right_profile["dominant_hand"]:
        score += 6.0

    if left_profile["preferred_side"] == "left":
        score += 5.0
    if right_profile["preferred_side"] == "right":
        score += 5.0

    roles = {left_profile["playstyle_archetype"], right_profile["playstyle_archetype"]}
    if "Aggressive Finisher" in roles and "Defensive Wall" in roles:
        score += 10.0
    elif "Aggressive Finisher" in roles and "Tactical Playmaker" in roles:
        score += 8.0
    elif len(roles) == 2:
        score += 6.0
    else:
        score += 4.0

    together = int(duo_stats.get("matches_together", 0))
    duo_win_rate = float(duo_stats.get("win_rate", 0.5))
    if together > 0:
        chemistry_weight = min(1.0, together / 8.0)
        score += (duo_win_rate - 0.5) * 20.0 * chemistry_weight + min(6.0, together * 0.75)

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


def _compute_pair_court_wr(
    left_profile: Dict[str, Any],
    right_profile: Dict[str, Any],
    court_type: str,
    duo_stats: Dict[str, Any],
) -> float:
    key_played = f"{court_type}_played"
    key_won = f"{court_type}_won"
    pair_played = int(duo_stats.get(key_played, 0))
    pair_won = int(duo_stats.get(key_won, 0))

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


def _compute_pair_wer(left_profile: Dict[str, Any], right_profile: Dict[str, Any]) -> float:
    winners = float(left_profile["avg_winners"]) + float(right_profile["avg_winners"])
    ue = float(left_profile["avg_unforced_errors"]) + float(right_profile["avg_unforced_errors"])
    return round(winners / max(1.0, ue), 3)


def _build_matchup_features(
    a_left: Dict[str, Any],
    a_right: Dict[str, Any],
    b_left: Dict[str, Any],
    b_right: Dict[str, Any],
    court_type: str,
    duo_a: Dict[str, Any],
    duo_b: Dict[str, Any],
) -> Tuple[Dict[str, float], Dict[str, float], Dict[str, float]]:
    a_fip = (float(a_left["fip_points"]) + float(a_right["fip_points"])) / 2.0
    b_fip = (float(b_left["fip_points"]) + float(b_right["fip_points"])) / 2.0
    a_wer = _compute_pair_wer(a_left, a_right)
    b_wer = _compute_pair_wer(b_left, b_right)
    a_wr = _compute_pair_court_wr(a_left, a_right, court_type, duo_a)
    b_wr = _compute_pair_court_wr(b_left, b_right, court_type, duo_b)
    a_syn = _compute_duo_synergy(a_left, a_right, court_type, duo_a)
    b_syn = _compute_duo_synergy(b_left, b_right, court_type, duo_b)
    a_smash = float(a_left["avg_smashes"]) + float(a_right["avg_smashes"])
    b_smash = float(b_left["avg_smashes"]) + float(b_right["avg_smashes"])
    a_net = (float(a_left["net_win_pct"]) + float(a_right["net_win_pct"])) / 2.0
    b_net = (float(b_left["net_win_pct"]) + float(b_right["net_win_pct"])) / 2.0

    features = {
        "fip_points_diff": round(a_fip - b_fip, 2),
        "wer_diff": round(a_wer - b_wer, 4),
        "court_win_rate_diff": round(a_wr - b_wr, 4),
        "duo_synergy_diff": round(a_syn - b_syn, 2),
        "smash_output_diff": round(a_smash - b_smash, 2),
        "net_win_pct_diff": round(a_net - b_net, 2),
        "team_a_wer": a_wer,
        "team_b_wer": b_wer,
        "is_indoor": 1.0 if court_type == "indoor" else 0.0,
    }
    team_a_summary = {
        "avg_fip_points": round(a_fip),
        "wer": a_wer,
        "court_wr_pct": round(a_wr * 100.0, 1),
        "synergy": a_syn,
        "smashes": round(a_smash, 1),
        "net_pct": round(a_net, 1),
    }
    team_b_summary = {
        "avg_fip_points": round(b_fip),
        "wer": b_wer,
        "court_wr_pct": round(b_wr * 100.0, 1),
        "synergy": b_syn,
        "smashes": round(b_smash, 1),
        "net_pct": round(b_net, 1),
    }
    return features, team_a_summary, team_b_summary


def _profile_to_slot(profile: Dict[str, Any]) -> MatchPlayerSlot:
    return MatchPlayerSlot(
        id=int(profile["id"]),
        player_code=str(profile["player_code"]),
        full_name=str(profile["full_name"]),
        short_name=str(profile["short_name"]),
        nationality=str(profile["nationality"]),
    )


def predict_matchup_outcome(
    conn: sqlite3.Connection,
    req: MatchupPredictRequest,
) -> MatchupPredictResponse:
    """Predict symmetric Team A vs Team B win probabilities and extract top 3 factors."""
    ids = [req.team_a_left, req.team_a_right, req.team_b_left, req.team_b_right]
    if len(set(ids)) != 4:
        raise ValueError("All four player IDs in a matchup prediction must be distinct.")

    artifact = load_matchup_artifact()
    profiles: Dict[int, Dict[str, Any]] = artifact["player_profiles"]
    missing = [pid for pid in ids if pid not in profiles]
    if missing:
        raise LookupError(f"Unknown player IDs in predictor artifact: {missing}")

    duo_history: Dict[str, Dict[str, Any]] = artifact["duo_history"]
    duo_a = duo_history.get(_duo_key(req.team_a_left, req.team_a_right), {})
    duo_b = duo_history.get(_duo_key(req.team_b_left, req.team_b_right), {})

    a_left = profiles[req.team_a_left]
    a_right = profiles[req.team_a_right]
    b_left = profiles[req.team_b_left]
    b_right = profiles[req.team_b_right]

    feats_ab, sum_a, sum_b = _build_matchup_features(
        a_left, a_right, b_left, b_right, req.court_type, duo_a, duo_b
    )
    feats_ba, _, _ = _build_matchup_features(
        b_left, b_right, a_left, a_right, req.court_type, duo_b, duo_a
    )

    feature_cols: List[str] = artifact["feature_columns"]
    model = artifact["model"]
    X_ab = pd.DataFrame([feats_ab], columns=feature_cols)
    X_ba = pd.DataFrame([feats_ba], columns=feature_cols)

    prob_ab = float(model.predict_proba(X_ab)[0, 1])
    prob_ba = float(model.predict_proba(X_ba)[0, 1])
    # Symmetric average guarantees swapping Team A and Team B produces exact complementary odds
    prob_a = 0.5 * (prob_ab + (1.0 - prob_ba))
    prob_a_pct = round(prob_a * 100.0, 1)
    prob_b_pct = round(100.0 - prob_a_pct, 1)
    predicted_winner = "A" if prob_a_pct >= prob_b_pct else "B"
    margin_pct = round(abs(prob_a_pct - prob_b_pct), 1)

    # Historical H2H check from live SQLite matches
    pair_a_set = {req.team_a_left, req.team_a_right}
    pair_b_set = {req.team_b_left, req.team_b_right}
    h2h_rows = conn.execute(
        """
        SELECT team_a_left_id, team_a_right_id, team_b_left_id, team_b_right_id, winner_team
        FROM matches
        """
    ).fetchall()
    h2h_total = 0
    h2h_a_wins = 0
    h2h_b_wins = 0
    for row in h2h_rows:
        r_a = {int(row["team_a_left_id"]), int(row["team_a_right_id"])}
        r_b = {int(row["team_b_left_id"]), int(row["team_b_right_id"])}
        if r_a == pair_a_set and r_b == pair_b_set:
            h2h_total += 1
            if str(row["winner_team"]) == "A":
                h2h_a_wins += 1
            else:
                h2h_b_wins += 1
        elif r_a == pair_b_set and r_b == pair_a_set:
            h2h_total += 1
            if str(row["winner_team"]) == "B":
                h2h_a_wins += 1
            else:
                h2h_b_wins += 1

    # Extract top 3 deciding directional features ranked by XGBoost importance
    importances: Dict[str, float] = artifact["feature_importances"]
    labels: Dict[str, str] = artifact["feature_labels"]
    directional_specs = [
        (
            "court_win_rate_diff",
            f"{sum_a['court_wr_pct']:.1f}%",
            f"{sum_b['court_wr_pct']:.1f}%",
            sum_a["court_wr_pct"] - sum_b["court_wr_pct"],
            "pts %",
        ),
        (
            "net_win_pct_diff",
            f"{sum_a['net_pct']:.1f}%",
            f"{sum_b['net_pct']:.1f}%",
            sum_a["net_pct"] - sum_b["net_pct"],
            "net %",
        ),
        (
            "fip_points_diff",
            f"{int(sum_a['avg_fip_points']):,} pts",
            f"{int(sum_b['avg_fip_points']):,} pts",
            float(sum_a["avg_fip_points"] - sum_b["avg_fip_points"]),
            "FIP pts",
        ),
        (
            "duo_synergy_diff",
            f"{sum_a['synergy']:.1f} / 100",
            f"{sum_b['synergy']:.1f} / 100",
            sum_a["synergy"] - sum_b["synergy"],
            "synergy",
        ),
        (
            "wer_diff",
            f"{sum_a['wer']:.2f} W/UE",
            f"{sum_b['wer']:.2f} W/UE",
            sum_a["wer"] - sum_b["wer"],
            "W/UE",
        ),
        (
            "smash_output_diff",
            f"{sum_a['smashes']:.1f} / m",
            f"{sum_b['smashes']:.1f} / m",
            sum_a["smashes"] - sum_b["smashes"],
            "smashes/m",
        ),
    ]
    directional_specs.sort(key=lambda item: -float(importances.get(item[0], 0.0)))

    top_factors: List[MatchupFactor] = []
    for f_key, val_a_str, val_b_str, delta, unit in directional_specs[:3]:
        favored = "even" if abs(delta) < 1e-4 else ("A" if delta > 0 else "B")
        leader_name = "Team A" if favored == "A" else ("Team B" if favored == "B" else "Even")
        if favored == "even":
            summary = "Teams are statistically tied on this factor."
        elif f_key == "fip_points_diff":
            summary = f"+{abs(int(round(delta))):,} {unit} edge for {leader_name}"
        elif f_key == "wer_diff":
            summary = f"+{abs(delta):.2f} {unit} edge for {leader_name}"
        else:
            summary = f"+{abs(delta):.1f} {unit} edge for {leader_name}"

        top_factors.append(
            MatchupFactor(
                feature_key=f_key,
                label=labels.get(f_key, f_key),
                importance_pct=round(float(importances.get(f_key, 0.0)), 1),
                favored_team=favored,  # type: ignore[arg-type]
                team_a_value=val_a_str,
                team_b_value=val_b_str,
                delta_summary=summary,
            )
        )

    team_a_profile = TeamMatchupProfile(
        label=f"{a_left['short_name']} / {a_right['short_name']}",
        left_player=_profile_to_slot(a_left),
        right_player=_profile_to_slot(a_right),
        avg_fip_points=int(sum_a["avg_fip_points"]),
        winner_error_ratio=float(sum_a["wer"]),
        court_win_rate_pct=float(sum_a["court_wr_pct"]),
        duo_synergy_score=float(sum_a["synergy"]),
        avg_smashes=float(sum_a["smashes"]),
        net_win_pct=float(sum_a["net_pct"]),
        duo_matches_together=int(duo_a.get("matches_together", 0)),
        win_probability_pct=prob_a_pct,
    )
    team_b_profile = TeamMatchupProfile(
        label=f"{b_left['short_name']} / {b_right['short_name']}",
        left_player=_profile_to_slot(b_left),
        right_player=_profile_to_slot(b_right),
        avg_fip_points=int(sum_b["avg_fip_points"]),
        winner_error_ratio=float(sum_b["wer"]),
        court_win_rate_pct=float(sum_b["court_wr_pct"]),
        duo_synergy_score=float(sum_b["synergy"]),
        avg_smashes=float(sum_b["smashes"]),
        net_win_pct=float(sum_b["net_pct"]),
        duo_matches_together=int(duo_b.get("matches_together", 0)),
        win_probability_pct=prob_b_pct,
    )

    metrics = artifact["metrics"]
    return MatchupPredictResponse(
        court_type=req.court_type,
        predicted_winner=predicted_winner,  # type: ignore[arg-type]
        confidence_margin_pct=margin_pct,
        team_a=team_a_profile,
        team_b=team_b_profile,
        top_factors=top_factors,
        model_accuracy_pct=float(metrics["validation_accuracy_pct"]),
        model_roc_auc=float(metrics["validation_roc_auc"]),
        matches_trained=int(metrics["matches_trained"]),
        historical_h2h_matches=h2h_total,
        historical_team_a_wins=h2h_a_wins,
        historical_team_b_wins=h2h_b_wins,
    )


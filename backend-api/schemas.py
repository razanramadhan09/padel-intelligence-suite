"""Pydantic response and domain schemas shared across the FastAPI backend.

Field names mirror SQLite columns in database/schema.sql and TypeScript interfaces
in frontend-web/src/types/padel.ts.
"""

from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

CourtType = Literal["indoor", "outdoor"]
CourtTypeFilter = Literal["all", "indoor", "outdoor"]
PreferredSide = Literal["left", "right"]
DominantHand = Literal["left", "right"]
PlaystyleArchetype = Literal["Aggressive Finisher", "Tactical Playmaker", "Defensive Wall"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["connected", "error"]
    database_path: str
    table_counts: Dict[str, int]
    timestamp_utc: str


class RankingPoint(BaseModel):
    ranking_date: str
    season: int
    rank_position: int
    fip_points: int
    points_delta: int
    tournaments_played: int


class PlayerSummary(BaseModel):
    id: int
    player_code: str
    full_name: str
    short_name: str
    nationality: str
    preferred_side: PreferredSide
    dominant_hand: DominantHand
    height_cm: int
    birth_year: int
    playstyle_archetype: PlaystyleArchetype
    racket_brand: str
    active: bool
    rank_position: int
    fip_points: int
    points_delta: int
    ranking_date: str
    tournaments_played: int
    matches_played: int
    matches_won: int
    win_rate_pct: float
    ranking_history: List[RankingPoint] = Field(default_factory=list)


class PlayersListResponse(BaseModel):
    total: int
    latest_ranking_date: Optional[str]
    players: List[PlayerSummary]


class MatchPlayerSlot(BaseModel):
    id: int
    player_code: str
    full_name: str
    short_name: str
    nationality: str


class MatchRecord(BaseModel):
    id: int
    match_code: str
    season: int
    tournament_name: str
    tournament_category: Literal["Major", "P1", "P2", "Finals"]
    round_name: Literal["R32", "R16", "QF", "SF", "Final"]
    match_date: str
    court_type: CourtType
    court_speed: Literal["fast", "medium", "slow"]
    team_a_left: MatchPlayerSlot
    team_a_right: MatchPlayerSlot
    team_b_left: MatchPlayerSlot
    team_b_right: MatchPlayerSlot
    winner_team: Literal["A", "B"]
    score: str
    sets_played: int
    duration_minutes: int


class MatchesListResponse(BaseModel):
    total: int
    court_type_filter: CourtTypeFilter
    season_filter: Optional[int]
    matches: List[MatchRecord]


class PairOption(BaseModel):
    pair_key: str
    label: str
    left_player: MatchPlayerSlot
    right_player: MatchPlayerSlot
    matches_played: int
    wins: int
    win_rate_pct: float


class PairsListResponse(BaseModel):
    total: int
    pairs: List[PairOption]


class PairAggregateStats(BaseModel):
    winners: int
    unforced_errors: int
    smashes: int
    smash_winners: int
    break_points_saved: int
    break_points_faced: int
    break_points_converted: int
    defensive_saves: int
    net_points_won: int
    net_points_total: int
    avg_winners: float
    avg_unforced_errors: float
    avg_smashes: float
    avg_break_points_saved: float
    avg_lob_accuracy_pct: float
    net_win_pct: float
    winner_error_ratio: float


class HeadToHeadMetricComparison(BaseModel):
    metric_key: Literal["winners", "unforced_errors", "smashes", "break_points_saved"]
    label: str
    pair_a_total: int
    pair_b_total: int
    pair_a_avg: float
    pair_b_avg: float
    better_direction: Literal["higher", "lower"]
    leader: Literal["A", "B", "tie"]


class HeadToHeadResponse(BaseModel):
    court_type_filter: CourtTypeFilter
    pair_a_label: str
    pair_b_label: str
    pair_a_left: MatchPlayerSlot
    pair_a_right: MatchPlayerSlot
    pair_b_left: MatchPlayerSlot
    pair_b_right: MatchPlayerSlot
    total_matches: int
    pair_a_wins: int
    pair_b_wins: int
    pair_a_win_pct: float
    pair_b_win_pct: float
    pair_a_stats: PairAggregateStats
    pair_b_stats: PairAggregateStats
    metric_comparison: List[HeadToHeadMetricComparison]
    meetings: List[MatchRecord]


# --- Tahap 3: Player Style Clustering & Racket Recommender ---

HeadShape = Literal["Diamond", "Teardrop", "Round"]
SkillLevel = Literal["intermediate", "advanced", "pro"]
RecommendSourceMode = Literal["pro_player", "playstyle_preset", "custom_telemetry"]


class PlayerClusterMetrics(BaseModel):
    matches_analyzed: int
    avg_winners: float
    avg_unforced_errors: float
    avg_smashes: float
    avg_lob_accuracy_pct: float
    avg_defensive_saves: float
    avg_break_points_saved: float
    net_win_pct: float
    winner_error_ratio: float


class TourAverageMetrics(BaseModel):
    avg_winners: float
    avg_unforced_errors: float
    avg_smashes: float
    avg_lob_accuracy_pct: float
    avg_defensive_saves: float
    avg_break_points_saved: float


class RacketSpecification(BaseModel):
    head_shape: HeadShape
    balance_point: str
    balance_category: str
    weight_min_g: int
    weight_max_g: int
    weight_range_g: str
    core_foam: str
    surface_material: str
    sweet_spot: str
    power_rating: int = Field(ge=0, le=100)
    control_rating: int = Field(ge=0, le=100)
    maneuverability_rating: int = Field(ge=0, le=100)
    tactical_summary: str
    recommended_for: str


class ClusterPeerSummary(BaseModel):
    id: int
    player_code: str
    full_name: str
    short_name: str
    nationality: str
    preferred_side: PreferredSide
    racket_brand: str
    rank_position: int
    fip_points: int
    cluster_confidence_pct: float
    avg_winners: float
    avg_smashes: float
    avg_unforced_errors: float


class PlayerPlaystyleResponse(BaseModel):
    player: ClusterPeerSummary
    cluster_id: int
    playstyle_cluster: PlaystyleArchetype
    cluster_confidence_pct: float
    silhouette_score: float
    metrics: PlayerClusterMetrics
    tour_averages: TourAverageMetrics
    racket_recommendation: RacketSpecification
    similar_players: List[ClusterPeerSummary]


class CustomTelemetryInput(BaseModel):
    avg_winners: float = Field(..., ge=0.0, le=60.0)
    avg_unforced_errors: float = Field(..., ge=0.0, le=40.0)
    avg_smashes: float = Field(..., ge=0.0, le=45.0)
    avg_lob_accuracy_pct: float = Field(..., ge=30.0, le=100.0)
    avg_defensive_saves: float = Field(..., ge=0.0, le=45.0)
    avg_break_points_saved: float = Field(..., ge=0.0, le=15.0)


class RacketRecommendRequest(BaseModel):
    player_id: Optional[int] = Field(default=None, ge=1)
    preferred_playstyle: Optional[PlaystyleArchetype] = None
    custom_stats: Optional[CustomTelemetryInput] = None
    skill_level: SkillLevel = "advanced"
    arm_comfort_priority: bool = False


class RacketRecommendResponse(BaseModel):
    source_mode: RecommendSourceMode
    cluster_id: int
    playstyle_cluster: PlaystyleArchetype
    cluster_confidence_pct: float
    silhouette_score: float
    racket_recommendation: RacketSpecification
    applied_adjustments: List[str]
    reference_player: Optional[ClusterPeerSummary] = None
    metrics: Optional[PlayerClusterMetrics] = None
    tour_averages: TourAverageMetrics
    matched_pro_players: List[ClusterPeerSummary]


# --- Tahap 4: Matchup & Duo Synergy Predictor ---


class MatchupPredictRequest(BaseModel):
    team_a_left: int = Field(..., ge=1)
    team_a_right: int = Field(..., ge=1)
    team_b_left: int = Field(..., ge=1)
    team_b_right: int = Field(..., ge=1)
    court_type: CourtType


class MatchupFactor(BaseModel):
    feature_key: str
    label: str
    importance_pct: float
    favored_team: Literal["A", "B", "even"]
    team_a_value: str
    team_b_value: str
    delta_summary: str


class TeamMatchupProfile(BaseModel):
    label: str
    left_player: MatchPlayerSlot
    right_player: MatchPlayerSlot
    avg_fip_points: int
    winner_error_ratio: float
    court_win_rate_pct: float
    duo_synergy_score: float
    avg_smashes: float
    net_win_pct: float
    duo_matches_together: int
    win_probability_pct: float


class MatchupPredictResponse(BaseModel):
    court_type: CourtType
    predicted_winner: Literal["A", "B"]
    confidence_margin_pct: float
    team_a: TeamMatchupProfile
    team_b: TeamMatchupProfile
    top_factors: List[MatchupFactor]
    model_accuracy_pct: float
    model_roc_auc: float
    matches_trained: int
    historical_h2h_matches: int
    historical_team_a_wins: int
    historical_team_b_wins: int


# --- Tahap 5: Rally & Court Heatmap Analyzer (Computer Vision) ---


class RallyAnalysisResponse(BaseModel):
    analysis_id: str
    video_filename: str
    heatmap_url: str
    heatmap_filename: str
    video_width: int
    video_height: int
    video_fps: float
    duration_seconds: float
    total_frames: int
    frames_processed: int
    player_detections: int
    ball_detections: int
    net_zone_pct: float
    baseline_zone_pct: float
    attack_net_pct: float
    transition_zone_pct: float
    deep_baseline_pct: float
    left_side_pct: float
    right_side_pct: float
    avg_players_per_frame: float
    detection_backend: str
    court_dimensions_m: str
    analyzed_at_utc: str




export type CourtType = "indoor" | "outdoor";
export type CourtTypeFilter = "all" | "indoor" | "outdoor";
export type PreferredSide = "left" | "right";
export type DominantHand = "left" | "right";
export type PlaystyleArchetype =
  | "Aggressive Finisher"
  | "Tactical Playmaker"
  | "Defensive Wall";

export interface HealthResponse {
  status: "ok" | "degraded";
  database: "connected" | "error";
  database_path: string;
  table_counts: Record<string, number>;
  timestamp_utc: string;
}

export interface RankingPoint {
  ranking_date: string;
  season: number;
  rank_position: number;
  fip_points: number;
  points_delta: number;
  tournaments_played: number;
}

export interface PlayerSummary {
  id: number;
  player_code: string;
  full_name: string;
  short_name: string;
  nationality: string;
  preferred_side: PreferredSide;
  dominant_hand: DominantHand;
  height_cm: number;
  birth_year: number;
  playstyle_archetype: PlaystyleArchetype;
  racket_brand: string;
  active: boolean;
  rank_position: number;
  fip_points: number;
  points_delta: number;
  ranking_date: string;
  tournaments_played: number;
  matches_played: number;
  matches_won: number;
  win_rate_pct: number;
  ranking_history: RankingPoint[];
}

export interface PlayersListResponse {
  total: number;
  latest_ranking_date: string | null;
  players: PlayerSummary[];
}

export interface MatchPlayerSlot {
  id: number;
  player_code: string;
  full_name: string;
  short_name: string;
  nationality: string;
}

export interface MatchRecord {
  id: number;
  match_code: string;
  season: number;
  tournament_name: string;
  tournament_category: "Major" | "P1" | "P2" | "Finals";
  round_name: "R32" | "R16" | "QF" | "SF" | "Final";
  match_date: string;
  court_type: CourtType;
  court_speed: "fast" | "medium" | "slow";
  team_a_left: MatchPlayerSlot;
  team_a_right: MatchPlayerSlot;
  team_b_left: MatchPlayerSlot;
  team_b_right: MatchPlayerSlot;
  winner_team: "A" | "B";
  score: string;
  sets_played: number;
  duration_minutes: number;
}

export interface MatchesListResponse {
  total: number;
  court_type_filter: CourtTypeFilter;
  season_filter: number | null;
  matches: MatchRecord[];
}

export interface PairOption {
  pair_key: string;
  label: string;
  left_player: MatchPlayerSlot;
  right_player: MatchPlayerSlot;
  matches_played: number;
  wins: number;
  win_rate_pct: number;
}

export interface PairsListResponse {
  total: number;
  pairs: PairOption[];
}

export interface PairAggregateStats {
  winners: number;
  unforced_errors: number;
  smashes: number;
  smash_winners: number;
  break_points_saved: number;
  break_points_faced: number;
  break_points_converted: number;
  defensive_saves: number;
  net_points_won: number;
  net_points_total: number;
  avg_winners: number;
  avg_unforced_errors: number;
  avg_smashes: number;
  avg_break_points_saved: number;
  avg_lob_accuracy_pct: number;
  net_win_pct: number;
  winner_error_ratio: number;
}

export interface HeadToHeadMetricComparison {
  metric_key: "winners" | "unforced_errors" | "smashes" | "break_points_saved";
  label: string;
  pair_a_total: number;
  pair_b_total: number;
  pair_a_avg: number;
  pair_b_avg: number;
  better_direction: "higher" | "lower";
  leader: "A" | "B" | "tie";
}

export interface HeadToHeadResponse {
  court_type_filter: CourtTypeFilter;
  pair_a_label: string;
  pair_b_label: string;
  pair_a_left: MatchPlayerSlot;
  pair_a_right: MatchPlayerSlot;
  pair_b_left: MatchPlayerSlot;
  pair_b_right: MatchPlayerSlot;
  total_matches: number;
  pair_a_wins: number;
  pair_b_wins: number;
  pair_a_win_pct: number;
  pair_b_win_pct: number;
  pair_a_stats: PairAggregateStats;
  pair_b_stats: PairAggregateStats;
  metric_comparison: HeadToHeadMetricComparison[];
  meetings: MatchRecord[];
}

export type HeadShape = "Diamond" | "Teardrop" | "Round";
export type SkillLevel = "intermediate" | "advanced" | "pro";
export type RecommendSourceMode =
  | "pro_player"
  | "playstyle_preset"
  | "custom_telemetry";

export interface PlayerClusterMetrics {
  matches_analyzed: number;
  avg_winners: number;
  avg_unforced_errors: number;
  avg_smashes: number;
  avg_lob_accuracy_pct: number;
  avg_defensive_saves: number;
  avg_break_points_saved: number;
  net_win_pct: number;
  winner_error_ratio: number;
}

export interface TourAverageMetrics {
  avg_winners: number;
  avg_unforced_errors: number;
  avg_smashes: number;
  avg_lob_accuracy_pct: number;
  avg_defensive_saves: number;
  avg_break_points_saved: number;
}

export interface RacketSpecification {
  head_shape: HeadShape;
  balance_point: string;
  balance_category: string;
  weight_min_g: number;
  weight_max_g: number;
  weight_range_g: string;
  core_foam: string;
  surface_material: string;
  sweet_spot: string;
  power_rating: number;
  control_rating: number;
  maneuverability_rating: number;
  tactical_summary: string;
  recommended_for: string;
}

export interface ClusterPeerSummary {
  id: number;
  player_code: string;
  full_name: string;
  short_name: string;
  nationality: string;
  preferred_side: PreferredSide;
  racket_brand: string;
  rank_position: number;
  fip_points: number;
  cluster_confidence_pct: number;
  avg_winners: number;
  avg_smashes: number;
  avg_unforced_errors: number;
}

export interface PlayerPlaystyleResponse {
  player: ClusterPeerSummary;
  cluster_id: number;
  playstyle_cluster: PlaystyleArchetype;
  cluster_confidence_pct: number;
  silhouette_score: number;
  metrics: PlayerClusterMetrics;
  tour_averages: TourAverageMetrics;
  racket_recommendation: RacketSpecification;
  similar_players: ClusterPeerSummary[];
}

export interface CustomTelemetryInput {
  avg_winners: number;
  avg_unforced_errors: number;
  avg_smashes: number;
  avg_lob_accuracy_pct: number;
  avg_defensive_saves: number;
  avg_break_points_saved: number;
}

export interface RacketRecommendRequest {
  player_id?: number;
  preferred_playstyle?: PlaystyleArchetype;
  custom_stats?: CustomTelemetryInput;
  skill_level?: SkillLevel;
  arm_comfort_priority?: boolean;
}

export interface RacketRecommendResponse {
  source_mode: RecommendSourceMode;
  cluster_id: number;
  playstyle_cluster: PlaystyleArchetype;
  cluster_confidence_pct: number;
  silhouette_score: number;
  racket_recommendation: RacketSpecification;
  applied_adjustments: string[];
  reference_player: ClusterPeerSummary | null;
  metrics: PlayerClusterMetrics | null;
  tour_averages: TourAverageMetrics;
  matched_pro_players: ClusterPeerSummary[];
}

export interface MatchupPredictRequest {
  team_a_left: number;
  team_a_right: number;
  team_b_left: number;
  team_b_right: number;
  court_type: CourtType;
}

export interface MatchupFactor {
  feature_key: string;
  label: string;
  importance_pct: number;
  favored_team: "A" | "B" | "even";
  team_a_value: string;
  team_b_value: string;
  delta_summary: string;
}

export interface TeamMatchupProfile {
  label: string;
  left_player: MatchPlayerSlot;
  right_player: MatchPlayerSlot;
  avg_fip_points: number;
  winner_error_ratio: number;
  court_win_rate_pct: number;
  duo_synergy_score: number;
  avg_smashes: number;
  net_win_pct: number;
  duo_matches_together: number;
  win_probability_pct: number;
}

export interface MatchupPredictResponse {
  court_type: CourtType;
  predicted_winner: "A" | "B";
  confidence_margin_pct: number;
  team_a: TeamMatchupProfile;
  team_b: TeamMatchupProfile;
  top_factors: MatchupFactor[];
  model_accuracy_pct: number;
  model_roc_auc: number;
  matches_trained: number;
  historical_h2h_matches: number;
  historical_team_a_wins: number;
  historical_team_b_wins: number;
}

export interface RallyAnalysisResponse {
  analysis_id: string;
  video_filename: string;
  heatmap_url: string;
  heatmap_filename: string;
  video_width: number;
  video_height: number;
  video_fps: number;
  duration_seconds: number;
  total_frames: number;
  frames_processed: number;
  player_detections: number;
  ball_detections: number;
  net_zone_pct: number;
  baseline_zone_pct: number;
  attack_net_pct: number;
  transition_zone_pct: number;
  deep_baseline_pct: number;
  left_side_pct: number;
  right_side_pct: number;
  avg_players_per_frame: number;
  detection_backend: string;
  court_dimensions_m: string;
  analyzed_at_utc: string;
}




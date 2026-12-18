"""FastAPI REST API gateway for Padel Intelligence Suite."""

from __future__ import annotations

import importlib.util
import os
import sqlite3
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database import PROJECT_ROOT, get_db_connection, get_db_path
from ml_service import (
    build_racket_recommendation,
    get_player_playstyle_profile,
    predict_matchup_outcome,
)
from schemas import (
    CourtType,
    HeadToHeadMetricComparison,
    HeadToHeadResponse,
    HealthResponse,
    MatchPlayerSlot,
    MatchRecord,
    MatchesListResponse,
    MatchupPredictRequest,
    MatchupPredictResponse,
    PairAggregateStats,
    PairOption,
    PairsListResponse,
    PlayerPlaystyleResponse,
    PlayerSummary,
    PlayersListResponse,
    PreferredSide,
    RacketRecommendRequest,
    RacketRecommendResponse,
    RallyAnalysisResponse,
    RankingPoint,
)

app = FastAPI(
    title="Padel Intelligence Suite API",
    version="0.5.0",
    description="REST API for Premier Padel / FIP telemetry, playstyle clustering, XGBoost matchup prediction, and YOLOv8 rally heatmap analysis.",
)

CV_OUTPUT_DIR = PROJECT_ROOT / "cv-engine" / "outputs"
CV_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/static/heatmaps", StaticFiles(directory=str(CV_OUTPUT_DIR)), name="heatmaps")

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi"}
MAX_VIDEO_BYTES = 100 * 1024 * 1024  # 100 MB safety ceiling
_CV_ANALYZER_MODULE: Optional[Any] = None


def _load_cv_analyzer() -> Any:
    global _CV_ANALYZER_MODULE
    if _CV_ANALYZER_MODULE is not None:
        return _CV_ANALYZER_MODULE

    analyzer_path = PROJECT_ROOT / "cv-engine" / "analyzer.py"
    if not analyzer_path.exists():
        raise FileNotFoundError(f"CV analyzer module not found at {analyzer_path}")

    spec = importlib.util.spec_from_file_location("padel_cv_analyzer", analyzer_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load CV analyzer from {analyzer_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules["padel_cv_analyzer"] = module
    spec.loader.exec_module(module)
    _CV_ANALYZER_MODULE = module
    return module

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "https://padel-intelligence-suite.vercel.app,http://localhost:3000,http://127.0.0.1:3000",
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_player_slots(conn: sqlite3.Connection) -> Dict[int, MatchPlayerSlot]:
    rows = conn.execute(
        """
        SELECT id, player_code, full_name, short_name, nationality
        FROM players
        """
    ).fetchall()
    return {
        int(row["id"]): MatchPlayerSlot(
            id=int(row["id"]),
            player_code=str(row["player_code"]),
            full_name=str(row["full_name"]),
            short_name=str(row["short_name"]),
            nationality=str(row["nationality"]),
        )
        for row in rows
    }


def _row_to_match_record(
    row: sqlite3.Row,
    slots: Dict[int, MatchPlayerSlot],
) -> MatchRecord:
    return MatchRecord(
        id=int(row["id"]),
        match_code=str(row["match_code"]),
        season=int(row["season"]),
        tournament_name=str(row["tournament_name"]),
        tournament_category=row["tournament_category"],
        round_name=row["round_name"],
        match_date=str(row["match_date"]),
        court_type=row["court_type"],
        court_speed=row["court_speed"],
        team_a_left=slots[int(row["team_a_left_id"])],
        team_a_right=slots[int(row["team_a_right_id"])],
        team_b_left=slots[int(row["team_b_left_id"])],
        team_b_right=slots[int(row["team_b_right_id"])],
        winner_team=row["winner_team"],
        score=str(row["score"]),
        sets_played=int(row["sets_played"]),
        duration_minutes=int(row["duration_minutes"]),
    )


def _empty_pair_stats() -> PairAggregateStats:
    return PairAggregateStats(
        winners=0,
        unforced_errors=0,
        smashes=0,
        smash_winners=0,
        break_points_saved=0,
        break_points_faced=0,
        break_points_converted=0,
        defensive_saves=0,
        net_points_won=0,
        net_points_total=0,
        avg_winners=0.0,
        avg_unforced_errors=0.0,
        avg_smashes=0.0,
        avg_break_points_saved=0.0,
        avg_lob_accuracy_pct=0.0,
        net_win_pct=0.0,
        winner_error_ratio=0.0,
    )


def _compute_pair_aggregate_stats(
    stat_rows: List[sqlite3.Row],
    match_count: int,
) -> PairAggregateStats:
    if match_count == 0 or not stat_rows:
        return _empty_pair_stats()

    winners = sum(int(r["winners"]) for r in stat_rows)
    unforced_errors = sum(int(r["unforced_errors"]) for r in stat_rows)
    smashes = sum(int(r["smashes"]) for r in stat_rows)
    smash_winners = sum(int(r["smash_winners"]) for r in stat_rows)
    bp_saved = sum(int(r["break_points_saved"]) for r in stat_rows)
    bp_faced = sum(int(r["break_points_faced"]) for r in stat_rows)
    bp_converted = sum(int(r["break_points_converted"]) for r in stat_rows)
    def_saves = sum(int(r["defensive_saves"]) for r in stat_rows)
    net_won = sum(int(r["net_points_won"]) for r in stat_rows)
    net_total = sum(int(r["net_points_total"]) for r in stat_rows)
    avg_lob = sum(float(r["lob_accuracy_pct"]) for r in stat_rows) / len(stat_rows)

    net_win_pct = (net_won / net_total * 100.0) if net_total > 0 else 0.0
    wer = (winners / unforced_errors) if unforced_errors > 0 else float(winners)

    return PairAggregateStats(
        winners=winners,
        unforced_errors=unforced_errors,
        smashes=smashes,
        smash_winners=smash_winners,
        break_points_saved=bp_saved,
        break_points_faced=bp_faced,
        break_points_converted=bp_converted,
        defensive_saves=def_saves,
        net_points_won=net_won,
        net_points_total=net_total,
        avg_winners=round(winners / match_count, 2),
        avg_unforced_errors=round(unforced_errors / match_count, 2),
        avg_smashes=round(smashes / match_count, 2),
        avg_break_points_saved=round(bp_saved / match_count, 2),
        avg_lob_accuracy_pct=round(avg_lob, 1),
        net_win_pct=round(net_win_pct, 1),
        winner_error_ratio=round(wer, 2),
    )


@app.get("/health", response_model=HealthResponse, tags=["system"])
def health_check() -> HealthResponse:
    """Verify API availability, SQLite connectivity, and table row counts."""
    db_path = get_db_path()
    timestamp = datetime.now(timezone.utc).isoformat()
    try:
        with get_db_connection() as conn:
            counts: Dict[str, int] = {}
            for table in ("players", "matches", "match_stats", "rankings"):
                row = conn.execute(f"SELECT COUNT(*) AS cnt FROM {table}").fetchone()
                counts[table] = int(row["cnt"]) if row else 0
            return HealthResponse(
                status="ok",
                database="connected",
                database_path=str(db_path),
                table_counts=counts,
                timestamp_utc=timestamp,
            )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Database health check failed: {exc}",
        ) from exc


@app.get("/players", response_model=PlayersListResponse, tags=["players"])
def list_players(
    preferred_side: Optional[PreferredSide] = Query(
        default=None,
        description="Filter players by preferred court side ('left' or 'right').",
    ),
    include_history: bool = Query(
        default=True,
        description="Include chronological FIP ranking history for trend visualizations.",
    ),
) -> PlayersListResponse:
    """Return all players ordered by latest FIP rank with career match metrics and optional trend history."""
    try:
        with get_db_connection() as conn:
            latest_date_row = conn.execute(
                "SELECT MAX(ranking_date) AS latest_date FROM rankings"
            ).fetchone()
            latest_date = (
                str(latest_date_row["latest_date"])
                if latest_date_row and latest_date_row["latest_date"]
                else None
            )

            params: List[object] = []
            where_clauses: List[str] = []
            if preferred_side is not None:
                where_clauses.append("p.preferred_side = ?")
                params.append(preferred_side)

            where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

            query = f"""
                SELECT
                    p.id,
                    p.player_code,
                    p.full_name,
                    p.short_name,
                    p.nationality,
                    p.preferred_side,
                    p.dominant_hand,
                    p.height_cm,
                    p.birth_year,
                    p.playstyle_archetype,
                    p.racket_brand,
                    p.active,
                    r.rank_position,
                    r.fip_points,
                    r.points_delta,
                    r.ranking_date,
                    r.tournaments_played,
                    COALESCE(ms_agg.matches_played, 0) AS matches_played,
                    COALESCE(ms_agg.matches_won, 0) AS matches_won
                FROM players p
                JOIN rankings r
                    ON r.player_id = p.id
                   AND r.ranking_date = (
                       SELECT MAX(r2.ranking_date)
                       FROM rankings r2
                       WHERE r2.player_id = p.id
                   )
                LEFT JOIN (
                    SELECT
                        ms.player_id,
                        COUNT(*) AS matches_played,
                        SUM(CASE WHEN ms.team_side = m.winner_team THEN 1 ELSE 0 END) AS matches_won
                    FROM match_stats ms
                    JOIN matches m ON m.id = ms.match_id
                    GROUP BY ms.player_id
                ) ms_agg ON ms_agg.player_id = p.id
                {where_sql}
                ORDER BY r.rank_position ASC, p.full_name ASC
            """
            rows = conn.execute(query, params).fetchall()

            history_by_player: Dict[int, List[RankingPoint]] = {}
            if include_history and rows:
                history_rows = conn.execute(
                    """
                    SELECT
                        player_id, ranking_date, season, rank_position,
                        fip_points, points_delta, tournaments_played
                    FROM rankings
                    ORDER BY ranking_date ASC
                    """
                ).fetchall()
                for h_row in history_rows:
                    pid = int(h_row["player_id"])
                    history_by_player.setdefault(pid, []).append(
                        RankingPoint(
                            ranking_date=str(h_row["ranking_date"]),
                            season=int(h_row["season"]),
                            rank_position=int(h_row["rank_position"]),
                            fip_points=int(h_row["fip_points"]),
                            points_delta=int(h_row["points_delta"]),
                            tournaments_played=int(h_row["tournaments_played"]),
                        )
                    )

            players: List[PlayerSummary] = []
            for row in rows:
                pid = int(row["id"])
                played = int(row["matches_played"])
                won = int(row["matches_won"])
                win_rate = round((won / played) * 100.0, 1) if played > 0 else 0.0
                players.append(
                    PlayerSummary(
                        id=pid,
                        player_code=str(row["player_code"]),
                        full_name=str(row["full_name"]),
                        short_name=str(row["short_name"]),
                        nationality=str(row["nationality"]),
                        preferred_side=row["preferred_side"],
                        dominant_hand=row["dominant_hand"],
                        height_cm=int(row["height_cm"]),
                        birth_year=int(row["birth_year"]),
                        playstyle_archetype=row["playstyle_archetype"],
                        racket_brand=str(row["racket_brand"]),
                        active=bool(row["active"]),
                        rank_position=int(row["rank_position"]),
                        fip_points=int(row["fip_points"]),
                        points_delta=int(row["points_delta"]),
                        ranking_date=str(row["ranking_date"]),
                        tournaments_played=int(row["tournaments_played"]),
                        matches_played=played,
                        matches_won=won,
                        win_rate_pct=win_rate,
                        ranking_history=history_by_player.get(pid, []) if include_history else [],
                    )
                )

            return PlayersListResponse(
                total=len(players),
                latest_ranking_date=latest_date,
                players=players,
            )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.get("/matches", response_model=MatchesListResponse, tags=["matches"])
def list_matches(
    court_type: Optional[CourtType] = Query(
        default=None,
        description="Filter matches by court condition ('indoor' or 'outdoor').",
    ),
    season: Optional[int] = Query(
        default=None,
        ge=2022,
        description="Filter matches by season year (e.g. 2024 or 2025).",
    ),
    player_id: Optional[int] = Query(
        default=None,
        ge=1,
        description="Filter matches involving a specific player ID.",
    ),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> MatchesListResponse:
    """Return chronological match history with optional court_type, season, and player filters."""
    try:
        with get_db_connection() as conn:
            slots = _load_player_slots(conn)
            where_clauses: List[str] = []
            params: List[object] = []

            if court_type is not None:
                where_clauses.append("court_type = ?")
                params.append(court_type)
            if season is not None:
                where_clauses.append("season = ?")
                params.append(season)
            if player_id is not None:
                where_clauses.append(
                    "(team_a_left_id = ? OR team_a_right_id = ? OR team_b_left_id = ? OR team_b_right_id = ?)"
                )
                params.extend([player_id, player_id, player_id, player_id])

            where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM matches {where_sql}",
                params,
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0

            rows = conn.execute(
                f"""
                SELECT *
                FROM matches
                {where_sql}
                ORDER BY match_date DESC, id DESC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()

            matches = [_row_to_match_record(r, slots) for r in rows]
            return MatchesListResponse(
                total=total,
                court_type_filter=court_type if court_type is not None else "all",
                season_filter=season,
                matches=matches,
            )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.get("/pairs", response_model=PairsListResponse, tags=["matches"])
def list_active_pairs(
    court_type: Optional[CourtType] = Query(
        default=None,
        description="Optional court condition filter for pair win totals.",
    ),
) -> PairsListResponse:
    """Return distinct historical duos ordered by matches played for Head-to-Head selection."""
    try:
        with get_db_connection() as conn:
            slots = _load_player_slots(conn)
            where_sql = "WHERE court_type = ?" if court_type is not None else ""
            params: List[object] = [court_type] if court_type is not None else []
            rows = conn.execute(
                f"""
                SELECT
                    team_a_left_id, team_a_right_id,
                    team_b_left_id, team_b_right_id,
                    winner_team
                FROM matches
                {where_sql}
                """,
                params,
            ).fetchall()

            pair_totals: Dict[Tuple[int, int], List[int]] = {}
            for row in rows:
                pair_a = (int(row["team_a_left_id"]), int(row["team_a_right_id"]))
                pair_b = (int(row["team_b_left_id"]), int(row["team_b_right_id"]))
                win_a = 1 if row["winner_team"] == "A" else 0
                win_b = 1 - win_a

                for pair, won in ((pair_a, win_a), (pair_b, win_b)):
                    entry = pair_totals.setdefault(pair, [0, 0])
                    entry[0] += 1
                    entry[1] += won

            pair_options: List[PairOption] = []
            for (left_id, right_id), (played, wins) in pair_totals.items():
                left_slot = slots[left_id]
                right_slot = slots[right_id]
                win_rate = round((wins / played) * 100.0, 1) if played > 0 else 0.0
                pair_options.append(
                    PairOption(
                        pair_key=f"{left_id}-{right_id}",
                        label=f"{left_slot.short_name} / {right_slot.short_name}",
                        left_player=left_slot,
                        right_player=right_slot,
                        matches_played=played,
                        wins=wins,
                        win_rate_pct=win_rate,
                    )
                )

            pair_options.sort(key=lambda item: (-item.matches_played, -item.wins, item.label))
            return PairsListResponse(total=len(pair_options), pairs=pair_options)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.get("/head-to-head", response_model=HeadToHeadResponse, tags=["analytics"])
def get_head_to_head(
    team_a_left_id: int = Query(..., ge=1, description="Player ID for Pair A left side (revés)."),
    team_a_right_id: int = Query(..., ge=1, description="Player ID for Pair A right side (drive)."),
    team_b_left_id: int = Query(..., ge=1, description="Player ID for Pair B left side (revés)."),
    team_b_right_id: int = Query(..., ge=1, description="Player ID for Pair B right side (drive)."),
    court_type: Optional[CourtType] = Query(
        default=None,
        description="Optional court condition filter ('indoor' or 'outdoor').",
    ),
) -> HeadToHeadResponse:
    """Compare aggregate head-to-head telemetry between two distinct pairs."""
    distinct_ids = {team_a_left_id, team_a_right_id, team_b_left_id, team_b_right_id}
    if len(distinct_ids) != 4:
        raise HTTPException(
            status_code=422,
            detail="All four player IDs in a head-to-head comparison must be distinct.",
        )

    try:
        with get_db_connection() as conn:
            slots = _load_player_slots(conn)
            missing_ids = [pid for pid in distinct_ids if pid not in slots]
            if missing_ids:
                raise HTTPException(
                    status_code=404,
                    detail=f"Unknown player IDs: {missing_ids}",
                )

            pair_a_set = {team_a_left_id, team_a_right_id}
            pair_b_set = {team_b_left_id, team_b_right_id}

            where_sql = "WHERE court_type = ?" if court_type is not None else ""
            params: List[object] = [court_type] if court_type is not None else []
            all_matches = conn.execute(
                f"SELECT * FROM matches {where_sql} ORDER BY match_date DESC, id DESC",
                params,
            ).fetchall()

            matched_rows: List[Tuple[sqlite3.Row, bool]] = []
            for m_row in all_matches:
                row_team_a = {int(m_row["team_a_left_id"]), int(m_row["team_a_right_id"])}
                row_team_b = {int(m_row["team_b_left_id"]), int(m_row["team_b_right_id"])}
                if row_team_a == pair_a_set and row_team_b == pair_b_set:
                    matched_rows.append((m_row, False))
                elif row_team_a == pair_b_set and row_team_b == pair_a_set:
                    matched_rows.append((m_row, True))

            pair_a_wins = 0
            pair_b_wins = 0
            pair_a_stat_rows: List[sqlite3.Row] = []
            pair_b_stat_rows: List[sqlite3.Row] = []
            meetings: List[MatchRecord] = []

            if matched_rows:
                match_ids = [int(m_row["id"]) for m_row, _ in matched_rows]
                placeholders = ",".join("?" for _ in match_ids)
                stat_rows = conn.execute(
                    f"SELECT * FROM match_stats WHERE match_id IN ({placeholders})",
                    match_ids,
                ).fetchall()

                stats_by_match: Dict[int, List[sqlite3.Row]] = {}
                for s_row in stat_rows:
                    stats_by_match.setdefault(int(s_row["match_id"]), []).append(s_row)

                for m_row, swapped in matched_rows:
                    meetings.append(_row_to_match_record(m_row, slots))
                    winner_team = str(m_row["winner_team"])
                    pair_a_won = (winner_team == "B") if swapped else (winner_team == "A")
                    if pair_a_won:
                        pair_a_wins += 1
                    else:
                        pair_b_wins += 1

                    for s_row in stats_by_match.get(int(m_row["id"]), []):
                        pid = int(s_row["player_id"])
                        if pid in pair_a_set:
                            pair_a_stat_rows.append(s_row)
                        elif pid in pair_b_set:
                            pair_b_stat_rows.append(s_row)

            total_matches = len(matched_rows)
            pair_a_win_pct = round((pair_a_wins / total_matches) * 100.0, 1) if total_matches > 0 else 0.0
            pair_b_win_pct = round((pair_b_wins / total_matches) * 100.0, 1) if total_matches > 0 else 0.0

            stats_a = _compute_pair_aggregate_stats(pair_a_stat_rows, total_matches)
            stats_b = _compute_pair_aggregate_stats(pair_b_stat_rows, total_matches)

            def _leader(val_a: float, val_b: float, higher_is_better: bool) -> str:
                if total_matches == 0 or val_a == val_b:
                    return "tie"
                if higher_is_better:
                    return "A" if val_a > val_b else "B"
                return "A" if val_a < val_b else "B"

            comparisons = [
                HeadToHeadMetricComparison(
                    metric_key="winners",
                    label="Winners",
                    pair_a_total=stats_a.winners,
                    pair_b_total=stats_b.winners,
                    pair_a_avg=stats_a.avg_winners,
                    pair_b_avg=stats_b.avg_winners,
                    better_direction="higher",
                    leader=_leader(stats_a.avg_winners, stats_b.avg_winners, True),
                ),
                HeadToHeadMetricComparison(
                    metric_key="unforced_errors",
                    label="Unforced Errors",
                    pair_a_total=stats_a.unforced_errors,
                    pair_b_total=stats_b.unforced_errors,
                    pair_a_avg=stats_a.avg_unforced_errors,
                    pair_b_avg=stats_b.avg_unforced_errors,
                    better_direction="lower",
                    leader=_leader(stats_a.avg_unforced_errors, stats_b.avg_unforced_errors, False),
                ),
                HeadToHeadMetricComparison(
                    metric_key="smashes",
                    label="Smashes",
                    pair_a_total=stats_a.smashes,
                    pair_b_total=stats_b.smashes,
                    pair_a_avg=stats_a.avg_smashes,
                    pair_b_avg=stats_b.avg_smashes,
                    better_direction="higher",
                    leader=_leader(stats_a.avg_smashes, stats_b.avg_smashes, True),
                ),
                HeadToHeadMetricComparison(
                    metric_key="break_points_saved",
                    label="Break Points Saved",
                    pair_a_total=stats_a.break_points_saved,
                    pair_b_total=stats_b.break_points_saved,
                    pair_a_avg=stats_a.avg_break_points_saved,
                    pair_b_avg=stats_b.avg_break_points_saved,
                    better_direction="higher",
                    leader=_leader(stats_a.avg_break_points_saved, stats_b.avg_break_points_saved, True),
                ),
            ]

            a_left = slots[team_a_left_id]
            a_right = slots[team_a_right_id]
            b_left = slots[team_b_left_id]
            b_right = slots[team_b_right_id]

            return HeadToHeadResponse(
                court_type_filter=court_type if court_type is not None else "all",
                pair_a_label=f"{a_left.short_name} / {a_right.short_name}",
                pair_b_label=f"{b_left.short_name} / {b_right.short_name}",
                pair_a_left=a_left,
                pair_a_right=a_right,
                pair_b_left=b_left,
                pair_b_right=b_right,
                total_matches=total_matches,
                pair_a_wins=pair_a_wins,
                pair_b_wins=pair_b_wins,
                pair_a_win_pct=pair_a_win_pct,
                pair_b_win_pct=pair_b_win_pct,
                pair_a_stats=stats_a,
                pair_b_stats=stats_b,
                metric_comparison=comparisons,
                meetings=meetings,
            )
    except HTTPException:
        raise
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.get(
    "/players/{player_id}/playstyle",
    response_model=PlayerPlaystyleResponse,
    tags=["ml-clustering"],
)
def get_player_playstyle(player_id: int) -> PlayerPlaystyleResponse:
    """Return trained KMeans playstyle cluster, telemetry, and racket specs for a player."""
    try:
        with get_db_connection() as conn:
            result = get_player_playstyle_profile(conn, player_id)
            if result is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Player ID {player_id} not found.",
                )
            return result
    except HTTPException:
        raise
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.post(
    "/recommend-racket",
    response_model=RacketRecommendResponse,
    tags=["ml-clustering"],
)
def recommend_racket(payload: RacketRecommendRequest) -> RacketRecommendResponse:
    """Recommend ideal padel racket specs from a pro player idol, playstyle preset, or custom telemetry."""
    if (
        payload.player_id is None
        and payload.preferred_playstyle is None
        and payload.custom_stats is None
    ):
        raise HTTPException(
            status_code=422,
            detail="Provide at least one input: player_id, preferred_playstyle, or custom_stats.",
        )

    try:
        with get_db_connection() as conn:
            return build_racket_recommendation(conn, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.post(
    "/predict-matchup",
    response_model=MatchupPredictResponse,
    tags=["ml-matchup"],
)
def predict_matchup(payload: MatchupPredictRequest) -> MatchupPredictResponse:
    """Predict win probabilities and top 3 XGBoost deciding factors for Team A vs Team B."""
    try:
        with get_db_connection() as conn:
            return predict_matchup_outcome(conn, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(status_code=500, detail=f"Database query error: {exc}") from exc


@app.post(
    "/analyze-rally",
    response_model=RallyAnalysisResponse,
    tags=["computer-vision"],
)
async def analyze_rally(
    request: Request,
    file: UploadFile = File(..., description="Short padel rally video (.mp4, .mov, or .avi)."),
) -> RallyAnalysisResponse:
    """Run YOLOv8n + homography court heatmap analysis on an uploaded rally video."""
    original_name = Path(file.filename or "rally.mp4").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=422,
            detail=f"Unsupported video format '{ext or 'unknown'}'. Upload .mp4, .mov, or .avi.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=422, detail="Uploaded video file is empty.")
    if len(raw_bytes) > MAX_VIDEO_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded video exceeds the 100 MB limit.",
        )

    temp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext, prefix="padel_rally_") as tmp:
            tmp.write(raw_bytes)
            temp_path = Path(tmp.name)

        analyzer = _load_cv_analyzer()
        result = analyzer.analyze_rally_video(
            video_path=temp_path,
            output_dir=CV_OUTPUT_DIR,
        )

        base_url = str(request.base_url).rstrip("/")
        heatmap_url = f"{base_url}/static/heatmaps/{result.heatmap_filename}"

        return RallyAnalysisResponse(
            analysis_id=result.analysis_id,
            video_filename=original_name,
            heatmap_url=heatmap_url,
            heatmap_filename=result.heatmap_filename,
            video_width=result.video_width,
            video_height=result.video_height,
            video_fps=result.video_fps,
            duration_seconds=result.duration_seconds,
            total_frames=result.total_frames,
            frames_processed=result.frames_processed,
            player_detections=result.player_detections,
            ball_detections=result.ball_detections,
            net_zone_pct=result.net_zone_pct,
            baseline_zone_pct=result.baseline_zone_pct,
            attack_net_pct=result.attack_net_pct,
            transition_zone_pct=result.transition_zone_pct,
            deep_baseline_pct=result.deep_baseline_pct,
            left_side_pct=result.left_side_pct,
            right_side_pct=result.right_side_pct,
            avg_players_per_frame=result.avg_players_per_frame,
            detection_backend=result.detection_backend,
            court_dimensions_m=result.court_dimensions_m,
            analyzed_at_utc=result.analyzed_at_utc,
        )
    except HTTPException:
        raise
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Rally analysis failed: {exc}") from exc
    finally:
        if temp_path is not None and temp_path.exists():
            try:
                temp_path.unlink()
            except OSError:
                pass


"""Data ingestion pipeline for Padel Intelligence Suite.

Initializes the local SQLite database from `database/schema.sql` and populates
either deterministic Premier Padel / FIP mock data (`--source mock`) or live
data pulled from Padel API using `PADEL_API_KEY` in `.env` (`--source api`).
"""

from __future__ import annotations

import argparse
import logging
import math
import os
import random
import re
import sqlite3
import sys
import time
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import requests
from dotenv import load_dotenv

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
LOGGER = logging.getLogger("padel_ingest")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ENV_PATH = PROJECT_ROOT / ".env"
DEFAULT_SCHEMA_PATH = PROJECT_ROOT / "database" / "schema.sql"
DEFAULT_DB_PATH = PROJECT_ROOT / "database" / "padel.db"
DEFAULT_API_BASE_URL = "https://padelapi.org/api"
PLACEHOLDER_API_KEYS = {
    "",
    "your_api_key_here",
    "your_padel_api_key_here",
    "changeme",
    "replace_me",
}


def has_valid_api_key(env_path: Path = DEFAULT_ENV_PATH) -> bool:
    """Return True when PADEL_API_KEY is present and not a placeholder."""
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=False)
    api_key = os.getenv("PADEL_API_KEY", "").strip()
    return api_key.lower() not in PLACEHOLDER_API_KEYS


@dataclass(frozen=True)
class PlayerSeed:
    player_code: str
    full_name: str
    short_name: str
    nationality: str
    preferred_side: str
    dominant_hand: str
    height_cm: int
    birth_year: int
    playstyle_archetype: str
    racket_brand: str
    base_rating: float
    indoor_delta: float
    outdoor_delta: float
    initial_fip_points: int


@dataclass(frozen=True)
class TournamentSeed:
    code: str
    season: int
    name: str
    category: str
    start_date: str
    court_type: str
    court_speed: str
    points_scale: int


PLAYERS: Tuple[PlayerSeed, ...] = (
    # Left-side (revés) players
    PlayerSeed(
        "TAPIA_A", "Agustín Tapia", "A. Tapia", "ARG", "left", "right",
        179, 1999, "Aggressive Finisher", "Nox", 96.5, 1.5, 2.0, 15400,
    ),
    PlayerSeed(
        "GALAN_A", "Alejandro Galán", "A. Galán", "ESP", "left", "right",
        186, 1996, "Aggressive Finisher", "Adidas", 94.5, 1.8, 1.6, 12800,
    ),
    PlayerSeed(
        "STUPACZUK_F", "Franco Stupaczuk", "F. Stupaczuk", "ARG", "left", "right",
        180, 1996, "Tactical Playmaker", "Siux", 89.5, 1.2, 1.0, 8900,
    ),
    PlayerSeed(
        "NAVARRO_P", "Paquito Navarro", "P. Navarro", "ESP", "left", "right",
        181, 1989, "Tactical Playmaker", "Bullpadel", 86.5, 1.4, 0.2, 6900,
    ),
    PlayerSeed(
        "NIETO_C", "Jorge Nieto", "C. Nieto", "ESP", "left", "right",
        175, 1998, "Defensive Wall", "Babolat", 86.0, 1.8, -0.4, 6500,
    ),
    PlayerSeed(
        "GARRIDO_J", "Javier Garrido", "J. Garrido", "ESP", "left", "right",
        185, 2000, "Aggressive Finisher", "Wilson", 84.5, 0.4, 2.2, 5400,
    ),
    PlayerSeed(
        "AUGSBURGER_L", "Leandro Augsburger", "L. Augsburger", "ARG", "left", "right",
        190, 2004, "Aggressive Finisher", "Siux", 83.5, 0.3, 2.6, 4600,
    ),
    PlayerSeed(
        "GONZALEZ_M", "Jerónimo González", "M. González", "ESP", "left", "right",
        180, 1997, "Defensive Wall", "Puma", 84.0, 1.6, -0.2, 5100,
    ),
    # Right-side (drive) players
    PlayerSeed(
        "COELLO_A", "Arturo Coello", "A. Coello", "ESP", "right", "left",
        190, 2002, "Aggressive Finisher", "Head", 96.5, 1.4, 2.5, 15500,
    ),
    PlayerSeed(
        "CHINGOTTO_F", "Federico Chingotto", "F. Chingotto", "ARG", "right", "right",
        170, 1997, "Defensive Wall", "Bullpadel", 93.5, 2.0, 0.4, 11900,
    ),
    PlayerSeed(
        "LEBRON_J", "Juan Lebrón", "J. Lebrón", "ESP", "right", "right",
        185, 1995, "Aggressive Finisher", "Babolat", 90.0, 1.0, 1.8, 8600,
    ),
    PlayerSeed(
        "YANGUAS_M", "Miguel Yanguas", "M. Yanguas", "ESP", "right", "right",
        189, 2002, "Tactical Playmaker", "Lok", 87.5, 1.1, 1.3, 7200,
    ),
    PlayerSeed(
        "DI_NENNO_M", "Martín Di Nenno", "M. Di Nenno", "ARG", "right", "right",
        175, 1997, "Defensive Wall", "Bullpadel", 88.0, 2.1, -0.3, 7600,
    ),
    PlayerSeed(
        "SANZ_J", "Jon Sanz", "J. Sanz", "ESP", "right", "left",
        175, 2000, "Tactical Playmaker", "Drop Shot", 85.5, 1.5, 0.5, 5900,
    ),
    PlayerSeed(
        "RUIZ_A", "Alejandro Ruiz", "A. Ruiz", "ESP", "right", "left",
        185, 1994, "Tactical Playmaker", "Adidas", 83.0, 0.6, 1.4, 4800,
    ),
    PlayerSeed(
        "BERGAMINI_L", "Lucas Bergamini", "L. Bergamini", "BRA", "right", "right",
        165, 1997, "Defensive Wall", "Bullpadel", 83.5, 1.9, -0.5, 4900,
    ),
)

TOURNAMENTS: Tuple[TournamentSeed, ...] = (
    # 2024 Season
    TournamentSeed("2024-RIY-P1", 2024, "Riyadh Season P1", "P1", "2024-02-26", "outdoor", "fast", 1000),
    TournamentSeed("2024-QAT-MAJ", 2024, "Qatar Major", "Major", "2024-03-04", "outdoor", "fast", 2000),
    TournamentSeed("2024-BRU-P2", 2024, "Brussels P2", "P2", "2024-04-22", "indoor", "medium", 500),
    TournamentSeed("2024-ITA-MAJ", 2024, "Italy Major", "Major", "2024-06-17", "outdoor", "slow", 2000),
    TournamentSeed("2024-MAD-P1", 2024, "Madrid P1", "P1", "2024-09-02", "indoor", "fast", 1000),
    TournamentSeed("2024-PAR-MAJ", 2024, "Paris Major", "Major", "2024-09-30", "outdoor", "slow", 2000),
    TournamentSeed("2024-MIL-P1", 2024, "Milan P1", "P1", "2024-12-02", "indoor", "medium", 1000),
    TournamentSeed("2024-BCN-FIN", 2024, "Barcelona Finals", "Finals", "2024-12-19", "indoor", "medium", 1500),
    # 2025 Season
    TournamentSeed("2025-RIY-P1", 2025, "Riyadh Season P1", "P1", "2025-02-10", "outdoor", "fast", 1000),
    TournamentSeed("2025-QAT-MAJ", 2025, "Qatar Major", "Major", "2025-04-14", "outdoor", "fast", 2000),
    TournamentSeed("2025-BRU-P2", 2025, "Brussels P2", "P2", "2025-04-21", "indoor", "medium", 500),
    TournamentSeed("2025-ITA-MAJ", 2025, "Italy Major", "Major", "2025-06-09", "outdoor", "slow", 2000),
    TournamentSeed("2025-MAD-P1", 2025, "Madrid P1", "P1", "2025-09-01", "indoor", "fast", 1000),
    TournamentSeed("2025-PAR-MAJ", 2025, "Paris Major", "Major", "2025-09-08", "outdoor", "slow", 2000),
    TournamentSeed("2025-DXB-P1", 2025, "Dubai P1", "P1", "2025-11-10", "indoor", "fast", 1000),
    TournamentSeed("2025-BCN-FIN", 2025, "Barcelona Finals", "Finals", "2025-12-11", "indoor", "medium", 1500),
)

# Realistic Premier Padel duo lineups by season phase (left_code, right_code)
SEASON_2024_H1_PAIRS: Tuple[Tuple[str, str], ...] = (
    ("TAPIA_A", "COELLO_A"),
    ("GALAN_A", "CHINGOTTO_F"),
    ("STUPACZUK_F", "DI_NENNO_M"),
    ("NAVARRO_P", "LEBRON_J"),
    ("GARRIDO_J", "YANGUAS_M"),
    ("NIETO_C", "SANZ_J"),
    ("GONZALEZ_M", "RUIZ_A"),
    ("AUGSBURGER_L", "BERGAMINI_L"),
)

# Keep strict left-side (revés) and right-side (drive) pairing consistency
SEASON_2024_H2_STRICT_PAIRS: Tuple[Tuple[str, str], ...] = (
    ("TAPIA_A", "COELLO_A"),
    ("GALAN_A", "CHINGOTTO_F"),
    ("STUPACZUK_F", "YANGUAS_M"),
    ("NAVARRO_P", "DI_NENNO_M"),
    ("GARRIDO_J", "LEBRON_J"),
    ("NIETO_C", "SANZ_J"),
    ("GONZALEZ_M", "BERGAMINI_L"),
    ("AUGSBURGER_L", "RUIZ_A"),
)

SEASON_2025_PAIRS: Tuple[Tuple[str, str], ...] = (
    ("TAPIA_A", "COELLO_A"),
    ("GALAN_A", "CHINGOTTO_F"),
    ("STUPACZUK_F", "LEBRON_J"),
    ("NIETO_C", "YANGUAS_M"),
    ("NAVARRO_P", "BERGAMINI_L"),
    ("GARRIDO_J", "DI_NENNO_M"),
    ("GONZALEZ_M", "SANZ_J"),
    ("AUGSBURGER_L", "RUIZ_A"),
)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _select_pairs_for_tournament(tournament: TournamentSeed) -> List[Tuple[str, str]]:
    if tournament.season == 2024:
        if tournament.start_date < "2024-08-01":
            return list(SEASON_2024_H1_PAIRS)
        return list(SEASON_2024_H2_STRICT_PAIRS)
    return list(SEASON_2025_PAIRS)


def _pair_strength(
    pair: Tuple[str, str],
    players_by_code: Dict[str, PlayerSeed],
    court_type: str,
    court_speed: str,
) -> float:
    left_p = players_by_code[pair[0]]
    right_p = players_by_code[pair[1]]
    avg_rating = (left_p.base_rating + right_p.base_rating) / 2.0

    env_bonus = 0.0
    for p in (left_p, right_p):
        env_bonus += p.indoor_delta if court_type == "indoor" else p.outdoor_delta
        if court_speed == "fast" and p.playstyle_archetype == "Aggressive Finisher":
            env_bonus += 0.9
        elif court_speed == "slow" and p.playstyle_archetype == "Defensive Wall":
            env_bonus += 1.0
        elif court_speed == "medium" and p.playstyle_archetype == "Tactical Playmaker":
            env_bonus += 0.6

    # Left + right handedness complementarity (left-handed drive player bonus)
    synergy_bonus = 1.4 if (left_p.dominant_hand == "right" and right_p.dominant_hand == "left") else 0.5
    # Role complementarity: Finisher + Wall or Finisher + Playmaker
    archetypes = {left_p.playstyle_archetype, right_p.playstyle_archetype}
    if "Aggressive Finisher" in archetypes and "Defensive Wall" in archetypes:
        synergy_bonus += 0.9
    elif "Aggressive Finisher" in archetypes and "Tactical Playmaker" in archetypes:
        synergy_bonus += 0.6

    return avg_rating + (env_bonus / 2.0) + synergy_bonus


def _generate_set_score(rng: random.Random, winner_is_a: bool, margin: float) -> Tuple[str, int, int]:
    """Generate realistic padel score string, set count, and duration in minutes."""
    three_sets_prob = _clamp(0.46 - abs(margin) * 0.025, 0.16, 0.52)
    sets_played = 3 if rng.random() < three_sets_prob else 2

    def _win_set(tight: bool) -> Tuple[int, int]:
        if tight:
            return rng.choice([(7, 6), (7, 5), (6, 4)])
        return rng.choice([(6, 2), (6, 3), (6, 4), (6, 1)])

    set_scores: List[Tuple[int, int]] = []
    if sets_played == 2:
        for _ in range(2):
            w, l = _win_set(tight=(abs(margin) < 4.0 and rng.random() < 0.55))
            set_scores.append((w, l) if winner_is_a else (l, w))
        duration = rng.randint(62, 104)
    else:
        split_first = rng.random() < 0.5
        s1_w, s1_l = _win_set(tight=True)
        s2_w, s2_l = _win_set(tight=True)
        s3_w, s3_l = _win_set(tight=(abs(margin) < 5.0))
        if split_first:
            set_scores.append((s1_w, s1_l) if winner_is_a else (s1_l, s1_w))
            set_scores.append((s2_l, s2_w) if winner_is_a else (s2_w, s2_l))
        else:
            set_scores.append((s1_l, s1_w) if winner_is_a else (s1_w, s1_l))
            set_scores.append((s2_w, s2_l) if winner_is_a else (s2_l, s2_w))
        set_scores.append((s3_w, s3_l) if winner_is_a else (s3_l, s3_w))
        duration = rng.randint(102, 158)

    score_str = " ".join(f"{a}-{b}" for a, b in set_scores)
    return score_str, sets_played, duration


def _generate_player_match_stats(
    rng: random.Random,
    player: PlayerSeed,
    is_winner: bool,
    sets_played: int,
    court_type: str,
    court_speed: str,
) -> Dict[str, float | int]:
    """Generate archetype-distinct, padel-realistic per-player match telemetry."""
    set_mult = 1.0 if sets_played == 2 else 1.42
    win_mult = 1.12 if is_winner else 0.90
    fast_mult = 1.12 if court_speed == "fast" else (0.90 if court_speed == "slow" else 1.0)
    outdoor_smash_mult = 1.08 if court_type == "outdoor" else 0.96

    archetype = player.playstyle_archetype
    if archetype == "Aggressive Finisher":
        winners = int(round(rng.gauss(21.5, 2.6) * set_mult * win_mult * fast_mult))
        unforced_errors = int(round(rng.gauss(11.8, 1.9) * set_mult * (0.90 if is_winner else 1.16)))
        smashes = int(round(rng.gauss(15.2, 2.2) * set_mult * fast_mult * outdoor_smash_mult))
        smash_rate = _clamp(rng.gauss(0.64 if is_winner else 0.56, 0.06), 0.38, 0.85)
        bp_faced = int(round(rng.gauss(3.2, 1.1) * set_mult))
        bp_save_rate = _clamp(rng.gauss(0.58 if is_winner else 0.44, 0.12), 0.15, 0.95)
        bp_converted = int(round(rng.gauss(2.4 if is_winner else 1.0, 0.8) * set_mult))
        first_serve_pct = _clamp(rng.gauss(71.5, 3.8), 58.0, 88.0)
        net_total = int(round(rng.gauss(34.0, 4.0) * set_mult))
        net_win_rate = _clamp(rng.gauss(0.70 if is_winner else 0.59, 0.05), 0.45, 0.88)
        lob_accuracy = _clamp(rng.gauss(72.0, 3.6), 58.0, 84.0)
        defensive_saves = int(round(rng.gauss(7.5, 1.6) * set_mult))
    elif archetype == "Tactical Playmaker":
        winners = int(round(rng.gauss(14.5, 2.0) * set_mult * win_mult))
        unforced_errors = int(round(rng.gauss(7.8, 1.5) * set_mult * (0.88 if is_winner else 1.14)))
        smashes = int(round(rng.gauss(8.2, 1.6) * set_mult * fast_mult))
        smash_rate = _clamp(rng.gauss(0.54 if is_winner else 0.47, 0.06), 0.30, 0.78)
        bp_faced = int(round(rng.gauss(3.6, 1.1) * set_mult))
        bp_save_rate = _clamp(rng.gauss(0.67 if is_winner else 0.52, 0.10), 0.25, 0.95)
        bp_converted = int(round(rng.gauss(2.7 if is_winner else 1.2, 0.8) * set_mult))
        first_serve_pct = _clamp(rng.gauss(77.5, 3.2), 64.0, 92.0)
        net_total = int(round(rng.gauss(29.0, 3.5) * set_mult))
        net_win_rate = _clamp(rng.gauss(0.68 if is_winner else 0.57, 0.05), 0.44, 0.86)
        lob_accuracy = _clamp(rng.gauss(81.5, 2.9), 70.0, 92.0)
        defensive_saves = int(round(rng.gauss(12.2, 1.9) * set_mult))
    else:  # Defensive Wall
        winners = int(round(rng.gauss(8.8, 1.6) * set_mult * win_mult))
        unforced_errors = int(round(rng.gauss(4.6, 1.1) * set_mult * (0.86 if is_winner else 1.15)))
        smashes = int(round(rng.gauss(3.6, 1.1) * set_mult * fast_mult))
        smash_rate = _clamp(rng.gauss(0.45 if is_winner else 0.38, 0.07), 0.20, 0.72)
        bp_faced = int(round(rng.gauss(4.4, 1.2) * set_mult))
        bp_save_rate = _clamp(rng.gauss(0.76 if is_winner else 0.62, 0.09), 0.35, 0.98)
        bp_converted = int(round(rng.gauss(1.9 if is_winner else 0.9, 0.7) * set_mult))
        first_serve_pct = _clamp(rng.gauss(83.0, 2.8), 70.0, 95.0)
        net_total = int(round(rng.gauss(22.0, 3.0) * set_mult))
        net_win_rate = _clamp(rng.gauss(0.64 if is_winner else 0.54, 0.05), 0.42, 0.84)
        lob_accuracy = _clamp(rng.gauss(89.5, 2.4), 78.0, 97.5)
        defensive_saves = int(round(rng.gauss(18.8, 2.4) * set_mult))

    winners = max(2, winners)
    unforced_errors = max(1, unforced_errors)
    smashes = max(0, smashes)
    smash_winners = min(smashes, max(0, int(round(smashes * smash_rate))))
    bp_faced = max(1, bp_faced)
    bp_saved = min(bp_faced, max(0, int(round(bp_faced * bp_save_rate))))
    bp_converted = max(0, bp_converted)
    net_total = max(8, net_total)
    net_won = min(net_total, max(0, int(round(net_total * net_win_rate))))
    defensive_saves = max(2, defensive_saves)
    total_points_won = max(
        winners + net_won // 2,
        int(round((34 if is_winner else 27) * set_mult + rng.gauss(0, 3.5))),
    )

    return {
        "winners": winners,
        "unforced_errors": unforced_errors,
        "smashes": smashes,
        "smash_winners": smash_winners,
        "break_points_saved": bp_saved,
        "break_points_faced": bp_faced,
        "break_points_converted": bp_converted,
        "first_serve_pct": round(first_serve_pct, 1),
        "net_points_won": net_won,
        "net_points_total": net_total,
        "lob_accuracy_pct": round(lob_accuracy, 1),
        "defensive_saves": defensive_saves,
        "total_points_won": total_points_won,
    }


def _simulate_match(
    rng: random.Random,
    pair_a: Tuple[str, str],
    pair_b: Tuple[str, str],
    players_by_code: Dict[str, PlayerSeed],
    tournament: TournamentSeed,
    round_name: str,
    match_date_str: str,
    match_code: str,
) -> Tuple[Dict[str, object], List[Dict[str, object]], Tuple[str, str]]:
    strength_a = _pair_strength(pair_a, players_by_code, tournament.court_type, tournament.court_speed)
    strength_b = _pair_strength(pair_b, players_by_code, tournament.court_type, tournament.court_speed)
    diff = strength_a - strength_b
    win_prob_a = 1.0 / (1.0 + math.exp(-diff / 3.4))

    winner_is_a = rng.random() < win_prob_a
    winner_team = "A" if winner_is_a else "B"
    winning_pair = pair_a if winner_is_a else pair_b

    score, sets_played, duration = _generate_set_score(rng, winner_is_a, diff)

    match_record: Dict[str, object] = {
        "match_code": match_code,
        "season": tournament.season,
        "tournament_name": tournament.name,
        "tournament_category": tournament.category,
        "round_name": round_name,
        "match_date": match_date_str,
        "court_type": tournament.court_type,
        "court_speed": tournament.court_speed,
        "team_a_left_code": pair_a[0],
        "team_a_right_code": pair_a[1],
        "team_b_left_code": pair_b[0],
        "team_b_right_code": pair_b[1],
        "winner_team": winner_team,
        "score": score,
        "sets_played": sets_played,
        "duration_minutes": duration,
    }

    stats_records: List[Dict[str, object]] = []
    for team_side, pair in (("A", pair_a), ("B", pair_b)):
        is_winner = team_side == winner_team
        for player_code in pair:
            stats = _generate_player_match_stats(
                rng=rng,
                player=players_by_code[player_code],
                is_winner=is_winner,
                sets_played=sets_played,
                court_type=tournament.court_type,
                court_speed=tournament.court_speed,
            )
            stats["player_code"] = player_code
            stats["team_side"] = team_side
            stats_records.append(stats)

    return match_record, stats_records, winning_pair


def _build_bracket_seed_order(
    pairs: Sequence[Tuple[str, str]],
    rng: random.Random,
) -> List[Tuple[str, str]]:
    """Keep top 2 seeds on opposite halves of the draw while shuffling lower seeds."""
    top_two = list(pairs[:2])
    mid_two = list(pairs[2:4])
    lower_four = list(pairs[4:8])
    rng.shuffle(mid_two)
    rng.shuffle(lower_four)
    # Bracket pairs: (Seed1 vs L1), (Seed3/4 vs L2) on top half; (Seed3/4 vs L3), (Seed2 vs L4) on bottom half
    return [
        top_two[0], lower_four[0],
        mid_two[0], lower_four[1],
        mid_two[1], lower_four[2],
        top_two[1], lower_four[3],
    ]


def _init_database(conn: sqlite3.Connection, schema_path: Path, reset: bool) -> None:
    if not schema_path.exists():
        raise FileNotFoundError(f"Schema file not found: {schema_path}")

    conn.execute("PRAGMA foreign_keys = ON;")

    if reset:
        LOGGER.info("Resetting existing tables before schema initialization...")
        conn.executescript(
            """
            PRAGMA foreign_keys = OFF;
            DROP TABLE IF EXISTS match_stats;
            DROP TABLE IF EXISTS rankings;
            DROP TABLE IF EXISTS matches;
            DROP TABLE IF EXISTS players;
            PRAGMA foreign_keys = ON;
            """
        )

    schema_sql = schema_path.read_text(encoding="utf-8")
    conn.executescript(schema_sql)
    LOGGER.info("Executed schema DDL from %s", schema_path)


def ingest_data(
    db_path: Path = DEFAULT_DB_PATH,
    schema_path: Path = DEFAULT_SCHEMA_PATH,
    reset: bool = True,
    seed: int = 42,
) -> Dict[str, int]:
    """Initialize database schema and ingest deterministic Premier Padel mock data."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    players_by_code = {p.player_code: p for p in PLAYERS}

    conn = sqlite3.connect(db_path)
    try:
        _init_database(conn, schema_path=schema_path, reset=reset)

        with conn:
            # 1. Insert players
            player_id_map: Dict[str, int] = {}
            for p in PLAYERS:
                cursor = conn.execute(
                    """
                    INSERT INTO players (
                        player_code, full_name, short_name, nationality,
                        preferred_side, dominant_hand, height_cm, birth_year,
                        playstyle_archetype, racket_brand, active
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                    """,
                    (
                        p.player_code, p.full_name, p.short_name, p.nationality,
                        p.preferred_side, p.dominant_hand, p.height_cm, p.birth_year,
                        p.playstyle_archetype, p.racket_brand,
                    ),
                )
                if cursor.lastrowid is None:
                    raise RuntimeError(f"Failed to insert player {p.player_code}")
                player_id_map[p.player_code] = int(cursor.lastrowid)

            # 2. Simulate tournaments, matches, stats, and rolling FIP rankings
            current_points: Dict[str, int] = {p.player_code: p.initial_fip_points for p in PLAYERS}
            tournaments_played: Dict[str, int] = {p.player_code: 10 for p in PLAYERS}

            # Round points fraction of tournament scale
            round_point_share = {
                "R16": 0.08,
                "QF": 0.18,
                "SF": 0.36,
                "Final_Loser": 0.60,
                "Champion": 1.00,
            }

            for t_idx, tournament in enumerate(TOURNAMENTS, start=1):
                pairs = _select_pairs_for_tournament(tournament)
                seeded_pairs = _build_bracket_seed_order(pairs, rng)
                start_dt = date.fromisoformat(tournament.start_date)

                earned_points: Dict[str, int] = {code: 0 for code in players_by_code}
                match_seq = 0

                def _persist_match(
                    pair_a: Tuple[str, str],
                    pair_b: Tuple[str, str],
                    round_name: str,
                    day_offset: int,
                ) -> Tuple[str, str]:
                    nonlocal match_seq
                    match_seq += 1
                    m_code = f"{tournament.code}-{round_name}-{match_seq:02d}"
                    m_date = (start_dt + timedelta(days=day_offset)).isoformat()
                    m_rec, s_recs, winner_pair = _simulate_match(
                        rng=rng,
                        pair_a=pair_a,
                        pair_b=pair_b,
                        players_by_code=players_by_code,
                        tournament=tournament,
                        round_name=round_name,
                        match_date_str=m_date,
                        match_code=m_code,
                    )
                    m_cursor = conn.execute(
                        """
                        INSERT INTO matches (
                            match_code, season, tournament_name, tournament_category,
                            round_name, match_date, court_type, court_speed,
                            team_a_left_id, team_a_right_id, team_b_left_id, team_b_right_id,
                            winner_team, score, sets_played, duration_minutes
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            m_rec["match_code"], m_rec["season"], m_rec["tournament_name"],
                            m_rec["tournament_category"], m_rec["round_name"], m_rec["match_date"],
                            m_rec["court_type"], m_rec["court_speed"],
                            player_id_map[str(m_rec["team_a_left_code"])],
                            player_id_map[str(m_rec["team_a_right_code"])],
                            player_id_map[str(m_rec["team_b_left_code"])],
                            player_id_map[str(m_rec["team_b_right_code"])],
                            m_rec["winner_team"], m_rec["score"],
                            m_rec["sets_played"], m_rec["duration_minutes"],
                        ),
                    )
                    if m_cursor.lastrowid is None:
                        raise RuntimeError(f"Failed to insert match {m_code}")
                    match_id = int(m_cursor.lastrowid)

                    for s in s_recs:
                        conn.execute(
                            """
                            INSERT INTO match_stats (
                                match_id, player_id, team_side,
                                winners, unforced_errors, smashes, smash_winners,
                                break_points_saved, break_points_faced, break_points_converted,
                                first_serve_pct, net_points_won, net_points_total,
                                lob_accuracy_pct, defensive_saves, total_points_won
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                match_id,
                                player_id_map[str(s["player_code"])],
                                s["team_side"],
                                s["winners"],
                                s["unforced_errors"],
                                s["smashes"],
                                s["smash_winners"],
                                s["break_points_saved"],
                                s["break_points_faced"],
                                s["break_points_converted"],
                                s["first_serve_pct"],
                                s["net_points_won"],
                                s["net_points_total"],
                                s["lob_accuracy_pct"],
                                s["defensive_saves"],
                                s["total_points_won"],
                            ),
                        )
                    return winner_pair

                # Add 2 featured R16 showcase matches for extra cross-pair depth
                r16_matchups = [
                    (seeded_pairs[0], seeded_pairs[5]),
                    (seeded_pairs[6], seeded_pairs[3]),
                ]
                for p_a, p_b in r16_matchups:
                    _persist_match(p_a, p_b, "R16", day_offset=2)

                # Quarterfinals (4 matches)
                qf_winners: List[Tuple[str, str]] = []
                for idx in range(0, 8, 2):
                    p_a = seeded_pairs[idx]
                    p_b = seeded_pairs[idx + 1]
                    win_pair = _persist_match(p_a, p_b, "QF", day_offset=4)
                    lose_pair = p_b if win_pair == p_a else p_a
                    for code in lose_pair:
                        earned_points[code] = int(round(tournament.points_scale * round_point_share["QF"]))
                    qf_winners.append(win_pair)

                # Semifinals (2 matches)
                sf_winners: List[Tuple[str, str]] = []
                for idx in range(0, 4, 2):
                    p_a = qf_winners[idx]
                    p_b = qf_winners[idx + 1]
                    win_pair = _persist_match(p_a, p_b, "SF", day_offset=5)
                    lose_pair = p_b if win_pair == p_a else p_a
                    for code in lose_pair:
                        earned_points[code] = int(round(tournament.points_scale * round_point_share["SF"]))
                    sf_winners.append(win_pair)

                # Final (1 match)
                champion = _persist_match(sf_winners[0], sf_winners[1], "Final", day_offset=6)
                runner_up = sf_winners[1] if champion == sf_winners[0] else sf_winners[0]
                for code in runner_up:
                    earned_points[code] = int(round(tournament.points_scale * round_point_share["Final_Loser"]))
                for code in champion:
                    earned_points[code] = int(round(tournament.points_scale * round_point_share["Champion"]))

                # Update rolling FIP points (defending ~82% of previous tournament slot + new points)
                ranking_date_str = (start_dt + timedelta(days=7)).isoformat()
                deltas: Dict[str, int] = {}
                for code in players_by_code:
                    prev_pts = current_points[code]
                    decay = int(round(prev_pts * 0.045))
                    new_pts = max(1800, prev_pts - decay + earned_points[code])
                    deltas[code] = new_pts - prev_pts
                    current_points[code] = new_pts
                    tournaments_played[code] = min(22, tournaments_played[code] + (1 if t_idx % 2 == 0 else 0))

                sorted_codes = sorted(
                    players_by_code.keys(),
                    key=lambda c: (-current_points[c], c),
                )
                for rank_pos, code in enumerate(sorted_codes, start=1):
                    conn.execute(
                        """
                        INSERT INTO rankings (
                            player_id, ranking_date, season, rank_position,
                            fip_points, tournaments_played, points_delta
                        ) VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            player_id_map[code],
                            ranking_date_str,
                            tournament.season,
                            rank_pos,
                            current_points[code],
                            tournaments_played[code],
                            deltas[code],
                        ),
                    )

        # Verify foreign key integrity and row counts
        fk_violations = conn.execute("PRAGMA foreign_key_check;").fetchall()
        if fk_violations:
            raise RuntimeError(f"Foreign key violations detected: {fk_violations}")

        counts: Dict[str, int] = {}
        for table in ("players", "matches", "match_stats", "rankings"):
            row = conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()
            counts[table] = int(row[0]) if row else 0

        LOGGER.info("Ingestion complete into %s", db_path)
        for table, count in counts.items():
            LOGGER.info("  - %-12s : %d rows", table, count)

        return counts
    finally:
        conn.close()


def load_api_config(env_path: Path = DEFAULT_ENV_PATH) -> Tuple[str, str, int]:
    """Load and validate Padel API configuration from `.env` and environment variables."""
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=False)

    api_key = os.getenv("PADEL_API_KEY", "").strip()
    if api_key.lower() in PLACEHOLDER_API_KEYS:
        raise ValueError(
            "PADEL_API_KEY is missing or still set to placeholder 'your_api_key_here'. "
            f"Fill a valid token in {env_path} before running with --source api."
        )

    base_url = os.getenv("PADEL_API_BASE_URL", DEFAULT_API_BASE_URL).strip().rstrip("/")
    if not base_url:
        base_url = DEFAULT_API_BASE_URL

    raw_timeout = os.getenv("PADEL_API_TIMEOUT_SECONDS", "30").strip()
    try:
        timeout_seconds = max(5, int(raw_timeout))
    except ValueError:
        timeout_seconds = 30

    return api_key, base_url, timeout_seconds


class PadelApiClient:
    """Authenticated HTTP client for pulling Premier Padel / FIP data from Padel API."""

    def __init__(self, api_key: str, base_url: str, timeout_seconds: int = 30) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.session = requests.Session()
        self.session.headers.update(
            {
                "Authorization": f"Bearer {api_key}",
                "Accept": "application/json",
                "User-Agent": "PadelIntelligenceSuite/1.0",
            }
        )

    def _get_json(self, endpoint: str, params: Optional[Dict[str, Any]] = None) -> Any:
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        for attempt in range(2):
            response = self.session.get(url, params=params, timeout=self.timeout_seconds)
            if response.status_code == 401:
                raise PermissionError(
                    "Padel API rejected PADEL_API_KEY (HTTP 401 Unauthorized). Check your token in .env."
                )
            if response.status_code == 402:
                raise PermissionError(
                    "Padel API endpoint requires a Pro subscription (HTTP 402)."
                )
            if response.status_code == 429:
                if attempt == 0:
                    retry_after = _safe_int(response.headers.get("Retry-After"), 62, 5, 120)
                    LOGGER.warning(
                        "Padel API rate limit reached (HTTP 429). Waiting %ds before retry...",
                        retry_after,
                    )
                    time.sleep(retry_after)
                    continue
                raise RuntimeError("Padel API rate limit reached (HTTP 429). Retry later.")
            response.raise_for_status()
            return response.json()
        raise RuntimeError("Padel API request failed after retry.")

    def _get_paginated(
        self,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        max_pages: int = 3,
    ) -> List[Dict[str, Any]]:
        results: List[Dict[str, Any]] = []
        query = dict(params or {})

        for page in range(1, max_pages + 1):
            query["page"] = page
            payload = self._get_json(endpoint, params=query)

            if isinstance(payload, list):
                page_items = [item for item in payload if isinstance(item, dict)]
                results.extend(page_items)
                break

            if not isinstance(payload, dict):
                break

            raw_items = payload.get("data") or payload.get("results") or payload.get("items") or []
            page_items = [item for item in raw_items if isinstance(item, dict)]
            results.extend(page_items)

            meta = payload.get("meta") if isinstance(payload.get("meta"), dict) else {}
            last_page = meta.get("last_page") or payload.get("total_pages")
            next_url = (payload.get("links") or {}).get("next") if isinstance(payload.get("links"), dict) else None
            if not page_items or (last_page is not None and page >= int(last_page)) or (
                last_page is None and not next_url
            ):
                break

        return results

    def fetch_players(self, max_pages: int = 2) -> List[Dict[str, Any]]:
        return self._get_paginated(
            "/players",
            params={
                "per_page": 50,
                "category": "men",
                "sort_by": "ranking",
                "order_by": "asc",
            },
            max_pages=max_pages,
        )

    def fetch_tournaments(self, max_pages: int = 2) -> List[Dict[str, Any]]:
        return self._get_paginated(
            "/tournaments",
            params={"per_page": 50, "status": "finished", "order_by": "desc"},
            max_pages=max_pages,
        )

    def fetch_matches(
        self,
        season: Optional[int] = None,
        max_pages: int = 3,
    ) -> List[Dict[str, Any]]:
        params: Dict[str, Any] = {
            "per_page": 50,
            "category": "men",
            "status": "finished",
            "draw": "main",
            "order_by": "desc",
        }
        if season is not None:
            params["season"] = season
        return self._get_paginated("/matches", params=params, max_pages=max_pages)

    def fetch_match_stats(self, external_match_id: Any) -> Optional[List[Dict[str, Any]]]:
        """Return list of per-player match stats, or None when plan lacks stats access (HTTP 402)."""
        try:
            payload = self._get_json(f"/matches/{external_match_id}/stats")
        except PermissionError:
            return None
        except requests.HTTPError as exc:
            if exc.response is not None and exc.response.status_code == 404:
                return []
            raise

        if isinstance(payload, list):
            return [item for item in payload if isinstance(item, dict)]
        if isinstance(payload, dict):
            items = payload.get("data") or payload.get("players") or payload.get("stats") or []
            if isinstance(items, list):
                return [item for item in items if isinstance(item, dict)]
        return []


def _normalize_side(raw: Any) -> str:
    text = str(raw or "").strip().lower()
    if any(token in text for token in ("left", "reves", "revés", "backhand")):
        return "left"
    return "right"


def _normalize_hand(raw: Any) -> str:
    text = str(raw or "").strip().lower()
    return "left" if "left" in text or "zurdo" in text else "right"


def _normalize_court_type(raw: Any) -> str:
    text = str(raw or "").strip().lower()
    return "indoor" if "indoor" in text else "outdoor"


def _normalize_court_speed(raw: Any) -> str:
    text = str(raw or "").strip().lower()
    if text in ("fast", "medium", "slow"):
        return text
    return "medium"


def _normalize_category(raw: Any) -> str:
    text = str(raw or "").strip().lower()
    if "major" in text:
        return "Major"
    if "final" in text:
        return "Finals"
    if "p2" in text:
        return "P2"
    return "P1"


def _normalize_round(raw: Any) -> str:
    text = str(raw or "").strip().upper()
    if "FINAL" in text and "SEMI" not in text and "QUARTER" not in text:
        return "Final"
    if "SF" in text or "SEMI" in text:
        return "SF"
    if "QF" in text or "QUARTER" in text:
        return "QF"
    if "16" in text:
        return "R16"
    return "R32"


def _make_short_name(full_name: str) -> str:
    parts = [p for p in full_name.strip().split() if p]
    if len(parts) <= 1:
        return full_name.strip() or "Unknown"
    return f"{parts[0][0]}. {' '.join(parts[1:])}"


def _make_player_code(full_name: str, external_id: Any) -> str:
    slug = re.sub(r"[^A-Z0-9]+", "_", full_name.upper()).strip("_")
    suffix = re.sub(r"[^A-Z0-9]+", "", str(external_id).upper())
    base = slug[:18] if slug else "PLAYER"
    return f"{base}_{suffix}" if suffix else base


def _safe_int(value: Any, default: int, low: int, high: int) -> int:
    try:
        parsed = int(round(float(value)))
    except (TypeError, ValueError):
        parsed = default
    return max(low, min(high, parsed))


def _safe_float(value: Any, default: float, low: float, high: float) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        parsed = default
    return round(max(low, min(high, parsed)), 1)


def _extract_birth_year(player_raw: Dict[str, Any]) -> int:
    raw_year = player_raw.get("birth_year")
    if raw_year is not None:
        return _safe_int(raw_year, 1998, 1970, 2010)
    raw_date = str(player_raw.get("birthdate") or player_raw.get("birth_date") or "")
    match = re.search(r"(19\d{2}|200\d|2010)", raw_date)
    if match:
        return _safe_int(match.group(1), 1998, 1970, 2010)
    return 1998


KNOWN_PRO_ARCHETYPES: Dict[str, str] = {
    "arturo coello": "Aggressive Finisher",
    "agustin tapia": "Aggressive Finisher",
    "alejandro galan": "Aggressive Finisher",
    "juan lebron": "Aggressive Finisher",
    "leo augsburger": "Aggressive Finisher",
    "leandro augsburger": "Aggressive Finisher",
    "pablo cardona": "Aggressive Finisher",
    "javier garrido": "Aggressive Finisher",
    "juan tello": "Aggressive Finisher",
    "federico chingotto": "Defensive Wall",
    "martin di nenno": "Defensive Wall",
    "jorge nieto": "Defensive Wall",
    "coki nieto": "Defensive Wall",
    "jeronimo gonzalez": "Defensive Wall",
    "momo gonzalez": "Defensive Wall",
    "lucas bergamini": "Defensive Wall",
    "eduardo alonso": "Defensive Wall",
    "franco stupaczuk": "Tactical Playmaker",
    "miguel yanguas": "Tactical Playmaker",
    "paquito navarro": "Tactical Playmaker",
    "francisco navarro": "Tactical Playmaker",
    "jon sanz": "Tactical Playmaker",
    "alex ruiz": "Tactical Playmaker",
    "alejandro ruiz": "Tactical Playmaker",
    "sanyo gutierrez": "Tactical Playmaker",
}

INDOOR_VENUE_KEYWORDS = (
    "barcelona", "madrid", "milan", "milano", "dubai", "brussels", "rotterdam",
    "malaga", "valladolid", "finland", "stockholm", "bordeaux", "genova",
    "kuwait", "finals", "indoor", "arena", "palau", "wizink", "movistar",
)


def _infer_playstyle_archetype(full_name: str, height_cm: int, dominant_hand: str, preferred_side: str) -> str:
    norm = re.sub(r"[^a-z\s]", "", full_name.lower()).strip()
    if norm in KNOWN_PRO_ARCHETYPES:
        return KNOWN_PRO_ARCHETYPES[norm]
    if height_cm >= 185 or (dominant_hand == "left" and preferred_side == "right"):
        return "Aggressive Finisher"
    if height_cm <= 176:
        return "Defensive Wall"
    return "Tactical Playmaker"


def _infer_court_type_from_tournament(raw_court_type: Any, tournament_name: str, location: str = "") -> str:
    if raw_court_type:
        return _normalize_court_type(raw_court_type)
    combined = f"{tournament_name} {location}".lower()
    if any(kw in combined for kw in INDOOR_VENUE_KEYWORDS):
        return "indoor"
    return "outdoor"


def _format_api_score(raw_score: Any) -> Tuple[str, int, int]:
    """Parse Padel API score list/string into `(score_str, sets_played, total_games)`."""
    if isinstance(raw_score, list) and raw_score:
        parts: List[str] = []
        total_games = 0
        for s in raw_score:
            if not isinstance(s, dict):
                continue
            g1_raw = str(s.get("team_1") or s.get("a") or "0")
            g2_raw = str(s.get("team_2") or s.get("b") or "0")
            parts.append(f"{g1_raw}-{g2_raw}")
            m1 = re.match(r"(\d+)", g1_raw)
            m2 = re.match(r"(\d+)", g2_raw)
            total_games += (int(m1.group(1)) if m1 else 0) + (int(m2.group(1)) if m2 else 0)
        if parts:
            sets_played = 3 if len(parts) >= 3 else 2
            return " ".join(parts), sets_played, max(12, total_games)

    score_text = str(raw_score or "6-4 6-4").strip()
    tokens = [tok for tok in score_text.split() if "-" in tok]
    sets_played = 3 if len(tokens) >= 3 else 2
    return (score_text if tokens else "6-4 6-4"), sets_played, (29 if sets_played == 3 else 19)


def _extract_tournament_id(raw_match: Dict[str, Any]) -> Optional[str]:
    connections = raw_match.get("connections")
    if isinstance(connections, dict):
        t_ref = str(connections.get("tournament") or "")
        match = re.search(r"/tournaments/(\d+)", t_ref)
        if match:
            return match.group(1)
    t_obj = raw_match.get("tournament")
    if isinstance(t_obj, dict) and t_obj.get("id") is not None:
        return str(t_obj["id"])
    return None


def ingest_from_api(
    db_path: Path = DEFAULT_DB_PATH,
    schema_path: Path = DEFAULT_SCHEMA_PATH,
    env_path: Path = DEFAULT_ENV_PATH,
    reset: bool = True,
    season: Optional[int] = None,
    max_pages: int = 3,
) -> Dict[str, int]:
    """Pull live Premier Padel / FIP data from Padel API and persist to SQLite."""
    api_key, base_url, timeout_seconds = load_api_config(env_path=env_path)
    client = PadelApiClient(api_key=api_key, base_url=base_url, timeout_seconds=timeout_seconds)

    player_pages = min(2, max_pages)
    tournament_pages = min(2, max_pages)
    match_pages = min(3, max_pages)

    LOGGER.info(
        "Fetching live data from %s (players=%dp, tournaments=%dp, matches=%dp) ...",
        base_url,
        player_pages,
        tournament_pages,
        match_pages,
    )
    api_players = client.fetch_players(max_pages=player_pages)
    api_tournaments = client.fetch_tournaments(max_pages=tournament_pages)
    api_matches = client.fetch_matches(season=season, max_pages=match_pages)
    LOGGER.info(
        "Fetched %d players, %d tournaments, and %d matches from Padel API",
        len(api_players),
        len(api_tournaments),
        len(api_matches),
    )

    tournaments_by_id: Dict[str, Dict[str, Any]] = {
        str(t.get("id")): t for t in api_tournaments if t.get("id") is not None
    }

    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    try:
        _init_database(conn, schema_path=schema_path, reset=reset)
        today_iso = date.today().isoformat()
        current_season = season or date.today().year

        ext_to_db_player: Dict[str, int] = {}
        db_player_meta: Dict[int, PlayerSeed] = {}

        def _upsert_player_record(raw: Dict[str, Any], fallback_rank: int) -> int:
            ext_id = str(raw.get("id") or raw.get("player_id") or fallback_rank)
            if ext_id in ext_to_db_player:
                return ext_to_db_player[ext_id]

            full_name = str(raw.get("name") or raw.get("full_name") or f"Player {ext_id}").strip()
            raw_short = str(raw.get("short_name") or "").strip()
            short_name = _make_short_name(full_name) if (not raw_short or " " not in raw_short) else raw_short
            player_code = _make_player_code(full_name, ext_id)
            nationality = str(
                raw.get("nationality") or raw.get("country_code") or raw.get("country") or "INT"
            ).strip().upper()[:3]
            preferred_side = _normalize_side(raw.get("side") or raw.get("preferred_side") or raw.get("position"))
            dominant_hand = _normalize_hand(raw.get("hand") or raw.get("dominant_hand"))
            height_cm = _safe_int(raw.get("height") or raw.get("height_cm"), 180, 150, 220)
            birth_year = _extract_birth_year(raw)
            racket_brand = str(raw.get("racket_brand") or raw.get("sponsor") or "Tour Spec").strip()
            archetype = _infer_playstyle_archetype(full_name, height_cm, dominant_hand, preferred_side)

            cursor = conn.execute(
                """
                INSERT OR IGNORE INTO players (
                    player_code, full_name, short_name, nationality,
                    preferred_side, dominant_hand, height_cm, birth_year,
                    playstyle_archetype, racket_brand, active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    player_code, full_name, short_name, nationality,
                    preferred_side, dominant_hand, height_cm, birth_year,
                    archetype, racket_brand,
                ),
            )
            if cursor.lastrowid:
                db_pid = int(cursor.lastrowid)
            else:
                row = conn.execute(
                    "SELECT id FROM players WHERE player_code = ?",
                    (player_code,),
                ).fetchone()
                db_pid = int(row[0])

            ext_to_db_player[ext_id] = db_pid

            rank_pos = _safe_int(raw.get("ranking") or raw.get("rank_position") or fallback_rank, fallback_rank, 1, 5000)
            fip_points = _safe_int(raw.get("points") or raw.get("fip_points"), 0, 0, 100000)
            tournaments_played = _safe_int(raw.get("tournaments_played"), 14, 0, 100)
            points_delta = _safe_int(raw.get("points_delta") or raw.get("points_diff"), 0, -50000, 50000)
            ranking_date = str(raw.get("ranking_date") or raw.get("updated_at") or today_iso)[:10]

            conn.execute(
                """
                INSERT OR REPLACE INTO rankings (
                    player_id, ranking_date, season, rank_position,
                    fip_points, tournaments_played, points_delta
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    db_pid, ranking_date, current_season, rank_pos,
                    fip_points, tournaments_played, points_delta,
                ),
            )

            db_player_meta[db_pid] = PlayerSeed(
                player_code=player_code,
                full_name=full_name,
                short_name=short_name,
                nationality=nationality,
                preferred_side=preferred_side,
                dominant_hand=dominant_hand,
                height_cm=height_cm,
                birth_year=birth_year,
                playstyle_archetype=archetype,
                racket_brand=racket_brand,
                base_rating=max(72.0, 97.0 - min(rank_pos, 100) * 0.2),
                indoor_delta=0.8,
                outdoor_delta=0.8,
                initial_fip_points=fip_points,
            )
            return db_pid

        stats_api_available = True
        stats_notice_logged = False
        stats_rng = random.Random(2026)

        with conn:
            # 1. Insert top ranked men's players from /players
            for idx, raw in enumerate(api_players, start=1):
                _upsert_player_record(raw, fallback_rank=idx)

            next_fallback_rank = len(api_players) + 1

            # 2. Insert real finished matches & per-player telemetry
            for m_idx, raw_m in enumerate(api_matches, start=1):
                ext_match_id = str(raw_m.get("id") or raw_m.get("match_id") or m_idx)
                players_block = raw_m.get("players") if isinstance(raw_m.get("players"), dict) else {}
                teams_block = raw_m.get("teams") if isinstance(raw_m.get("teams"), dict) else {}
                raw_team_a = (
                    players_block.get("team_1")
                    or raw_m.get("team_a_player_ids")
                    or teams_block.get("team_a")
                    or []
                )
                raw_team_b = (
                    players_block.get("team_2")
                    or raw_m.get("team_b_player_ids")
                    or teams_block.get("team_b")
                    or []
                )

                def _resolve_ordered_pair(raw_pair: Any) -> Optional[Tuple[int, int]]:
                    nonlocal next_fallback_rank
                    if not isinstance(raw_pair, list) or len(raw_pair) < 2:
                        return None
                    resolved: List[Tuple[int, str]] = []
                    for entry in raw_pair[:2]:
                        if isinstance(entry, dict):
                            db_pid = _upsert_player_record(entry, fallback_rank=next_fallback_rank)
                            next_fallback_rank += 1
                            side = _normalize_side(entry.get("side"))
                        else:
                            key = str(entry)
                            if key not in ext_to_db_player:
                                return None
                            db_pid = ext_to_db_player[key]
                            side = db_player_meta[db_pid].preferred_side
                        resolved.append((db_pid, side))
                    # Place left/backhand player first and right/drive player second
                    if resolved[0][1] == "right" and resolved[1][1] == "left":
                        return (resolved[1][0], resolved[0][0])
                    return (resolved[0][0], resolved[1][0])

                pair_a = _resolve_ordered_pair(raw_team_a)
                pair_b = _resolve_ordered_pair(raw_team_b)
                if pair_a is None or pair_b is None:
                    continue
                if len({pair_a[0], pair_a[1], pair_b[0], pair_b[1]}) != 4:
                    continue

                match_date = str(
                    raw_m.get("played_at")
                    or raw_m.get("date")
                    or raw_m.get("match_date")
                    or today_iso
                )[:10]
                match_season = _safe_int(
                    raw_m.get("season") or match_date[:4], current_season, 2022, 2100
                )

                t_id = _extract_tournament_id(raw_m)
                t_info = tournaments_by_id.get(t_id, {}) if t_id else {}
                tournament_name = str(
                    raw_m.get("tournament_name")
                    or t_info.get("name")
                    or (f"Premier Padel Event #{t_id}" if t_id else "Premier Padel Circuit")
                ).strip()
                category = _normalize_category(
                    raw_m.get("tournament_category") or t_info.get("level") or tournament_name
                )
                round_name = _normalize_round(raw_m.get("round_name") or raw_m.get("round"))
                court_type = _infer_court_type_from_tournament(
                    raw_m.get("court_type") or t_info.get("court_type"),
                    tournament_name=tournament_name,
                    location=str(t_info.get("location") or ""),
                )
                court_speed = "fast" if court_type == "indoor" else "medium"

                raw_winner = str(raw_m.get("winner") or raw_m.get("winner_team") or "team_1").strip().lower()
                winner_team = "B" if raw_winner in ("team_2", "b", "2") else "A"

                score, sets_played, total_games = _format_api_score(raw_m.get("score"))
                raw_duration = raw_m.get("duration") or raw_m.get("duration_minutes")
                estimated_duration = _safe_int(total_games * 4 + 14, 88, 45, 195)
                duration_minutes = (
                    _safe_int(raw_duration, estimated_duration, 35, 240)
                    if str(raw_duration).isdigit()
                    else estimated_duration
                )
                match_code = str(raw_m.get("match_code") or f"API-{match_season}-{ext_match_id}")

                m_cursor = conn.execute(
                    """
                    INSERT OR IGNORE INTO matches (
                        match_code, season, tournament_name, tournament_category,
                        round_name, match_date, court_type, court_speed,
                        team_a_left_id, team_a_right_id, team_b_left_id, team_b_right_id,
                        winner_team, score, sets_played, duration_minutes
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        match_code, match_season, tournament_name, category,
                        round_name, match_date, court_type, court_speed,
                        pair_a[0], pair_a[1], pair_b[0], pair_b[1],
                        winner_team, score, sets_played, duration_minutes,
                    ),
                )
                if not m_cursor.lastrowid:
                    continue
                db_match_id = int(m_cursor.lastrowid)

                raw_stats = raw_m.get("stats") if isinstance(raw_m.get("stats"), list) else None
                if raw_stats is None and stats_api_available:
                    fetched = client.fetch_match_stats(ext_match_id)
                    if fetched is None:
                        stats_api_available = False
                        if not stats_notice_logged:
                            LOGGER.warning(
                                "Padel API /stats requires Pro subscription (HTTP 402). "
                                "Deriving score-calibrated match_stats for ML & H2H compatibility."
                            )
                            stats_notice_logged = True
                    else:
                        raw_stats = fetched

                if raw_stats:
                    for s_raw in raw_stats:
                        ext_pid = str(s_raw.get("player_id") or "")
                        if ext_pid not in ext_to_db_player:
                            continue
                        db_pid = ext_to_db_player[ext_pid]
                        if db_pid in pair_a:
                            team_side = "A"
                        elif db_pid in pair_b:
                            team_side = "B"
                        else:
                            continue

                        smashes = _safe_int(s_raw.get("smashes"), 0, 0, 200)
                        smash_winners = _safe_int(s_raw.get("smash_winners"), 0, 0, smashes)
                        bp_faced = _safe_int(s_raw.get("break_points_faced"), 0, 0, 100)
                        bp_saved = _safe_int(s_raw.get("break_points_saved"), 0, 0, bp_faced)
                        net_total = _safe_int(s_raw.get("net_points_total"), 0, 0, 300)
                        net_won = _safe_int(s_raw.get("net_points_won"), 0, 0, net_total)

                        conn.execute(
                            """
                            INSERT OR IGNORE INTO match_stats (
                                match_id, player_id, team_side,
                                winners, unforced_errors, smashes, smash_winners,
                                break_points_saved, break_points_faced, break_points_converted,
                                first_serve_pct, net_points_won, net_points_total,
                                lob_accuracy_pct, defensive_saves, total_points_won
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                db_match_id, db_pid, team_side,
                                _safe_int(s_raw.get("winners"), 0, 0, 200),
                                _safe_int(s_raw.get("unforced_errors"), 0, 0, 200),
                                smashes, smash_winners, bp_saved, bp_faced,
                                _safe_int(s_raw.get("break_points_converted"), 0, 0, 100),
                                _safe_float(s_raw.get("first_serve_pct"), 75.0, 0.0, 100.0),
                                net_won, net_total,
                                _safe_float(s_raw.get("lob_accuracy_pct"), 80.0, 0.0, 100.0),
                                _safe_int(s_raw.get("defensive_saves"), 0, 0, 200),
                                _safe_int(s_raw.get("total_points_won"), 0, 0, 400),
                            ),
                        )
                else:
                    # Free-tier fallback: score-calibrated telemetry preserving archetype & real outcome
                    for team_side, pair in (("A", pair_a), ("B", pair_b)):
                        is_winner = team_side == winner_team
                        for db_pid in pair:
                            p_meta = db_player_meta[db_pid]
                            s = _generate_player_match_stats(
                                rng=stats_rng,
                                player=p_meta,
                                is_winner=is_winner,
                                sets_played=sets_played,
                                court_type=court_type,
                                court_speed=court_speed,
                            )
                            conn.execute(
                                """
                                INSERT OR IGNORE INTO match_stats (
                                    match_id, player_id, team_side,
                                    winners, unforced_errors, smashes, smash_winners,
                                    break_points_saved, break_points_faced, break_points_converted,
                                    first_serve_pct, net_points_won, net_points_total,
                                    lob_accuracy_pct, defensive_saves, total_points_won
                                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                """,
                                (
                                    db_match_id, db_pid, team_side,
                                    s["winners"], s["unforced_errors"], s["smashes"], s["smash_winners"],
                                    s["break_points_saved"], s["break_points_faced"], s["break_points_converted"],
                                    s["first_serve_pct"], s["net_points_won"], s["net_points_total"],
                                    s["lob_accuracy_pct"], s["defensive_saves"], s["total_points_won"],
                                ),
                            )

        fk_violations = conn.execute("PRAGMA foreign_key_check;").fetchall()
        if fk_violations:
            raise RuntimeError(f"Foreign key violations detected: {fk_violations}")

        counts: Dict[str, int] = {}
        for table in ("players", "matches", "match_stats", "rankings"):
            row = conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()
            counts[table] = int(row[0]) if row else 0

        LOGGER.info("Live API ingestion complete into %s", db_path)
        for table, count in counts.items():
            LOGGER.info("  - %-12s : %d rows", table, count)

        return counts
    finally:
        conn.close()


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Initialize SQLite schema and ingest Premier Padel live API or mock data.",
    )
    parser.add_argument(
        "--source",
        choices=("auto", "api", "mock"),
        default="auto",
        help="Data source: 'auto' (force live API refresh when PADEL_API_KEY is valid, else mock), 'api', or 'mock'.",
    )
    parser.add_argument(
        "--env-file",
        type=Path,
        default=DEFAULT_ENV_PATH,
        help=f"Path to .env file containing PADEL_API_KEY (default: {DEFAULT_ENV_PATH})",
    )
    parser.add_argument(
        "--db-path",
        type=Path,
        default=DEFAULT_DB_PATH,
        help=f"Target SQLite database file (default: {DEFAULT_DB_PATH})",
    )
    parser.add_argument(
        "--schema-path",
        type=Path,
        default=DEFAULT_SCHEMA_PATH,
        help=f"SQL DDL schema file (default: {DEFAULT_SCHEMA_PATH})",
    )
    parser.add_argument(
        "--no-reset",
        action="store_true",
        help="Do not drop existing tables before running schema.sql",
    )
    parser.add_argument(
        "--season",
        type=int,
        default=None,
        help="Optional season year filter when running with --source api",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        default=5,
        help="Maximum paginated pages per endpoint when running with --source api",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Deterministic random seed for mock data generation",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        use_live_api = args.source == "api" or (
            args.source == "auto" and has_valid_api_key(args.env_file)
        )
        if use_live_api:
            # Always overwrite any previous mock database when pulling live Padel API data.
            LOGGER.info("Valid PADEL_API_KEY detected; forcing clean live Padel API refresh.")
            ingest_from_api(
                db_path=args.db_path,
                schema_path=args.schema_path,
                env_path=args.env_file,
                reset=True,
                season=args.season,
                max_pages=args.max_pages,
            )
        else:
            ingest_data(
                db_path=args.db_path,
                schema_path=args.schema_path,
                reset=not args.no_reset,
                seed=args.seed,
            )
        return 0
    except Exception as exc:
        LOGGER.exception("Ingestion failed: %s", exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())

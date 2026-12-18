-- Padel Intelligence Suite - Relational Database Schema (SQLite / PostgreSQL compatible DDL)
-- Enforce referential integrity in SQLite connections.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    nationality TEXT NOT NULL,
    preferred_side TEXT NOT NULL CHECK (preferred_side IN ('left', 'right')),
    dominant_hand TEXT NOT NULL CHECK (dominant_hand IN ('right', 'left')),
    height_cm INTEGER NOT NULL CHECK (height_cm BETWEEN 150 AND 220),
    birth_year INTEGER NOT NULL CHECK (birth_year BETWEEN 1970 AND 2010),
    playstyle_archetype TEXT NOT NULL CHECK (
        playstyle_archetype IN ('Aggressive Finisher', 'Tactical Playmaker', 'Defensive Wall')
    ),
    racket_brand TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_code TEXT NOT NULL UNIQUE,
    season INTEGER NOT NULL CHECK (season >= 2022),
    tournament_name TEXT NOT NULL,
    tournament_category TEXT NOT NULL CHECK (
        tournament_category IN ('Major', 'P1', 'P2', 'Finals')
    ),
    round_name TEXT NOT NULL CHECK (
        round_name IN ('R32', 'R16', 'QF', 'SF', 'Final')
    ),
    match_date TEXT NOT NULL,
    court_type TEXT NOT NULL CHECK (court_type IN ('indoor', 'outdoor')),
    court_speed TEXT NOT NULL CHECK (court_speed IN ('fast', 'medium', 'slow')),
    team_a_left_id INTEGER NOT NULL,
    team_a_right_id INTEGER NOT NULL,
    team_b_left_id INTEGER NOT NULL,
    team_b_right_id INTEGER NOT NULL,
    winner_team TEXT NOT NULL CHECK (winner_team IN ('A', 'B')),
    score TEXT NOT NULL,
    sets_played INTEGER NOT NULL CHECK (sets_played IN (2, 3)),
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 35 AND 240),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (team_a_left_id) REFERENCES players(id) ON DELETE RESTRICT,
    FOREIGN KEY (team_a_right_id) REFERENCES players(id) ON DELETE RESTRICT,
    FOREIGN KEY (team_b_left_id) REFERENCES players(id) ON DELETE RESTRICT,
    FOREIGN KEY (team_b_right_id) REFERENCES players(id) ON DELETE RESTRICT,
    CHECK (team_a_left_id <> team_a_right_id),
    CHECK (team_b_left_id <> team_b_right_id),
    CHECK (team_a_left_id <> team_b_left_id AND team_a_left_id <> team_b_right_id),
    CHECK (team_a_right_id <> team_b_left_id AND team_a_right_id <> team_b_right_id)
);

CREATE TABLE IF NOT EXISTS match_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER NOT NULL,
    player_id INTEGER NOT NULL,
    team_side TEXT NOT NULL CHECK (team_side IN ('A', 'B')),
    winners INTEGER NOT NULL CHECK (winners >= 0),
    unforced_errors INTEGER NOT NULL CHECK (unforced_errors >= 0),
    smashes INTEGER NOT NULL CHECK (smashes >= 0),
    smash_winners INTEGER NOT NULL CHECK (smash_winners >= 0 AND smash_winners <= smashes),
    break_points_saved INTEGER NOT NULL CHECK (break_points_saved >= 0),
    break_points_faced INTEGER NOT NULL CHECK (break_points_faced >= break_points_saved),
    break_points_converted INTEGER NOT NULL CHECK (break_points_converted >= 0),
    first_serve_pct REAL NOT NULL CHECK (first_serve_pct BETWEEN 0.0 AND 100.0),
    net_points_won INTEGER NOT NULL CHECK (net_points_won >= 0),
    net_points_total INTEGER NOT NULL CHECK (net_points_total >= net_points_won),
    lob_accuracy_pct REAL NOT NULL CHECK (lob_accuracy_pct BETWEEN 0.0 AND 100.0),
    defensive_saves INTEGER NOT NULL CHECK (defensive_saves >= 0),
    total_points_won INTEGER NOT NULL CHECK (total_points_won >= 0),
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT,
    UNIQUE (match_id, player_id)
);

CREATE TABLE IF NOT EXISTS rankings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    ranking_date TEXT NOT NULL,
    season INTEGER NOT NULL CHECK (season >= 2022),
    rank_position INTEGER NOT NULL CHECK (rank_position >= 1),
    fip_points INTEGER NOT NULL CHECK (fip_points >= 0),
    tournaments_played INTEGER NOT NULL CHECK (tournaments_played >= 0),
    points_delta INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
    UNIQUE (player_id, ranking_date)
);

CREATE INDEX IF NOT EXISTS idx_matches_court_type ON matches(court_type);
CREATE INDEX IF NOT EXISTS idx_matches_season_date ON matches(season, match_date);
CREATE INDEX IF NOT EXISTS idx_matches_team_a ON matches(team_a_left_id, team_a_right_id);
CREATE INDEX IF NOT EXISTS idx_matches_team_b ON matches(team_b_left_id, team_b_right_id);
CREATE INDEX IF NOT EXISTS idx_match_stats_player_id ON match_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_match_stats_match_id ON match_stats(match_id);
CREATE INDEX IF NOT EXISTS idx_rankings_player_date ON rankings(player_id, ranking_date);
CREATE INDEX IF NOT EXISTS idx_rankings_date_position ON rankings(ranking_date, rank_position);

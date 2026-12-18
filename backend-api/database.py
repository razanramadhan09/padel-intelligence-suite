"""Database connection and query utilities for the Padel Intelligence FastAPI backend."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "database" / "padel.db"


def get_db_path() -> Path:
    """Resolve the SQLite database path from PADEL_DB_PATH or default workspace location."""
    raw_path = os.getenv("PADEL_DB_PATH")
    if raw_path:
        return Path(raw_path).expanduser().resolve()
    return DEFAULT_DB_PATH


@contextmanager
def get_db_connection() -> Iterator[sqlite3.Connection]:
    """Yield a read/write SQLite connection with Row factory and foreign keys enabled."""
    db_path = get_db_path()
    if not db_path.exists():
        raise FileNotFoundError(
            f"Database file not found at {db_path}. Run data-pipeline/ingest.py first."
        )

    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        yield conn
    finally:
        conn.close()

"""SQLite database connection, initialization, and CRUD helpers for Hackathon Copilot."""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from typing import Any, Iterator

DEFAULT_DB_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "hackathon_copilot.db"
)


def get_db_path() -> str:
    """Return the configured SQLite database file path."""
    return os.environ.get("DATABASE_PATH", DEFAULT_DB_PATH)


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with Row factory and automatic cleanup."""
    conn = sqlite3.connect(get_db_path(), timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create the plans table if it does not already exist."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS plans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                idea TEXT NOT NULL,
                response_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


def save_plan(idea: str, response_json: str | dict[str, Any]) -> int:
    """Persist a generated plan and return its new row ID."""
    payload = (
        response_json
        if isinstance(response_json, str)
        else json.dumps(response_json, ensure_ascii=False)
    )
    with get_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO plans (idea, response_json) VALUES (?, ?)",
            (idea, payload),
        )
        return int(cursor.lastrowid)


def get_history(limit: int = 10) -> list[dict[str, Any]]:
    """Return the most recent generated plans (id, idea, created_at)."""
    safe_limit = max(1, min(int(limit), 100))
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, idea, created_at
            FROM plans
            ORDER BY id DESC
            LIMIT ?
            """,
            (safe_limit,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_plan_by_id(plan_id: int) -> dict[str, Any] | None:
    """Return a stored plan record by ID, or None if not found."""
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT id, idea, response_json, created_at
            FROM plans
            WHERE id = ?
            """,
            (plan_id,),
        ).fetchone()
    return dict(row) if row is not None else None


def delete_plan_by_id(plan_id: int) -> bool:
    """Delete a stored plan record by ID and return True if a row was removed."""
    with get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM plans WHERE id = ?",
            (plan_id,),
        )
        return cursor.rowcount > 0

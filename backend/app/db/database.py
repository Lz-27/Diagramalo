"""Conexión SQLite y esquema base de usuarios para la Fase 1."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

DEFAULT_DB_RELATIVE_PATH = Path("data") / "diagramalo.db"

_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    identifier TEXT COLLATE NOCASE UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    plan_tier TEXT NOT NULL DEFAULT 'free',
    plan_status TEXT NOT NULL DEFAULT 'active',
    avatar_url TEXT,
    ui_theme TEXT NOT NULL DEFAULT 'light',
    must_change_password INTEGER NOT NULL DEFAULT 0,
    oauth_provider TEXT,
    oauth_subject TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_oauth
    ON users (oauth_provider, oauth_subject)
    WHERE oauth_provider IS NOT NULL AND oauth_subject IS NOT NULL;
"""


def db_path() -> Path:
    """Ruta de la base de datos; configurable vía DIAGRAMALO_DB_PATH."""
    raw = os.getenv("DIAGRAMALO_DB_PATH")
    if raw:
        return Path(raw).expanduser()
    backend_root = Path(__file__).resolve().parents[2]
    return backend_root / DEFAULT_DB_RELATIVE_PATH


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Abre una conexión con filas tipo dict y garantiza cierre/commit."""
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(str(path))
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    """Crea el esquema de la Fase 1 de forma idempotente."""
    with get_connection() as connection:
        connection.executescript(_SCHEMA)

"""Repositorio de usuarios y perfiles sobre SQLite."""

from __future__ import annotations

import re
import sqlite3
from datetime import datetime, timezone
from typing import Any

from app.db.database import get_connection, init_db
from app.domain.rbac import (
    DEFAULT_PLAN_STATUS,
    DEFAULT_PLAN_TIER,
    USER,
    is_valid_role,
    permissions_for_role,
)
from app.security import hash_password

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_UI_THEMES = ("light", "dark", "navy")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_record(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


def normalize_email(email: str) -> str:
    return email.strip().lower()


def normalize_identifier(identifier: str | None) -> str | None:
    if identifier is None:
        return None
    cleaned = identifier.strip()
    return cleaned or None


def is_valid_email(email: str) -> bool:
    return bool(_EMAIL_RE.match(normalize_email(email)))


def is_valid_ui_theme(theme: str) -> bool:
    return theme in _UI_THEMES


def public_user(record: dict[str, Any]) -> dict[str, Any]:
    """Convierte una fila interna en la vista pública camelCase."""
    return {
        "id": record["id"],
        "email": record["email"],
        "identifier": record["identifier"],
        "fullName": record["full_name"],
        "role": record["role"],
        "planTier": record["plan_tier"],
        "planStatus": record["plan_status"],
        "avatarUrl": record["avatar_url"],
        "uiTheme": record["ui_theme"],
        "mustChangePassword": bool(record["must_change_password"]),
        "permissions": list(permissions_for_role(record["role"])),
        "createdAt": record["created_at"],
    }


def _fetch_one(query: str, params: tuple[Any, ...]) -> dict[str, Any] | None:
    init_db()
    with get_connection() as connection:
        row = connection.execute(query, params).fetchone()
        return _row_to_record(row)


def find_user_by_id(user_id: int) -> dict[str, Any] | None:
    return _fetch_one("SELECT * FROM users WHERE id = ?", (user_id,))


def find_user_by_email(email: str) -> dict[str, Any] | None:
    return _fetch_one(
        "SELECT * FROM users WHERE email = ? COLLATE NOCASE",
        (normalize_email(email),),
    )


def find_user_by_identifier(identifier: str) -> dict[str, Any] | None:
    cleaned = normalize_identifier(identifier)
    if cleaned is None:
        return None
    return _fetch_one(
        "SELECT * FROM users WHERE identifier = ? COLLATE NOCASE",
        (cleaned,),
    )


def find_user_by_login(login: str) -> dict[str, Any] | None:
    """Busca por correo electrónico o por identificador/DNI."""
    cleaned = login.strip()
    if not cleaned:
        return None
    if "@" in cleaned:
        return find_user_by_email(cleaned)
    by_identifier = find_user_by_identifier(cleaned)
    if by_identifier is not None:
        return by_identifier
    return find_user_by_email(cleaned)


def find_user_by_oauth(provider: str, subject: str) -> dict[str, Any] | None:
    return _fetch_one(
        "SELECT * FROM users WHERE oauth_provider = ? AND oauth_subject = ?",
        (provider, subject),
    )


def list_users() -> list[dict[str, Any]]:
    init_db()
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM users ORDER BY id ASC"
        ).fetchall()
        return [dict(row) for row in rows]


def count_users() -> int:
    init_db()
    with get_connection() as connection:
        row = connection.execute("SELECT COUNT(*) AS total FROM users").fetchone()
        return int(row["total"]) if row else 0


def create_user(
    *,
    email: str,
    password: str,
    full_name: str,
    identifier: str | None = None,
    role: str = USER,
    plan_tier: str = DEFAULT_PLAN_TIER,
    plan_status: str = DEFAULT_PLAN_STATUS,
    must_change_password: bool = False,
    oauth_provider: str | None = None,
    oauth_subject: str | None = None,
    password_hash: str | None = None,
) -> dict[str, Any] | None:
    """Crea un usuario; devuelve None si el correo o identificador ya existe."""
    init_db()
    if not is_valid_role(role):
        raise ValueError(f"Rol inválido: {role}")
    now = _now()
    normalized_email = normalize_email(email)
    normalized_identifier = normalize_identifier(identifier)
    stored_hash = (
        password_hash if password_hash is not None else hash_password(password)
    )
    try:
        with get_connection() as connection:
            cursor = connection.execute(
                """
                INSERT INTO users (
                    email, identifier, full_name, password_hash, role,
                    plan_tier, plan_status, must_change_password,
                    oauth_provider, oauth_subject, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    normalized_email,
                    normalized_identifier,
                    full_name.strip(),
                    stored_hash,
                    role,
                    plan_tier,
                    plan_status,
                    1 if must_change_password else 0,
                    oauth_provider,
                    oauth_subject,
                    now,
                    now,
                ),
            )
            user_id = cursor.lastrowid
    except sqlite3.IntegrityError:
        return None
    if user_id is None:
        return None
    return find_user_by_id(int(user_id))


def update_user_profile(
    user_id: int,
    *,
    full_name: str | None = None,
    identifier: str | None = None,
    ui_theme: str | None = None,
    avatar_url: str | None = None,
) -> dict[str, Any] | None:
    """Actualiza campos editables del perfil; devuelve None en conflicto."""
    fields: list[str] = []
    params: list[Any] = []
    if full_name is not None:
        fields.append("full_name = ?")
        params.append(full_name.strip())
    if identifier is not None:
        fields.append("identifier = ?")
        params.append(normalize_identifier(identifier))
    if ui_theme is not None:
        fields.append("ui_theme = ?")
        params.append(ui_theme)
    if avatar_url is not None:
        fields.append("avatar_url = ?")
        params.append(avatar_url.strip() or None)
    if not fields:
        return find_user_by_id(user_id)
    fields.append("updated_at = ?")
    params.append(_now())
    params.append(user_id)
    init_db()
    try:
        with get_connection() as connection:
            connection.execute(
                f"UPDATE users SET {', '.join(fields)} WHERE id = ?",
                tuple(params),
            )
    except sqlite3.IntegrityError:
        return None
    return find_user_by_id(user_id)


def update_user_password(
    user_id: int,
    new_password: str,
    *,
    must_change_password: bool = False,
) -> dict[str, Any] | None:
    init_db()
    with get_connection() as connection:
        connection.execute(
            """
            UPDATE users
            SET password_hash = ?, must_change_password = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                hash_password(new_password),
                1 if must_change_password else 0,
                _now(),
                user_id,
            ),
        )
    return find_user_by_id(user_id)


def update_user_role_and_plan(
    user_id: int,
    *,
    role: str | None = None,
    plan_tier: str | None = None,
    plan_status: str | None = None,
) -> dict[str, Any] | None:
    fields: list[str] = []
    params: list[Any] = []
    if role is not None:
        if not is_valid_role(role):
            raise ValueError(f"Rol inválido: {role}")
        fields.append("role = ?")
        params.append(role)
    if plan_tier is not None:
        fields.append("plan_tier = ?")
        params.append(plan_tier)
    if plan_status is not None:
        fields.append("plan_status = ?")
        params.append(plan_status)
    if not fields:
        return find_user_by_id(user_id)
    fields.append("updated_at = ?")
    params.append(_now())
    params.append(user_id)
    init_db()
    with get_connection() as connection:
        connection.execute(
            f"UPDATE users SET {', '.join(fields)} WHERE id = ?",
            tuple(params),
        )
    return find_user_by_id(user_id)

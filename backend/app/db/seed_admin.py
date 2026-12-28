"""Seed idempotente de la cuenta superadmin desde variables de entorno.

Uso:
    python -m app.db.seed_admin

Variables requeridas (nunca se versionan):
    SUPERADMIN_IDENTIFIER
    SUPERADMIN_PASSWORD

Variables opcionales:
    SUPERADMIN_FULL_NAME (por defecto "Administrador supremo")
    SUPERADMIN_EMAIL (por defecto "<identificador>@diagramalo.local")
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from app.db.users import (
    create_user,
    find_user_by_email,
    find_user_by_identifier,
    update_user_password,
    update_user_role_and_plan,
)
from app.domain.rbac import SUPERADMIN


def _load_env() -> None:
    backend_root = Path(__file__).resolve().parents[2]
    load_dotenv(backend_root / ".env")


def _safe_email(identifier: str) -> str:
    cleaned = "".join(
        character if character.isalnum() or character in "._-" else "-"
        for character in identifier.strip().lower()
    )
    return f"{cleaned or 'superadmin'}@diagramalo.local"


def seed_admin() -> dict[str, object]:
    """Crea o actualiza el superadmin leyendo únicamente variables de entorno."""
    _load_env()
    identifier = os.getenv("SUPERADMIN_IDENTIFIER", "").strip()
    password = os.getenv("SUPERADMIN_PASSWORD", "")
    full_name = os.getenv("SUPERADMIN_FULL_NAME", "Administrador supremo").strip()
    email = os.getenv("SUPERADMIN_EMAIL", "").strip() or _safe_email(identifier)

    missing = [
        name
        for name, value in (
            ("SUPERADMIN_IDENTIFIER", identifier),
            ("SUPERADMIN_PASSWORD", password),
        )
        if not value
    ]
    if missing:
        raise RuntimeError(
            "Faltan variables de entorno para sembrar el superadmin: "
            + ", ".join(missing)
        )
    if len(password) < 8:
        raise RuntimeError(
            "SUPERADMIN_PASSWORD debe tener al menos 8 caracteres."
        )

    existing_by_identifier = find_user_by_identifier(identifier)
    existing_by_email = find_user_by_email(email)
    if existing_by_email is not None:
        if identifier != existing_by_email["identifier"]:
            # El correo ya pertenece a otra cuenta: no la secuestramos.
            raise RuntimeError(
                "El correo configurado para el superadmin ya está en uso por otra cuenta."
            )
        existing_by_identifier = existing_by_email

    if existing_by_identifier is None:
        created = create_user(
            email=email,
            password=password,
            full_name=full_name or "Administrador supremo",
            identifier=identifier,
            role=SUPERADMIN,
            plan_tier="premium",
            must_change_password=True,
        )
        if created is None:  # pragma: no cover - colisión concurrente
            raise RuntimeError("No se pudo crear la cuenta superadmin.")
        return {
            "action": "created",
            "user_id": created["id"],
            "identifier": created["identifier"],
            "must_change_password": True,
        }

    updated = update_user_password(
        int(existing_by_identifier["id"]),
        password,
        must_change_password=bool(existing_by_identifier["must_change_password"]),
    )
    updated = update_user_role_and_plan(
        int(existing_by_identifier["id"]),
        role=SUPERADMIN,
        plan_tier="premium",
        plan_status="active",
    )
    assert updated is not None
    return {
        "action": "updated",
        "user_id": updated["id"],
        "identifier": updated["identifier"],
        "must_change_password": bool(updated["must_change_password"]),
    }


def main() -> int:
    try:
        result = seed_admin()
    except RuntimeError as exc:
        print(f"[seed_admin] {exc}", file=sys.stderr)
        return 1
    print(
        f"[seed_admin] superadmin {result['action']}: "
        f"id={result['user_id']} identificador={result['identifier']}"
    )
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())

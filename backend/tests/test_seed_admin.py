from typing import Any

import pytest

from app.db.seed_admin import seed_admin
from app.db.users import find_user_by_identifier
from app.security import verify_password


def _clear_superadmin_env(monkeypatch: Any) -> None:
    for name in (
        "SUPERADMIN_IDENTIFIER",
        "SUPERADMIN_PASSWORD",
        "SUPERADMIN_FULL_NAME",
        "SUPERADMIN_EMAIL",
    ):
        monkeypatch.delenv(name, raising=False)


def test_seed_admin_requires_environment_variables(monkeypatch: Any) -> None:
    _clear_superadmin_env(monkeypatch)

    with pytest.raises(RuntimeError, match="SUPERADMIN_IDENTIFIER"):
        seed_admin()


def test_seed_admin_creates_hashed_superadmin_idempotently(
    monkeypatch: Any,
) -> None:
    _clear_superadmin_env(monkeypatch)
    monkeypatch.setenv("SUPERADMIN_IDENTIFIER", "ADMIN-DNI")
    monkeypatch.setenv("SUPERADMIN_PASSWORD", "ClaveMuySegura123")
    monkeypatch.setenv("SUPERADMIN_FULL_NAME", "Owner")

    first = seed_admin()
    assert first["action"] == "created"
    assert first["must_change_password"] is True

    stored = find_user_by_identifier("ADMIN-DNI")
    assert stored is not None
    assert stored["role"] == "superadmin"
    assert stored["plan_tier"] == "premium"
    assert stored["full_name"] == "Owner"
    assert stored["email"] == "admin-dni@diagramalo.local"
    assert stored["password_hash"].startswith("$argon2")
    assert verify_password("ClaveMuySegura123", stored["password_hash"])
    assert "ClaveMuySegura123" not in stored["password_hash"]

    monkeypatch.setenv("SUPERADMIN_PASSWORD", "NuevaClaveSegura456")
    second = seed_admin()
    assert second["action"] == "updated"
    assert second["user_id"] == first["user_id"]
    updated = find_user_by_identifier("ADMIN-DNI")
    assert updated is not None
    assert verify_password("NuevaClaveSegura456", updated["password_hash"])
    assert not verify_password("ClaveMuySegura123", updated["password_hash"])
    assert updated["role"] == "superadmin"


def test_seed_admin_rejects_short_password(monkeypatch: Any) -> None:
    _clear_superadmin_env(monkeypatch)
    monkeypatch.setenv("SUPERADMIN_IDENTIFIER", "ADMIN-DNI")
    monkeypatch.setenv("SUPERADMIN_PASSWORD", "corta")

    with pytest.raises(RuntimeError, match="al menos 8"):
        seed_admin()

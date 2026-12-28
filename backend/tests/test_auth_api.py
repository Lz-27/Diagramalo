from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient

from app.db.users import find_user_by_id
from app.main import create_app


def _client() -> TestClient:
    return TestClient(create_app())


def test_register_creates_free_user_and_returns_jwt(
    register_user: Callable[..., dict[str, Any]],
) -> None:
    client = _client()

    payload = register_user(
        client,
        email="Ana@Example.com",
        full_name="Ana Pérez",
        identifier="DNI-123",
    )

    assert payload["tokenType"] == "bearer"
    assert payload["accessToken"]
    user = payload["user"]
    assert user["email"] == "ana@example.com"
    assert user["identifier"] == "DNI-123"
    assert user["fullName"] == "Ana Pérez"
    assert user["role"] == "user"
    assert user["planTier"] == "free"
    assert user["planStatus"] == "active"
    assert user["mustChangePassword"] is False
    assert "diagrams:export" in user["permissions"]
    assert "password_hash" not in user
    assert "passwordHash" not in user

    stored = find_user_by_id(user["id"])
    assert stored is not None
    assert stored["password_hash"].startswith("$argon2")
    assert "ClaveSegura123" not in stored["password_hash"]


def test_register_rejects_duplicates_invalid_data_and_identifier_spaces(
    register_user: Callable[..., dict[str, Any]],
) -> None:
    client = _client()
    register_user(client, email="dup@example.com", identifier="ID-1")

    duplicate_email = client.post(
        "/api/auth/register",
        json={
            "email": "DUP@example.com",
            "password": "OtraClave123",
            "fullName": "Otra Persona",
        },
    )
    assert duplicate_email.status_code == 409

    duplicate_identifier = client.post(
        "/api/auth/register",
        json={
            "email": "nuevo@example.com",
            "password": "OtraClave123",
            "fullName": "Otra Persona",
            "identifier": "id-1",
        },
    )
    assert duplicate_identifier.status_code == 409

    invalid_email = client.post(
        "/api/auth/register",
        json={
            "email": "no-es-correo",
            "password": "OtraClave123",
            "fullName": "Persona",
        },
    )
    assert invalid_email.status_code == 422

    short_password = client.post(
        "/api/auth/register",
        json={
            "email": "corta@example.com",
            "password": "123",
            "fullName": "Persona",
        },
    )
    assert short_password.status_code == 422

    bad_identifier = client.post(
        "/api/auth/register",
        json={
            "email": "espacio@example.com",
            "password": "OtraClave123",
            "fullName": "Persona",
            "identifier": "ID con espacio",
        },
    )
    assert bad_identifier.status_code == 422


def test_login_accepts_email_or_identifier_and_rejects_bad_password(
    register_user: Callable[..., dict[str, Any]],
) -> None:
    client = _client()
    register_user(
        client,
        email="login@example.com",
        password="ClaveSegura123",
        identifier="DNI-999",
    )

    by_email = client.post(
        "/api/auth/login",
        json={"identifier": "LOGIN@example.com", "password": "ClaveSegura123"},
    )
    assert by_email.status_code == 200
    assert by_email.json()["user"]["email"] == "login@example.com"

    by_identifier = client.post(
        "/api/auth/login",
        json={"identifier": "dni-999", "password": "ClaveSegura123"},
    )
    assert by_identifier.status_code == 200
    assert by_identifier.json()["user"]["identifier"] == "DNI-999"

    wrong = client.post(
        "/api/auth/login",
        json={"identifier": "login@example.com", "password": "Incorrecta"},
    )
    assert wrong.status_code == 401
    assert "Credenciales inválidas" in wrong.json()["detail"]

    unknown = client.post(
        "/api/auth/login",
        json={"identifier": "nadie@example.com", "password": "ClaveSegura123"},
    )
    assert unknown.status_code == 401


def test_me_requires_valid_bearer_token(
    register_user: Callable[..., dict[str, Any]],
) -> None:
    client = _client()
    payload = register_user(client)
    token = payload["accessToken"]

    no_token = client.get("/api/auth/me")
    assert no_token.status_code == 401
    assert no_token.headers["www-authenticate"] == "Bearer"

    tampered = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token[:-2]}xx"},
    )
    assert tampered.status_code == 401

    invalid_scheme = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Basic {token}"},
    )
    assert invalid_scheme.status_code == 401

    ok = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "usuario@example.com"
    assert "permissions" in ok.json()["user"]


def test_me_returns_401_when_account_no_longer_exists(
    register_user: Callable[..., dict[str, Any]],
) -> None:
    from app.db.database import get_connection

    client = _client()
    payload = register_user(client)
    with get_connection() as connection:
        connection.execute("DELETE FROM users WHERE id = ?", (payload["user"]["id"],))

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {payload['accessToken']}"},
    )
    assert response.status_code == 401


def test_recover_returns_generic_message_without_enumeration() -> None:
    client = _client()
    existing = client.post("/api/auth/recover", json={"identifier": "x@example.com"})
    missing = client.post("/api/auth/recover", json={"identifier": "nadie@example.com"})

    assert existing.status_code == 200
    assert existing.json() == missing.json()
    assert existing.json()["ok"] is True
    assert "instrucciones" in existing.json()["message"]


def test_oauth_start_returns_503_when_provider_not_configured(
    monkeypatch: Any,
) -> None:
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLIENT_SECRET", raising=False)
    client = _client()

    response = client.get("/api/auth/oauth/google/start", follow_redirects=False)

    assert response.status_code == 503
    assert "no está configurado" in response.json()["detail"]
    assert client.get("/api/auth/oauth/otro/start").status_code == 404


def test_oauth_exchange_rejects_invalid_or_reused_code() -> None:
    client = _client()

    invalid = client.post("/api/auth/oauth/exchange", json={"code": "no-existe"})
    assert invalid.status_code == 400

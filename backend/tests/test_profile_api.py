from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient

from app.main import create_app


def _headers(auth_headers: Callable[..., dict[str, str]], client: TestClient) -> dict[str, str]:
    return auth_headers(client, identifier="PERFIL-1")


def test_profile_requires_session() -> None:
    client = TestClient(create_app())

    assert client.get("/api/profile").status_code == 401
    assert client.patch("/api/profile", json={"fullName": "X"}).status_code == 401
    assert client.post(
        "/api/profile/password",
        json={"currentPassword": "a", "newPassword": "ClaveNueva123"},
    ).status_code == 401


def test_profile_read_and_patch_fields(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = _headers(auth_headers, client)

    current = client.get("/api/profile", headers=headers)
    assert current.status_code == 200
    assert current.json()["user"]["identifier"] == "PERFIL-1"

    updated = client.patch(
        "/api/profile",
        headers=headers,
        json={
            "fullName": "  Nombre Actualizado  ",
            "identifier": "PERFIL-2",
            "uiTheme": "navy",
            "avatarUrl": "https://example.com/avatar.png",
        },
    )
    assert updated.status_code == 200
    user = updated.json()["user"]
    assert user["fullName"] == "Nombre Actualizado"
    assert user["identifier"] == "PERFIL-2"
    assert user["uiTheme"] == "navy"
    assert user["avatarUrl"] == "https://example.com/avatar.png"


def test_profile_rejects_invalid_values_and_duplicate_identifier(
    auth_headers: Callable[..., dict[str, str]],
    register_user: Callable[..., dict[str, Any]],
) -> None:
    client = TestClient(create_app())
    headers = _headers(auth_headers, client)
    register_user(client, email="otro@example.com", identifier="OCUPADO")

    blank = client.patch("/api/profile", headers=headers, json={"fullName": "   "})
    assert blank.status_code == 422

    bad_theme = client.patch("/api/profile", headers=headers, json={"uiTheme": "sepia"})
    assert bad_theme.status_code == 422

    duplicate = client.patch(
        "/api/profile", headers=headers, json={"identifier": "ocupado"}
    )
    assert duplicate.status_code == 409


def test_password_change_validates_current_password_and_updates_login(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(
        client,
        email="clave@example.com",
        password="ClaveActual123",
        identifier="CLAVE-1",
    )

    wrong = client.post(
        "/api/profile/password",
        headers=headers,
        json={"currentPassword": "NoEs", "newPassword": "ClaveNueva123"},
    )
    assert wrong.status_code == 400

    short = client.post(
        "/api/profile/password",
        headers=headers,
        json={"currentPassword": "ClaveActual123", "newPassword": "corta"},
    )
    assert short.status_code == 422

    changed = client.post(
        "/api/profile/password",
        headers=headers,
        json={"currentPassword": "ClaveActual123", "newPassword": "ClaveNueva123"},
    )
    assert changed.status_code == 200
    assert changed.json()["message"] == "Contraseña actualizada."

    old_login = client.post(
        "/api/auth/login",
        json={"identifier": "clave@example.com", "password": "ClaveActual123"},
    )
    assert old_login.status_code == 401
    new_login = client.post(
        "/api/auth/login",
        json={"identifier": "clave@example.com", "password": "ClaveNueva123"},
    )
    assert new_login.status_code == 200

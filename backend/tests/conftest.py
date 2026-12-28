from collections.abc import Callable, Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.db.database import init_db


@pytest.fixture(autouse=True)
def isolated_database(tmp_path: Any, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Cada prueba usa una base SQLite temporal independiente."""
    monkeypatch.setenv("DIAGRAMALO_DB_PATH", str(tmp_path / "diagramalo-test.db"))
    monkeypatch.delenv("DIAGRAMALO_JWT_SECRET", raising=False)
    init_db()
    yield


@pytest.fixture
def register_user() -> Callable[..., dict[str, Any]]:
    def _register(
        client: TestClient,
        *,
        email: str = "usuario@example.com",
        password: str = "ClaveSegura123",
        full_name: str = "Usuario de Prueba",
        identifier: str | None = "12345678",
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "email": email,
            "password": password,
            "fullName": full_name,
        }
        if identifier is not None:
            payload["identifier"] = identifier
        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    return _register


@pytest.fixture
def auth_headers(
    register_user: Callable[..., dict[str, Any]],
) -> Callable[..., dict[str, str]]:
    counter = {"value": 0}

    def _headers(client: TestClient, **kwargs: Any) -> dict[str, str]:
        counter["value"] += 1
        suffix = counter["value"]
        payload = register_user(client, **kwargs)
        return {"Authorization": f"Bearer {payload['accessToken']}"}

    return _headers

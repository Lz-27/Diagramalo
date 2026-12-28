from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient

from app.db.users import create_user, find_user_by_id
from app.main import create_app
from app.security import create_access_token


def _create_role_user(role: str, email: str, identifier: str) -> tuple[int, dict[str, str]]:
    created = create_user(
        email=email,
        password="ClaveSegura123",
        full_name=f"Cuenta {role}",
        identifier=identifier,
        role=role,
        plan_tier="premium" if role == "superadmin" else "free",
    )
    assert created is not None
    headers = {
        "Authorization": f"Bearer {create_access_token(created['id'], role)}",
    }
    return int(created["id"]), headers


def test_admin_endpoints_require_auth_and_permissions(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    user_headers = auth_headers(client)

    assert client.get("/api/admin/overview").status_code == 401
    assert client.get("/api/admin/overview", headers=user_headers).status_code == 403
    assert client.get("/api/admin/users", headers=user_headers).status_code == 403

    _, admin_headers = _create_role_user("admin", "admin@example.com", "ADMIN-1")
    assert client.get("/api/admin/overview", headers=admin_headers).status_code == 403
    assert client.get("/api/admin/users", headers=admin_headers).status_code == 200

    _, super_headers = _create_role_user(
        "superadmin", "super@example.com", "SUPER-1"
    )
    overview = client.get("/api/admin/overview", headers=super_headers)
    assert overview.status_code == 200
    stats = overview.json()["stats"]
    assert stats["users"] == 3
    assert stats["byRole"]["superadmin"] == 1
    assert stats["byRole"]["admin"] == 1
    assert stats["byRole"]["user"] == 1

    users = client.get("/api/admin/users", headers=super_headers)
    assert users.status_code == 200
    emails = {user["email"] for user in users.json()["users"]}
    assert {"super@example.com", "admin@example.com", "usuario@example.com"} <= emails
    assert all("password_hash" not in user for user in users.json()["users"])


def test_admin_can_update_roles_and_plans_but_not_last_superadmin(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    super_id, super_headers = _create_role_user(
        "superadmin", "root@example.com", "ROOT-1"
    )
    user_headers = auth_headers(client, email="normal@example.com", identifier="NORMAL-1")
    normal_id = client.get("/api/auth/me", headers=user_headers).json()["user"]["id"]

    updated = client.patch(
        f"/api/admin/users/{normal_id}",
        headers=super_headers,
        json={"role": "admin", "planTier": "premium", "planStatus": "trial"},
    )
    assert updated.status_code == 200
    user = updated.json()["user"]
    assert user["role"] == "admin"
    assert user["planTier"] == "premium"
    assert user["planStatus"] == "trial"
    assert find_user_by_id(normal_id)["role"] == "admin"

    invalid_role = client.patch(
        f"/api/admin/users/{normal_id}",
        headers=super_headers,
        json={"role": "dios"},
    )
    assert invalid_role.status_code == 422

    invalid_plan = client.patch(
        f"/api/admin/users/{normal_id}",
        headers=super_headers,
        json={"planTier": "oro"},
    )
    assert invalid_plan.status_code == 422

    missing = client.patch(
        "/api/admin/users/9999",
        headers=super_headers,
        json={"role": "user"},
    )
    assert missing.status_code == 404

    self_demote = client.patch(
        f"/api/admin/users/{super_id}",
        headers=super_headers,
        json={"role": "user"},
    )
    assert self_demote.status_code == 400

    # Un admin no puede usar la gestión de roles (permiso exclusivo superadmin).
    _, admin_headers = _create_role_user("admin", "mod@example.com", "MOD-1")
    forbidden = client.patch(
        f"/api/admin/users/{normal_id}",
        headers=admin_headers,
        json={"role": "user"},
    )
    assert forbidden.status_code == 403


def test_last_superadmin_is_protected_even_for_other_superadmin_requests() -> None:
    # Si el token pertenece a un superadmin cuyo rol cambió en DB a admin, el
    # endpoint debe usar el rol actual de la base y denegar el acceso.
    super_id, super_headers = _create_role_user(
        "superadmin", "unico@example.com", "UNICO-1"
    )
    from app.db.users import update_user_role_and_plan

    update_user_role_and_plan(super_id, role="user")
    client = TestClient(create_app())
    response = client.get("/api/admin/overview", headers=super_headers)
    assert response.status_code == 403
    assert response.json()["detail"] == "Permiso insuficiente: analytics:view_global"

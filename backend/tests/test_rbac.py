from app.domain.rbac import (
    ADMIN,
    ALL_PERMISSIONS,
    ROLE_PERMISSIONS,
    ROLES,
    SUPERADMIN,
    USER,
    can_manage_role,
    has_permission,
    is_valid_role,
    permissions_for_role,
)


def test_roles_and_permission_catalog_are_complete() -> None:
    assert ROLES == ("superadmin", "admin", "user")
    assert set(ROLE_PERMISSIONS) == set(ROLES)
    assert is_valid_role(SUPERADMIN)
    assert not is_valid_role("invitado")

    for role in ROLES:
        for permission in ALL_PERMISSIONS:
            assert isinstance(has_permission(role, permission), bool)

    assert has_permission(SUPERADMIN, "analytics:view_global")
    assert has_permission(SUPERADMIN, "plans:manage")
    assert has_permission(SUPERADMIN, "diagrams:export")
    assert has_permission(USER, "diagrams:export")
    assert has_permission(USER, "projects:crud_own")
    assert not has_permission(USER, "users:read")
    assert not has_permission(USER, "analytics:view_summary")
    assert has_permission(ADMIN, "analytics:view_summary")
    assert has_permission(ADMIN, "users:read")
    assert has_permission(ADMIN, "templates:manage")
    assert not has_permission(ADMIN, "users:manage_roles")
    assert not has_permission(ADMIN, "analytics:view_global")
    assert not has_permission("desconocido", "diagrams:export")


def test_superadmin_permissions_expand_wildcard_and_are_sorted() -> None:
    expanded = permissions_for_role(SUPERADMIN)

    assert expanded == tuple(sorted(ALL_PERMISSIONS))
    assert permissions_for_role(USER) == tuple(
        sorted(ROLE_PERMISSIONS[USER])
    )
    assert permissions_for_role("desconocido") == ()


def test_role_management_hierarchy() -> None:
    assert can_manage_role(SUPERADMIN, SUPERADMIN)
    assert can_manage_role(SUPERADMIN, ADMIN)
    assert can_manage_role(SUPERADMIN, USER)
    assert can_manage_role(ADMIN, USER)
    assert not can_manage_role(ADMIN, ADMIN)
    assert not can_manage_role(ADMIN, SUPERADMIN)
    assert not can_manage_role(USER, USER)
    assert not can_manage_role(SUPERADMIN, "desconocido")

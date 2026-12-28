"""Control de acceso basado en roles (RBAC) y planes de la suite Diagramalo."""

from __future__ import annotations

from typing import Final

Role = str
Permission = str

SUPERADMIN: Final = "superadmin"
ADMIN: Final = "admin"
USER: Final = "user"
ROLES: Final[tuple[str, ...]] = (SUPERADMIN, ADMIN, USER)

ROLE_LABELS: Final[dict[str, str]] = {
    SUPERADMIN: "Administrador supremo",
    ADMIN: "Administrador",
    USER: "Usuario",
}

ALL_PERMISSIONS: Final[tuple[str, ...]] = (
    "analytics:view_global",
    "analytics:view_summary",
    "users:read",
    "users:manage_roles",
    "plans:manage",
    "audit:read",
    "templates:manage",
    "system:config",
    "projects:crud_own",
    "diagrams:crud_own",
    "diagrams:export",
    "profile:edit_own",
    "share:manage_own",
)

ROLE_PERMISSIONS: Final[dict[str, frozenset[str]]] = {
    SUPERADMIN: frozenset({"*"}),
    ADMIN: frozenset(
        {
            "analytics:view_summary",
            "users:read",
            "templates:manage",
        }
    ),
    USER: frozenset(
        {
            "projects:crud_own",
            "diagrams:crud_own",
            "diagrams:export",
            "profile:edit_own",
            "share:manage_own",
        }
    ),
}

PLAN_TIERS: Final[tuple[str, ...]] = ("free", "premium")
PLAN_STATUSES: Final[tuple[str, ...]] = ("active", "trial", "expired", "cancelled")
DEFAULT_PLAN_TIER: Final = "free"
DEFAULT_PLAN_STATUS: Final = "active"


def is_valid_role(role: str) -> bool:
    """Indica si el rol pertenece al catálogo RBAC."""
    return role in ROLE_PERMISSIONS


def permissions_for_role(role: str) -> tuple[str, ...]:
    """Devuelve los permisos efectivos del rol (los comodines se expanden)."""
    granted = ROLE_PERMISSIONS.get(role)
    if granted is None:
        return ()
    if "*" in granted:
        return tuple(sorted(ALL_PERMISSIONS))
    return tuple(sorted(granted))


def has_permission(role: str, permission: str) -> bool:
    """Comprueba si un rol tiene un permiso concreto."""
    granted = ROLE_PERMISSIONS.get(role)
    if granted is None:
        return False
    return "*" in granted or permission in granted


def can_manage_role(actor_role: str, target_role: str) -> bool:
    """Un admin no puede gestionar cuentas con más privilegios que las suyas."""
    if actor_role == SUPERADMIN:
        return is_valid_role(target_role)
    if actor_role == ADMIN:
        return target_role == USER
    return False

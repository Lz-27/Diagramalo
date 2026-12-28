"""Endpoints administrativos protegidos por RBAC (base de la Fase 1)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.api.deps import require_permission
from app.db.users import (
    count_users,
    find_user_by_id,
    list_users,
    public_user,
    update_user_role_and_plan,
)
from app.domain.rbac import (
    PLAN_STATUSES,
    PLAN_TIERS,
    ROLES,
    SUPERADMIN,
    is_valid_role,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


class AdminUserUpdateRequest(BaseModel):
    role: str | None = None
    planTier: str | None = None
    planStatus: str | None = None


@router.get("/overview")
def admin_overview(
    _user: dict[str, Any] = Depends(require_permission("analytics:view_global")),
) -> dict[str, Any]:
    users = list_users()
    total = count_users()
    by_role = {role: 0 for role in ROLES}
    by_plan = {tier: 0 for tier in PLAN_TIERS}
    for record in users:
        if record["role"] in by_role:
            by_role[record["role"]] += 1
        if record["plan_tier"] in by_plan:
            by_plan[record["plan_tier"]] += 1
    return {
        "stats": {
            "users": total,
            "byRole": by_role,
            "byPlan": by_plan,
        },
        "note": "Métricas base de la Fase 1; el panel completo llega en la Fase 6.",
    }


@router.get("/users")
def admin_users(
    _user: dict[str, Any] = Depends(require_permission("users:read")),
) -> dict[str, Any]:
    return {"users": [public_user(record) for record in list_users()]}


@router.patch("/users/{user_id}")
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdateRequest,
    actor: dict[str, Any] = Depends(require_permission("users:manage_roles")),
) -> dict[str, Any]:
    target = find_user_by_id(user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )
    if payload.role is not None and not is_valid_role(payload.role):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Rol inválido.",
        )
    if payload.planTier is not None and payload.planTier not in PLAN_TIERS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Plan inválido.",
        )
    if payload.planStatus is not None and payload.planStatus not in PLAN_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Estado de plan inválido.",
        )
    if (
        target["role"] == SUPERADMIN
        and payload.role is not None
        and payload.role != SUPERADMIN
    ):
        superadmins = [
            record for record in list_users() if record["role"] == SUPERADMIN
        ]
        if len(superadmins) <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No se puede degradar al último superadmin activo.",
            )
    if int(target["id"]) == int(actor["id"]) and payload.role not in (
        None,
        SUPERADMIN,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes degradar tu propia cuenta de superadmin.",
        )
    updated = update_user_role_and_plan(
        user_id,
        role=payload.role,
        plan_tier=payload.planTier,
        plan_status=payload.planStatus,
    )
    assert updated is not None
    return {"user": public_user(updated)}

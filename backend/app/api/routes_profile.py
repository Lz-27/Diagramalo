"""Endpoints del perfil del usuario autenticado."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.db.users import (
    find_user_by_id,
    is_valid_email,
    is_valid_ui_theme,
    public_user,
    update_user_password,
    update_user_profile,
)
from app.security import verify_password

router = APIRouter(prefix="/api/profile", tags=["profile"])


class ProfileUpdateRequest(BaseModel):
    fullName: str | None = Field(default=None, max_length=120)
    identifier: str | None = Field(default=None, max_length=60)
    uiTheme: str | None = None
    avatarUrl: str | None = Field(default=None, max_length=500)


class PasswordChangeRequest(BaseModel):
    currentPassword: str = Field(min_length=1, max_length=128)
    newPassword: str = Field(min_length=8, max_length=128)


@router.get("")
def get_profile(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": public_user(user)}


@router.patch("")
def patch_profile(
    payload: ProfileUpdateRequest,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    full_name = payload.fullName.strip() if payload.fullName is not None else None
    if full_name is not None and not full_name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El nombre completo no puede estar vacío.",
        )
    identifier = payload.identifier.strip() if payload.identifier is not None else None
    if identifier is not None:
        if identifier and (" " in identifier or len(identifier) > 60):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="El identificador no debe contener espacios ni superar 60 caracteres.",
            )
        identifier = identifier or None
    if payload.uiTheme is not None and not is_valid_ui_theme(payload.uiTheme):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Tema de interfaz inválido. Valores: light, dark, navy.",
        )

    # ``None`` en identifier significa "no cambiar"; la cadena vacía se ignora
    # como borrado explícito para no romper el login por DNI sin querer.
    identifier_to_store = identifier if identifier else None
    updated = update_user_profile(
        int(user["id"]),
        full_name=full_name,
        identifier=identifier_to_store,
        ui_theme=payload.uiTheme,
        avatar_url=payload.avatarUrl,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ese identificador ya está en uso por otra cuenta.",
        )
    return {"user": public_user(updated)}


@router.post("/password")
def change_password(
    payload: PasswordChangeRequest,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    if not verify_password(payload.currentPassword, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La contraseña actual no es correcta.",
        )
    updated = update_user_password(
        int(user["id"]),
        payload.newPassword,
        must_change_password=False,
    )
    assert updated is not None
    return {"user": public_user(updated), "message": "Contraseña actualizada."}


@router.get("/_ping")
def profile_ping(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Comprobación ligera de sesión; no sustituye a /api/auth/me."""
    refreshed = find_user_by_id(int(user["id"]))
    return {
        "ok": refreshed is not None,
        "emailValid": is_valid_email(refreshed["email"]) if refreshed else False,
    }

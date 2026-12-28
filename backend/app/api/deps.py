"""Dependencias FastAPI de autenticación JWT y autorización RBAC."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.db.users import find_user_by_id
from app.domain.rbac import has_permission
from app.security import InvalidTokenError, decode_access_token

_bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str = "Sesión requerida o token inválido") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> dict[str, Any]:
    """Valida el JWT Bearer y devuelve el usuario actual de la base de datos."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized()
    try:
        payload = decode_access_token(credentials.credentials)
    except InvalidTokenError as exc:
        raise _unauthorized(str(exc)) from exc
    try:
        user_id = int(str(payload["sub"]))
    except (KeyError, TypeError, ValueError) as exc:
        raise _unauthorized("Token con subject inválido") from exc
    user = find_user_by_id(user_id)
    if user is None:
        raise _unauthorized("La cuenta ya no existe")
    return user


def require_permission(permission: str) -> Callable[..., dict[str, Any]]:
    """Genera una dependencia que exige un permiso RBAC concreto."""

    def dependency(
        user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, Any]:
        if not has_permission(str(user["role"]), permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permiso insuficiente: {permission}",
            )
        return user

    return dependency

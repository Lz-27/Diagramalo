"""Funciones de seguridad: hash de contraseñas y tokens JWT."""

from __future__ import annotations

import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

ALGORITHM = "HS256"
DEFAULT_EXPIRATION_MINUTES = 60 * 24
_DEV_SECRET = secrets.token_urlsafe(48)
_password_hasher = PasswordHasher()


class InvalidTokenError(Exception):
    """El token JWT es inválido o ha expirado."""


def jwt_secret() -> str:
    """Lee el secreto de entorno o usa uno efímero seguro para desarrollo."""
    return os.getenv("DIAGRAMALO_JWT_SECRET") or _DEV_SECRET


def hash_password(password: str) -> str:
    """Genera un hash Argon2id de la contraseña."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verifica una contraseña contra su hash Argon2id sin lanzar errores."""
    if not password_hash:
        return False
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def create_access_token(
    subject: str | int,
    role: str,
    expires_minutes: int | None = None,
) -> str:
    """Firma un JWT de acceso con subject (id de usuario) y rol."""
    minutes = expires_minutes or int(
        os.getenv("DIAGRAMALO_JWT_EXPIRES_MINUTES", DEFAULT_EXPIRATION_MINUTES)
    )
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": str(subject),
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=minutes)).timestamp()),
    }
    return jwt.encode(payload, jwt_secret(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decodifica y valida un JWT; lanza InvalidTokenError si no es válido."""
    try:
        payload = jwt.decode(token, jwt_secret(), algorithms=[ALGORITHM])
    except Exception as exc:  # jwt.InvalidTokenError y variantes
        raise InvalidTokenError("Token inválido o expirado") from exc
    if "sub" not in payload or "role" not in payload:
        raise InvalidTokenError("Token incompleto")
    return payload

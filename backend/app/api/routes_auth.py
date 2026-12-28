"""Endpoints de autenticación: registro, login, recuperación y OAuth."""

from __future__ import annotations

import os
import secrets
import time
from typing import Any, Literal
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from app.api.deps import get_current_user
from app.db.users import (
    create_user,
    find_user_by_email,
    find_user_by_login,
    find_user_by_oauth,
    is_valid_email,
    public_user,
)
from app.security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

OAuthProvider = Literal["google", "github"]
STATE_TTL_SECONDS = 600
CODE_TTL_SECONDS = 60

_OAUTH_STATES: dict[str, dict[str, Any]] = {}
_OAUTH_CODES: dict[str, dict[str, Any]] = {}


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    fullName: str = Field(min_length=1, max_length=120)
    identifier: str | None = Field(default=None, max_length=60)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class RecoverRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=254)


class OAuthExchangeRequest(BaseModel):
    code: str = Field(min_length=1, max_length=256)


def token_response(user: dict[str, Any]) -> dict[str, Any]:
    """Construye la respuesta de sesión con JWT y perfil público."""
    public = public_user(user)
    return {
        "accessToken": create_access_token(user["id"], user["role"]),
        "tokenType": "bearer",
        "user": public,
    }


def _cleanup_expired(now: float) -> None:
    for store in (_OAUTH_STATES, _OAUTH_CODES):
        expired = [key for key, value in store.items() if value["expires"] < now]
        for key in expired:
            store.pop(key, None)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest) -> dict[str, Any]:
    if not is_valid_email(payload.email):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Ingresa un correo electrónico válido.",
        )
    full_name = payload.fullName.strip()
    if not full_name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El nombre completo es obligatorio.",
        )
    identifier = payload.identifier.strip() if payload.identifier else None
    if identifier and (" " in identifier or len(identifier) > 60):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="El identificador no debe contener espacios ni superar 60 caracteres.",
        )
    created = create_user(
        email=payload.email,
        password=payload.password,
        full_name=full_name,
        identifier=identifier,
    )
    if created is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta con ese correo o identificador.",
        )
    return token_response(created)


@router.post("/login")
def login(payload: LoginRequest) -> dict[str, Any]:
    user = find_user_by_login(payload.identifier)
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas. Revisa tu correo, identificador o contraseña.",
        )
    return token_response(user)


@router.post("/recover")
def recover(payload: RecoverRequest) -> dict[str, Any]:
    # Respuesta genérica para no revelar si la cuenta existe.
    _ = payload
    return {
        "ok": True,
        "message": (
            "Si la cuenta existe, enviaremos las instrucciones de recuperación "
            "al correo registrado."
        ),
    }


@router.get("/me")
def me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": public_user(user)}


# ---------------------------------------------------------------------------
# OAuth Google / GitHub
# ---------------------------------------------------------------------------

def _oauth_settings(provider: str) -> dict[str, str | None]:
    prefix = "GOOGLE" if provider == "google" else "GITHUB"
    return {
        "client_id": os.getenv(f"{prefix}_CLIENT_ID"),
        "client_secret": os.getenv(f"{prefix}_CLIENT_SECRET"),
        "redirect_uri": os.getenv(f"{prefix}_REDIRECT_URI"),
    }


def _frontend_url() -> str:
    return os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")


def _provider_authorize_url(provider: str, redirect_uri: str, state: str) -> str:
    if provider == "google":
        params = {
            "client_id": os.getenv("GOOGLE_CLIENT_ID", ""),
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "online",
            "prompt": "select_account",
        }
        return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    params = {
        "client_id": os.getenv("GITHUB_CLIENT_ID", ""),
        "redirect_uri": redirect_uri,
        "scope": "read:user user:email",
        "state": state,
    }
    return f"https://github.com/login/oauth/authorize?{urlencode(params)}"


@router.get("/oauth/{provider}/start")
def oauth_start(
    provider: str,
    request: Request,
    next: str = "/app",
) -> RedirectResponse:
    if provider not in ("google", "github"):
        raise HTTPException(status_code=404, detail="Proveedor OAuth no soportado")
    settings = _oauth_settings(provider)
    if not settings["client_id"] or not settings["client_secret"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"El acceso con {provider.title()} aún no está configurado. "
                "Usa correo o identificador y contraseña."
            ),
        )
    redirect_uri = settings["redirect_uri"] or (
        str(request.base_url).rstrip("/")
        + f"/api/auth/oauth/{provider}/callback"
    )
    now = time.time()
    _cleanup_expired(now)
    state = secrets.token_urlsafe(24)
    safe_next = next if next.startswith("/") and not next.startswith("//") else "/app"
    _OAUTH_STATES[state] = {
        "provider": provider,
        "redirect_uri": redirect_uri,
        "next": safe_next,
        "expires": now + STATE_TTL_SECONDS,
    }
    return RedirectResponse(
        _provider_authorize_url(provider, redirect_uri, state),
        status_code=status.HTTP_302_FOUND,
    )


def _exchange_google(code: str, redirect_uri: str, settings: dict[str, str | None]) -> dict[str, str]:
    with httpx.Client(timeout=15) as client:
        token_response_http = client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": settings["client_id"],
                "client_secret": settings["client_secret"],
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": redirect_uri,
            },
        )
        token_response_http.raise_for_status()
        access_token = token_response_http.json()["access_token"]
        profile_response = client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        profile_response.raise_for_status()
        profile = profile_response.json()
    return {
        "subject": str(profile["sub"]),
        "email": str(profile["email"]),
        "name": str(profile.get("name") or profile["email"].split("@")[0]),
    }


def _exchange_github(code: str, redirect_uri: str, settings: dict[str, str | None]) -> dict[str, str]:
    with httpx.Client(timeout=15) as client:
        token_response_http = client.post(
            "https://github.com/login/oauth/access_token",
            headers={"Accept": "application/json"},
            data={
                "client_id": settings["client_id"],
                "client_secret": settings["client_secret"],
                "code": code,
                "redirect_uri": redirect_uri,
            },
        )
        token_response_http.raise_for_status()
        access_token = token_response_http.json().get("access_token")
        if not access_token:
            raise RuntimeError("GitHub no devolvió un token de acceso")
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/vnd.github+json",
        }
        profile_response = client.get("https://api.github.com/user", headers=headers)
        profile_response.raise_for_status()
        profile = profile_response.json()
        email = profile.get("email")
        if not email:
            emails_response = client.get(
                "https://api.github.com/user/emails", headers=headers
            )
            emails_response.raise_for_status()
            emails = emails_response.json()
            primary = next(
                (item for item in emails if item.get("primary") and item.get("verified")),
                None,
            )
            fallback = next((item for item in emails if item.get("verified")), None)
            email = (primary or fallback or {}).get("email")
        login = str(profile.get("login") or "github-user")
        return {
            "subject": str(profile["id"]),
            "email": str(email or f"{login}@users.noreply.github.com"),
            "name": str(profile.get("name") or login),
        }


@router.get("/oauth/{provider}/callback")
def oauth_callback(
    provider: str,
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    frontend = _frontend_url()
    if provider not in ("google", "github"):
        raise HTTPException(status_code=404, detail="Proveedor OAuth no soportado")
    if error:
        return RedirectResponse(
            f"{frontend}/login?oauthError={urlencode({'m': error})}",
            status_code=status.HTTP_302_FOUND,
        )
    now = time.time()
    _cleanup_expired(now)
    stored_state = _OAUTH_STATES.pop(state or "", None)
    if (
        stored_state is None
        or stored_state["provider"] != provider
        or not code
    ):
        return RedirectResponse(
            f"{frontend}/login?oauthError=state-invalido",
            status_code=status.HTTP_302_FOUND,
        )
    settings = _oauth_settings(provider)
    try:
        if provider == "google":
            profile = _exchange_google(code, stored_state["redirect_uri"], settings)
        else:
            profile = _exchange_github(code, stored_state["redirect_uri"], settings)
    except Exception:
        return RedirectResponse(
            f"{frontend}/login?oauthError=no-se-pudo-completar",
            status_code=status.HTTP_302_FOUND,
        )

    user = find_user_by_oauth(provider, profile["subject"])
    if user is None:
        existing = find_user_by_email(profile["email"])
        if existing is not None:
            user = existing
        else:
            user = create_user(
                email=profile["email"],
                password=secrets.token_urlsafe(32),
                full_name=profile["name"],
                oauth_provider=provider,
                oauth_subject=profile["subject"],
            )
    if user is None:
        return RedirectResponse(
            f"{frontend}/login?oauthError=cuenta-no-disponible",
            status_code=status.HTTP_302_FOUND,
        )

    exchange_code = secrets.token_urlsafe(32)
    _OAUTH_CODES[exchange_code] = {
        "user_id": int(user["id"]),
        "next": stored_state["next"],
        "expires": now + CODE_TTL_SECONDS,
    }
    redirect = (
        f"{frontend}/auth/oauth/callback?code={exchange_code}"
        f"&next={stored_state['next']}"
    )
    return RedirectResponse(redirect, status_code=status.HTTP_302_FOUND)


@router.post("/oauth/exchange")
def oauth_exchange(payload: OAuthExchangeRequest) -> dict[str, Any]:
    now = time.time()
    _cleanup_expired(now)
    stored = _OAUTH_CODES.pop(payload.code, None)
    if stored is None or stored["expires"] < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El código de acceso OAuth es inválido o expiró.",
        )
    from app.db.users import find_user_by_id

    user = find_user_by_id(int(stored["user_id"]))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta OAuth ya no existe.",
        )
    response = token_response(user)
    response["next"] = stored["next"]
    return response

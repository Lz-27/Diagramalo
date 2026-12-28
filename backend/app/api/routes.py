"""Endpoints HTTP de validación y exportación de diagramas."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.responses import Response

from app import __version__
from app.api.deps import get_current_user, require_permission
from app.domain.ir_models import DiagramDocument
from app.services.export_service import (
    UnsupportedFormatError,
    ValidationResult,
    export_document,
    validate_document,
)

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health() -> dict[str, str]:
    """Comprueba que el servicio está vivo."""
    return {
        "status": "ok",
        "service": "diagramalo-backend",
        "version": __version__,
    }


@router.post("/validate", response_model=ValidationResult)
def validate(
    payload: Any = Body(...),
    _user: dict[str, Any] = Depends(get_current_user),
) -> ValidationResult:
    """Valida un DiagramDocument y devuelve un diagnóstico estructurado."""
    return validate_document(payload)


@router.post("/export/{format_name}")
def export_diagram(
    format_name: str,
    document: DiagramDocument,
    _user: dict[str, Any] = Depends(require_permission("diagrams:export")),
) -> Response:
    """Exporta un DiagramDocument (IR) al formato solicitado (docx o dia)."""
    try:
        artifact = export_document(format_name, document)
    except UnsupportedFormatError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return Response(
        content=artifact.content,
        media_type=artifact.media_type,
        headers={"Content-Disposition": artifact.content_disposition},
    )

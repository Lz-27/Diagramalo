"""Servicio de aplicación para validar y exportar DiagramDocument."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote

from pydantic import BaseModel, Field, ValidationError

from app.domain.ir_models import DiagramDocument
from app.exporters.factory import get_exporter

_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")
_INVALID_FILENAME_CHARS = re.compile(r'[\\/:*?"<>|]+')
_WHITESPACE = re.compile(r"\s+")
_ASCII_UNSAFE = re.compile(r"[^A-Za-z0-9._-]+")
_REPEATED_DASHES = re.compile(r"-{2,}")
_MAX_BASENAME_CHARS = 80


class UnsupportedFormatError(Exception):
    """El formato de exportación solicitado no existe en la fábrica."""


class ValidationIssue(BaseModel):
    """Problema concreto detectado al validar un DiagramDocument."""

    field: str
    message: str
    type: str
    index: int | None = None


class ValidationResult(BaseModel):
    """Diagnóstico estructurado de la validación de un documento."""

    valid: bool
    errors: list[ValidationIssue] = Field(default_factory=list)


@dataclass(frozen=True)
class ExportArtifact:
    """Resultado binario listo para enviarse como descarga HTTP."""

    content: bytes
    media_type: str
    ascii_filename: str
    utf8_filename: str

    @property
    def content_disposition(self) -> str:
        encoded = quote(self.utf8_filename, safe="")
        return (
            f'attachment; filename="{self.ascii_filename}"; '
            f"filename*=UTF-8''{encoded}"
        )


def _format_location(loc: tuple[Any, ...]) -> tuple[str, int | None]:
    parts: list[str] = []
    index: int | None = None
    for part in loc:
        if isinstance(part, int):
            parts.append(f"[{part}]")
            if index is None:
                index = part
        elif parts:
            parts.append(f".{part}")
        else:
            parts.append(str(part))
    return "".join(parts) or "document", index


def _issue_from_error(error: dict[str, Any]) -> ValidationIssue:
    field, index = _format_location(tuple(error.get("loc") or ()))
    message = str(error.get("msg", "Valor inválido"))
    if message.startswith("Value error, "):
        message = message[len("Value error, ") :]
    return ValidationIssue(
        field=field,
        message=message,
        type=str(error.get("type", "value_error")),
        index=index,
    )


def validate_document(payload: Any) -> ValidationResult:
    """Valida un payload contra el contrato del IR sin lanzar excepciones."""
    try:
        DiagramDocument.model_validate(payload)
    except ValidationError as exc:
        return ValidationResult(
            valid=False,
            errors=[_issue_from_error(error) for error in exc.errors()],
        )
    return ValidationResult(valid=True, errors=[])


def sanitize_title(title: str) -> str:
    """Convierte el título en una base de archivo segura (conserva Unicode)."""
    cleaned = _CONTROL_CHARS.sub("", title or "")
    cleaned = _INVALID_FILENAME_CHARS.sub("-", cleaned)
    cleaned = _WHITESPACE.sub(" ", cleaned).strip(" .-")
    cleaned = cleaned[:_MAX_BASENAME_CHARS].rstrip(" .-")
    return cleaned or "diagrama"


def build_filenames(title: str, extension: str) -> tuple[str, str]:
    """Devuelve (nombre ASCII de respaldo, nombre UTF-8) con la extensión."""
    base = sanitize_title(title)
    ext = extension.lstrip(".").lower()

    utf8_name = f"{base}.{ext}"
    ascii_base = (
        unicodedata.normalize("NFKD", base).encode("ascii", "ignore").decode("ascii")
    )
    ascii_base = _ASCII_UNSAFE.sub("-", ascii_base)
    ascii_base = _REPEATED_DASHES.sub("-", ascii_base).strip("-._") or "diagrama"
    return f"{ascii_base}.{ext}", utf8_name


def export_document(format_name: str, document: DiagramDocument) -> ExportArtifact:
    """Exporta el documento y empaqueta el binario con sus cabeceras."""
    try:
        exporter = get_exporter(format_name)
    except KeyError as exc:
        detail = str(exc.args[0]) if exc.args else str(exc)
        raise UnsupportedFormatError(detail) from exc

    content = exporter.export(document)
    ascii_name, utf8_name = build_filenames(
        document.meta.title, exporter.file_extension
    )
    return ExportArtifact(
        content=content,
        media_type=exporter.media_type,
        ascii_filename=ascii_name,
        utf8_filename=utf8_name,
    )

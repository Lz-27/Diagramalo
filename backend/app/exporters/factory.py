"""Fábrica de estrategias de exportación (Strategy Pattern)."""

from __future__ import annotations

from typing import Dict

from app.exporters.base import DiagramExporter
from app.exporters.dia_exporter import DiaExporter
from app.exporters.docx_exporter import DocxExporter

_EXPORTERS: Dict[str, DiagramExporter] = {
    "docx": DocxExporter(),
    "dia": DiaExporter(),
}

SUPPORTED_FORMATS: tuple[str, ...] = tuple(sorted(_EXPORTERS))


def get_exporter(format_name: str) -> DiagramExporter:
    """Devuelve la estrategia de exportación para el formato solicitado."""
    key = format_name.lower().strip()
    exporter = _EXPORTERS.get(key)
    if exporter is None:
        supported = ", ".join(SUPPORTED_FORMATS)
        raise KeyError(
            f"Formato '{format_name}' no soportado. Formatos disponibles: {supported}"
        )
    return exporter

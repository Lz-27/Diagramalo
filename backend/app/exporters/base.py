"""Interfaz Strategy para exportadores de DiagramDocument."""

from __future__ import annotations

from abc import ABC, abstractmethod

from app.domain.ir_models import DiagramDocument


class DiagramExporter(ABC):
    """Contrato base para exportar un DiagramDocument (IR) a un formato destino."""

    @property
    @abstractmethod
    def media_type(self) -> str:
        """MIME type para la respuesta HTTP."""

    @property
    @abstractmethod
    def file_extension(self) -> str:
        """Extensión de archivo sin punto inicial."""

    @abstractmethod
    def export(self, doc: DiagramDocument) -> bytes:
        """Serializa el DiagramDocument a bytes del formato destino."""

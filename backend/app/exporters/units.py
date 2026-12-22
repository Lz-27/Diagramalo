"""Conversión de unidades y ajuste uniforme de diagramas a página.

Los nodos del IR están expresados en píxeles lógicos a 96 DPI. Los
exportadores convierten esas medidas a EMU (Word) o centímetros (Dia).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

EMU_PER_INCH = 914400
EMU_PER_CM = 360000
EMU_PER_PX = 9525  # 96 DPI: 914400 / 96
CM_PER_INCH = 2.54
DPI = 96.0

PageSize = Literal["A4", "Letter"]
PageOrientation = Literal["portrait", "landscape"]

DEFAULT_PAGE_SIZE: PageSize = "A4"
DEFAULT_MARGIN_CM = 1.5

PAGE_DIMENSIONS_CM: dict[PageSize, tuple[float, float]] = {
    "A4": (21.0, 29.7),
    "Letter": (21.59, 27.94),
}


def px_to_emu(px: float) -> int:
    """Convierte píxeles lógicos (96 DPI) a EMU redondeados."""
    return round(px * EMU_PER_PX)


def px_to_cm(px: float) -> float:
    """Convierte píxeles lógicos (96 DPI) a centímetros."""
    return px * CM_PER_INCH / DPI


def cm_to_emu(cm: float) -> int:
    """Convierte centímetros a EMU redondeados."""
    return round(cm * EMU_PER_CM)


def page_size_emu(
    page: PageSize = DEFAULT_PAGE_SIZE,
    orientation: PageOrientation = "portrait",
) -> tuple[int, int]:
    """Devuelve (ancho, alto) de página en EMU para el tamaño y orientación."""
    width_cm, height_cm = PAGE_DIMENSIONS_CM[page]
    if orientation == "landscape":
        width_cm, height_cm = height_cm, width_cm
    return cm_to_emu(width_cm), cm_to_emu(height_cm)


def choose_orientation(
    direction: str,
    width_px: float,
    height_px: float,
) -> PageOrientation:
    """Elige horizontal solo para diagramas LR más anchos que altos."""
    if direction == "LR" and width_px > height_px:
        return "landscape"
    return "portrait"


@dataclass(frozen=True)
class PageFit:
    """Resultado del ajuste de un diagrama a una página."""

    page: PageSize
    orientation: PageOrientation
    scale: float
    page_width_emu: int
    page_height_emu: int
    margin_emu: int
    canvas_width_emu: int
    canvas_height_emu: int


def fit_to_page(
    width_px: float,
    height_px: float,
    *,
    page: PageSize = DEFAULT_PAGE_SIZE,
    orientation: PageOrientation = "portrait",
    margin_cm: float = DEFAULT_MARGIN_CM,
    vertical_reserve_cm: float = 0.0,
) -> PageFit:
    """Ajusta un contenido (en px) al área imprimible con escala uniforme.

    La escala nunca amplía el contenido por encima de 1.0 (se conserva la
    correspondencia 1 px = 1/96 in). ``vertical_reserve_cm`` descuenta espacio
    adicional en altura, p. ej. para el título del documento.
    """
    if width_px <= 0 or height_px <= 0:
        raise ValueError("Las dimensiones del contenido deben ser mayores que cero.")
    if margin_cm < 0 or vertical_reserve_cm < 0:
        raise ValueError("Los márgenes y la reserva vertical no pueden ser negativos.")

    page_width_emu, page_height_emu = page_size_emu(page, orientation)
    margin_emu = cm_to_emu(margin_cm)
    available_width_emu = page_width_emu - 2 * margin_emu
    available_height_emu = (
        page_height_emu - 2 * margin_emu - cm_to_emu(vertical_reserve_cm)
    )
    if available_width_emu <= 0 or available_height_emu <= 0:
        raise ValueError("Los márgenes exceden el tamaño de página disponible.")

    raw_width_emu = px_to_emu(width_px)
    raw_height_emu = px_to_emu(height_px)
    scale = min(
        1.0,
        available_width_emu / raw_width_emu,
        available_height_emu / raw_height_emu,
    )
    canvas_width_emu = max(round(raw_width_emu * scale), 1)
    canvas_height_emu = max(round(raw_height_emu * scale), 1)

    return PageFit(
        page=page,
        orientation=orientation,
        scale=scale,
        page_width_emu=page_width_emu,
        page_height_emu=page_height_emu,
        margin_emu=margin_emu,
        canvas_width_emu=canvas_width_emu,
        canvas_height_emu=canvas_height_emu,
    )

import pytest

from app.exporters.units import (
    EMU_PER_CM,
    choose_orientation,
    cm_to_emu,
    fit_to_page,
    page_size_emu,
    px_to_cm,
    px_to_emu,
)


def test_px_to_emu_uses_96_dpi_conversion() -> None:
    assert px_to_emu(1) == 9525
    assert px_to_emu(96) == 914400
    assert px_to_emu(10) == 95250
    assert isinstance(px_to_emu(10), int)


def test_px_to_cm_converts_inches_at_96_dpi() -> None:
    assert px_to_cm(96) == pytest.approx(2.54)
    assert px_to_cm(180) == pytest.approx(4.7625)
    assert px_to_cm(0) == 0.0


def test_cm_to_emu_and_page_sizes() -> None:
    assert cm_to_emu(1) == EMU_PER_CM
    assert page_size_emu("A4", "portrait") == (cm_to_emu(21.0), cm_to_emu(29.7))
    assert page_size_emu("A4", "landscape") == (cm_to_emu(29.7), cm_to_emu(21.0))
    assert page_size_emu("Letter", "portrait") == (
        cm_to_emu(21.59),
        cm_to_emu(27.94),
    )


@pytest.mark.parametrize(
    ("direction", "width", "height", "expected"),
    [
        ("TB", 500, 900, "portrait"),
        ("LR", 900, 300, "landscape"),
        ("LR", 300, 900, "portrait"),
        ("TB", 900, 300, "portrait"),
    ],
)
def test_choose_orientation_only_rotates_wide_lr_diagrams(
    direction: str,
    width: float,
    height: float,
    expected: str,
) -> None:
    assert choose_orientation(direction, width, height) == expected


def test_fit_to_page_keeps_small_diagrams_at_native_size() -> None:
    fit = fit_to_page(180, 100)

    assert fit.page == "A4"
    assert fit.orientation == "portrait"
    assert fit.scale == 1.0
    assert fit.margin_emu == cm_to_emu(1.5)
    assert fit.canvas_width_emu == px_to_emu(180)
    assert fit.canvas_height_emu == px_to_emu(100)


def test_fit_to_page_scales_large_diagram_uniformly_within_margins() -> None:
    fit = fit_to_page(3000, 2000, orientation="landscape")

    available_width = fit.page_width_emu - 2 * fit.margin_emu
    available_height = fit.page_height_emu - 2 * fit.margin_emu
    assert 0 < fit.scale < 1
    assert fit.canvas_width_emu <= available_width
    assert fit.canvas_height_emu <= available_height
    assert fit.canvas_width_emu / fit.canvas_height_emu == pytest.approx(1.5, rel=1e-3)
    # El ancho es la restricción activa: el lienzo ocupa todo el ancho útil.
    assert fit.canvas_width_emu == pytest.approx(available_width, abs=2)


def test_fit_to_page_reserves_vertical_space_for_title() -> None:
    without_title = fit_to_page(600, 1000)
    with_title = fit_to_page(600, 1000, vertical_reserve_cm=2.0)

    assert without_title.scale == 1.0
    assert with_title.scale < without_title.scale
    available_height = (
        with_title.page_height_emu - 2 * with_title.margin_emu - cm_to_emu(2.0)
    )
    assert with_title.canvas_height_emu <= available_height


def test_fit_to_page_supports_letter_page() -> None:
    fit = fit_to_page(4000, 4000, page="Letter")

    assert fit.page == "Letter"
    assert fit.page_height_emu == cm_to_emu(27.94)
    assert fit.canvas_height_emu == pytest.approx(fit.canvas_width_emu, abs=1)


@pytest.mark.parametrize(
    "kwargs",
    [
        {"width_px": 0, "height_px": 100},
        {"width_px": 100, "height_px": -1},
        {"width_px": 100, "height_px": 100, "margin_cm": -0.5},
        {"width_px": 100, "height_px": 100, "vertical_reserve_cm": -1},
        {"width_px": 100, "height_px": 100, "margin_cm": 15},
    ],
)
def test_fit_to_page_rejects_invalid_dimensions(kwargs: dict[str, float]) -> None:
    width = kwargs.pop("width_px")
    height = kwargs.pop("height_px")

    with pytest.raises(ValueError):
        fit_to_page(width, height, **kwargs)

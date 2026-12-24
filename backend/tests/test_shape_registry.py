import re
from pathlib import Path

import pytest

from app.domain.shape_registry import (
    SHAPE_CATEGORIES,
    SHAPE_DEFINITIONS,
    SHAPE_KEYS,
    SHAPE_REGISTRY,
    get_shape,
)

FRONTEND_SHAPE_REGISTRY = (
    Path(__file__).resolve().parents[2]
    / "frontend"
    / "src"
    / "domain"
    / "shapeRegistry.ts"
)

EXPECTED_TYPES = [
    "process",
    "alternate_process",
    "decision",
    "data",
    "predefined_process",
    "internal_storage",
    "document",
    "multidocument",
    "terminator",
    "preparation",
    "manual_input",
    "manual_operation",
    "connector",
    "offpage_connector",
    "card",
    "punched_tape",
    "summing_junction",
    "or",
    "collate",
    "sort",
    "extract",
    "merge",
    "stored_data",
    "delay",
    "sequential_access",
    "magnetic_disk",
    "direct_access",
    "display",
    "for_loop",
    "while_loop",
    "do_while_loop",
    "switch",
]


def test_catalog_has_32_unique_shapes_in_plan_order() -> None:
    assert len(SHAPE_DEFINITIONS) == 32
    assert len(SHAPE_REGISTRY) == 32
    assert list(SHAPE_KEYS) == EXPECTED_TYPES


def test_each_shape_has_complete_metadata() -> None:
    for shape in SHAPE_DEFINITIONS:
        assert shape.type and shape.type == shape.type.strip()
        assert shape.name_es.strip()
        assert shape.description.strip()
        assert shape.category in SHAPE_CATEGORIES
        assert shape.default_width > 0
        assert shape.default_height > 0
        assert shape.ooxml_preset.startswith("flowChart")
        assert shape.dia_type.startswith("Flowchart - ")


def test_all_categories_are_used() -> None:
    assert {shape.category for shape in SHAPE_DEFINITIONS} == set(SHAPE_CATEGORIES)


def test_get_shape_returns_definition_and_rejects_unknown() -> None:
    assert get_shape("decision").ooxml_preset == "flowChartDecision"
    assert get_shape("switch").category == "Condicionales"
    assert get_shape("switch").ooxml_preset == "flowChartExtract"
    assert get_shape("for_loop").category == "Ciclos"
    assert get_shape("while_loop").ooxml_preset == "flowChartDisplay"
    assert get_shape("do_while_loop").dia_type == "Flowchart - Display"

    with pytest.raises(KeyError, match="Figura desconocida"):
        get_shape("not_a_shape")


def test_frontend_and_backend_registries_share_the_same_32_shape_ids() -> None:
    assert FRONTEND_SHAPE_REGISTRY.is_file(), (
        f"No se encontró el registro TypeScript en {FRONTEND_SHAPE_REGISTRY}"
    )
    source = FRONTEND_SHAPE_REGISTRY.read_text(encoding="utf-8")

    frontend_types = re.findall(r"^\s*type:\s*'([a-z_]+)',\s*$", source, re.MULTILINE)
    frontend_presets = re.findall(
        r"^\s*ooxmlPreset:\s*'([A-Za-z]+)',\s*$", source, re.MULTILINE
    )

    assert len(frontend_types) == 32
    assert frontend_types == list(SHAPE_KEYS)
    assert frontend_presets == [
        shape.ooxml_preset for shape in SHAPE_DEFINITIONS
    ]


def test_conditionals_category_contains_decision_and_switch() -> None:
    assert [
        shape.type for shape in SHAPE_DEFINITIONS if shape.category == "Condicionales"
    ] == ["decision", "switch"]


def test_loops_category_contains_the_three_repetitive_structures() -> None:
    assert [shape.type for shape in SHAPE_DEFINITIONS if shape.category == "Ciclos"] == [
        "for_loop",
        "while_loop",
        "do_while_loop",
    ]

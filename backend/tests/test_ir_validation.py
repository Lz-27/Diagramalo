from typing import Any

import pytest
from pydantic import ValidationError

from app.domain.ir_models import DiagramDocument
from app.domain.shape_registry import SHAPE_KEYS


def valid_payload() -> dict[str, Any]:
    return {
        "meta": {
            "title": "Flujo de prueba",
            "direction": "TB",
            "theme": "corporate-blue",
            "version": "1.0",
        },
        "nodes": [
            {
                "id": "node_1",
                "order": 0,
                "type": "terminator",
                "label": "Inicio",
                "x": 200,
                "y": 40,
                "width": 160,
                "height": 56,
                "style": {
                    "fill": "#4472C4",
                    "stroke": "#2F5597",
                    "textColor": "#FFFFFF",
                },
            },
            {
                "id": "node_2",
                "order": 1,
                "type": "process",
                "label": "Procesar",
                "x": 190,
                "y": 136,
                "width": 180,
                "height": 64,
            },
        ],
        "edges": [
            {
                "id": "edge_1_2",
                "source": "node_1",
                "target": "node_2",
                "sourceHandle": "bottom",
                "targetHandle": "top",
                "label": "",
                "type": "orthogonal",
            }
        ],
    }


def test_valid_document_parses_and_preserves_camel_case_contract() -> None:
    document = DiagramDocument.model_validate(valid_payload())

    assert document.meta.title == "Flujo de prueba"
    assert document.nodes[0].style is not None
    assert document.nodes[0].style.text_color == "#FFFFFF"
    dumped = document.model_dump(by_alias=True, exclude_none=True)
    assert dumped["nodes"][0]["style"]["textColor"] == "#FFFFFF"
    assert dumped["edges"][0]["sourceHandle"] == "bottom"
    assert dumped["edges"][0]["targetHandle"] == "top"


def test_defaults_are_applied() -> None:
    payload = {
        "meta": {"title": "Mínimo"},
        "nodes": [],
        "edges": [],
    }

    document = DiagramDocument.model_validate(payload)

    assert document.meta.direction == "TB"
    assert document.meta.theme == "corporate-blue"
    assert document.meta.version == "1.0"
    assert document.meta.kind == "flowchart"


def test_flowchart_kind_default_is_retrocompatible_and_validated() -> None:
    payload = valid_payload()
    legacy = DiagramDocument.model_validate(payload)
    assert legacy.meta.kind == "flowchart"

    payload["meta"]["kind"] = "flowchart"
    explicit = DiagramDocument.model_validate(payload)
    assert explicit.meta.kind == "flowchart"
    assert explicit.model_dump(by_alias=True)["meta"]["kind"] == "flowchart"

    payload["meta"]["kind"] = "uml-class"
    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)


def test_node_subprocess_link_is_preserved_with_camel_case_alias() -> None:
    payload = valid_payload()
    payload["nodes"][1]["type"] = "predefined_process"
    payload["nodes"][1]["subprocessId"] = "diagram_2"

    document = DiagramDocument.model_validate(payload)

    assert document.nodes[1].subprocess_id == "diagram_2"
    dumped = document.model_dump(by_alias=True, exclude_none=True)
    assert dumped["nodes"][1]["subprocessId"] == "diagram_2"


def test_edge_optional_fields_have_defaults() -> None:
    payload = valid_payload()
    payload["edges"][0].pop("label")
    payload["edges"][0].pop("type")

    document = DiagramDocument.model_validate(payload)

    assert document.edges[0].label == ""
    assert document.edges[0].type == "orthogonal"


@pytest.mark.parametrize("shape_type", SHAPE_KEYS)
def test_all_32_shape_types_are_accepted(shape_type: str) -> None:
    payload = valid_payload()
    payload["nodes"][1]["type"] = shape_type

    document = DiagramDocument.model_validate(payload)

    assert document.nodes[1].type == shape_type


def test_unknown_shape_type_is_rejected() -> None:
    payload = valid_payload()
    payload["nodes"][0]["type"] = "hexagon_of_doom"

    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("width", 0),
        ("width", -10),
        ("height", 0),
        ("height", -5),
        ("order", -1),
    ],
)
def test_invalid_numeric_fields_are_rejected(field: str, value: float) -> None:
    payload = valid_payload()
    payload["nodes"][0][field] = value

    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)


def test_non_finite_coordinates_are_rejected() -> None:
    payload = valid_payload()
    payload["nodes"][0]["x"] = float("nan")

    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)


@pytest.mark.parametrize(
    ("endpoint", "message"),
    [
        ("source", "nodo origen inexistente"),
        ("target", "nodo destino inexistente"),
    ],
)
def test_orphan_edges_are_rejected(endpoint: str, message: str) -> None:
    payload = valid_payload()
    payload["edges"][0][endpoint] = "node_missing"

    with pytest.raises(ValidationError, match=message):
        DiagramDocument.model_validate(payload)


def test_duplicate_node_ids_are_rejected() -> None:
    payload = valid_payload()
    payload["nodes"][1]["id"] = "node_1"

    with pytest.raises(ValidationError, match="IDs de nodo duplicados"):
        DiagramDocument.model_validate(payload)


def test_duplicate_edge_ids_are_rejected() -> None:
    payload = valid_payload()
    duplicated = dict(payload["edges"][0])
    payload["edges"].append(duplicated)

    with pytest.raises(ValidationError, match="IDs de arista duplicados"):
        DiagramDocument.model_validate(payload)


def test_invalid_meta_direction_is_rejected() -> None:
    payload = valid_payload()
    payload["meta"]["direction"] = "RL"

    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("sourceHandle", "center"),
        ("targetHandle", "north"),
        ("type", "curved"),
    ],
)
def test_invalid_edge_fields_are_rejected(field: str, value: str) -> None:
    payload = valid_payload()
    payload["edges"][0][field] = value

    with pytest.raises(ValidationError):
        DiagramDocument.model_validate(payload)

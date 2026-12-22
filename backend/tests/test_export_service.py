from typing import Any

import pytest

from app.domain.ir_models import DiagramDocument
from app.services.export_service import (
    ExportArtifact,
    UnsupportedFormatError,
    build_filenames,
    export_document,
    sanitize_title,
    validate_document,
)


def _valid_payload() -> dict[str, Any]:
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


def test_validate_document_accepts_valid_payload() -> None:
    result = validate_document(_valid_payload())

    assert result.valid is True
    assert result.errors == []


def test_validate_document_reports_field_errors_with_path_and_index() -> None:
    payload = _valid_payload()
    payload["nodes"][0]["type"] = "hexagon_of_doom"
    payload["nodes"][1]["width"] = -10
    payload["meta"]["direction"] = "RL"

    result = validate_document(payload)

    assert result.valid is False
    issues = {issue.field: issue for issue in result.errors}
    assert "nodes[0].type" in issues
    assert issues["nodes[0].type"].index == 0
    assert issues["nodes[0].type"].type == "literal_error"
    assert "nodes[1].width" in issues
    assert issues["nodes[1].width"].index == 1
    assert "meta.direction" in issues
    assert issues["meta.direction"].index is None


def test_validate_document_flattens_root_validator_errors() -> None:
    payload = _valid_payload()
    payload["edges"][0]["target"] = "node_missing"

    result = validate_document(payload)

    assert result.valid is False
    assert len(result.errors) == 1
    issue = result.errors[0]
    assert issue.field == "document"
    assert issue.index is None
    assert issue.type == "value_error"
    assert "nodo destino inexistente" in issue.message
    assert not issue.message.startswith("Value error")


def test_validate_document_reports_missing_top_level_sections() -> None:
    result = validate_document({"meta": {"title": "Sin nodos"}})

    assert result.valid is False
    fields = {issue.field for issue in result.errors}
    assert "nodes" in fields
    assert "edges" in fields


@pytest.mark.parametrize("payload", [None, [], "texto", 42])
def test_validate_document_rejects_non_object_payloads(payload: Any) -> None:
    result = validate_document(payload)

    assert result.valid is False
    assert result.errors
    assert result.errors[0].field == "document"


def test_sanitize_title_removes_illegal_characters_and_limits_length() -> None:
    assert sanitize_title('A/B:C*D?E"F<G>H|I') == "A-B-C-D-E-F-G-H-I"
    assert sanitize_title("  Flujo\tde\nreferencia  ") == "Flujo de referencia"
    assert sanitize_title("") == "diagrama"
    assert sanitize_title(" .. ") == "diagrama"

    long_title = "x" * 120
    sanitized = sanitize_title(long_title)
    assert len(sanitized) <= 80
    assert sanitized == "x" * 80


def test_sanitize_title_drops_control_characters() -> None:
    assert sanitize_title("Informe\x00\x1f anual") == "Informe anual"


@pytest.mark.parametrize(
    ("title", "extension", "expected_ascii", "expected_utf8"),
    [
        (
            "Flujo de referencia",
            "docx",
            "Flujo-de-referencia.docx",
            "Flujo de referencia.docx",
        ),
        (
            "Flujo de decisión",
            "dia",
            "Flujo-de-decision.dia",
            "Flujo de decisión.dia",
        ),
        (
            'A/B:C*D?E"F<G>H|I',
            "docx",
            "A-B-C-D-E-F-G-H-I.docx",
            "A-B-C-D-E-F-G-H-I.docx",
        ),
        ("   ", ".docx", "diagrama.docx", "diagrama.docx"),
        ("Ñandú", "DIA", "Nandu.dia", "Ñandú.dia"),
    ],
)
def test_build_filenames_ascii_fallback_and_utf8_name(
    title: str,
    extension: str,
    expected_ascii: str,
    expected_utf8: str,
) -> None:
    assert build_filenames(title, extension) == (expected_ascii, expected_utf8)


def test_export_artifact_content_disposition_encodes_utf8_name() -> None:
    artifact = ExportArtifact(
        content=b"data",
        media_type="application/octet-stream",
        ascii_filename="Flujo-de-decision.docx",
        utf8_filename="Flujo de decisión.docx",
    )

    assert artifact.content_disposition == (
        'attachment; filename="Flujo-de-decision.docx"; '
        "filename*=UTF-8''Flujo%20de%20decisi%C3%B3n.docx"
    )


def test_export_document_builds_artifacts_for_supported_formats() -> None:
    document = DiagramDocument.model_validate(_valid_payload())

    docx = export_document("DOCX", document)
    assert docx.content[:2] == b"PK"
    assert docx.media_type == (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    assert docx.ascii_filename == "Flujo-de-prueba.docx"
    assert docx.utf8_filename == "Flujo de prueba.docx"

    dia = export_document(" dia ", document)
    assert dia.content[:2] == b"\x1f\x8b"
    assert dia.media_type == "application/x-dia-diagram"
    assert dia.ascii_filename == "Flujo-de-prueba.dia"


def test_export_document_rejects_unknown_format() -> None:
    document = DiagramDocument.model_validate(_valid_payload())

    with pytest.raises(UnsupportedFormatError) as exc_info:
        export_document("pdf", document)

    message = str(exc_info.value)
    assert "Formato 'pdf' no soportado" in message
    assert "dia" in message and "docx" in message

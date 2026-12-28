import gzip
from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient
from lxml import etree

from app.exporters.dia_exporter import DIA_NS
from app.main import create_app

DOCX_MEDIA_TYPE = (
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
)


def _payload(title: str = "Flujo de referencia") -> dict[str, Any]:
    return {
        "meta": {
            "title": title,
            "direction": "TB",
            "theme": "corporate-blue",
            "version": "1.0",
        },
        "nodes": [
            {
                "id": "n1",
                "order": 0,
                "type": "terminator",
                "label": "Inicio",
                "x": 200,
                "y": 40,
                "width": 180,
                "height": 64,
                "style": {"fill": "#4472C4", "stroke": "#2F5597", "textColor": "#FFFFFF"},
            },
            {
                "id": "n2",
                "order": 1,
                "type": "process",
                "label": "Ejecutar proceso",
                "x": 200,
                "y": 144,
                "width": 180,
                "height": 72,
            },
            {
                "id": "n3",
                "order": 2,
                "type": "decision",
                "label": "¿Condición cumplida?",
                "x": 200,
                "y": 256,
                "width": 180,
                "height": 96,
            },
        ],
        "edges": [
            {"id": "e1", "source": "n1", "target": "n2", "sourceHandle": "bottom", "targetHandle": "top", "label": "", "type": "orthogonal"},
            {"id": "e2", "source": "n2", "target": "n3", "sourceHandle": "bottom", "targetHandle": "top", "label": "Sí", "type": "orthogonal"},
        ],
    }


def test_validate_endpoint_requires_authentication() -> None:
    client = TestClient(create_app())

    response = client.post("/api/validate", json=_payload())

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_export_endpoints_require_authentication() -> None:
    client = TestClient(create_app())

    response = client.post("/api/export/docx", json=_payload())

    assert response.status_code == 401


def test_validate_endpoint_accepts_valid_document(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)

    response = client.post("/api/validate", json=_payload(), headers=headers)

    assert response.status_code == 200
    assert response.json() == {"valid": True, "errors": []}


def test_validate_endpoint_returns_structured_errors_without_422(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    payload = _payload()
    payload["meta"]["direction"] = "RL"
    payload["nodes"][0]["type"] = "hexagon_of_doom"
    payload["nodes"][1]["width"] = -5

    response = client.post("/api/validate", json=payload, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is False
    issues = body["errors"]
    assert issues
    for issue in issues:
        assert set(issue) >= {"field", "message", "type", "index"}
        assert issue["message"].strip()

    by_field = {issue["field"]: issue for issue in issues}
    assert by_field["nodes[0].type"]["index"] == 0
    assert by_field["nodes[0].type"]["type"] == "literal_error"
    assert by_field["nodes[1].width"]["index"] == 1
    assert by_field["meta.direction"]["index"] is None


def test_validate_endpoint_reports_model_level_errors(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    payload = _payload()
    payload["edges"][0]["target"] = "missing_node"

    response = client.post("/api/validate", json=payload, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["valid"] is False
    assert len(body["errors"]) == 1
    issue = body["errors"][0]
    assert issue["field"] == "document"
    assert issue["index"] is None
    assert issue["type"] == "value_error"
    assert "nodo destino inexistente" in issue["message"]


def test_validate_endpoint_rejects_malformed_json(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    headers["Content-Type"] = "application/json"

    response = client.post("/api/validate", content=b"{not-json", headers=headers)

    assert response.status_code == 422


def test_export_endpoints_return_binary_files_with_content_disposition(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    payload = _payload()

    res_docx = client.post("/api/export/docx", json=payload, headers=headers)
    assert res_docx.status_code == 200
    assert res_docx.headers["content-type"].startswith(DOCX_MEDIA_TYPE)
    assert res_docx.headers["content-disposition"] == (
        'attachment; filename="Flujo-de-referencia.docx"; '
        "filename*=UTF-8''Flujo%20de%20referencia.docx"
    )
    assert res_docx.content[:2] == b"PK"

    res_dia = client.post("/api/export/dia", json=payload, headers=headers)
    assert res_dia.status_code == 200
    assert res_dia.headers["content-type"].startswith("application/x-dia-diagram")
    assert res_dia.headers["content-disposition"] == (
        'attachment; filename="Flujo-de-referencia.dia"; '
        "filename*=UTF-8''Flujo%20de%20referencia.dia"
    )
    assert res_dia.content[:2] == b"\x1f\x8b"
    root = etree.fromstring(gzip.decompress(res_dia.content))
    assert root.tag == f"{{{DIA_NS}}}diagram"
    assert len(root.findall(f".//{{{DIA_NS}}}object")) == 6


def test_export_endpoint_encodes_accented_title_and_accepts_uppercase_format(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    payload = _payload(title="Flujo de decisión")

    response = client.post("/api/export/DOCX", json=payload, headers=headers)

    assert response.status_code == 200
    disposition = response.headers["content-disposition"]
    assert 'filename="Flujo-de-decision.docx"' in disposition
    assert "filename*=UTF-8''Flujo%20de%20decisi%C3%B3n.docx" in disposition


def test_export_endpoint_returns_404_for_unknown_format(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)

    response = client.post("/api/export/pdf", json=_payload(), headers=headers)

    assert response.status_code == 404
    detail = response.json()["detail"]
    assert detail == "Formato 'pdf' no soportado. Formatos disponibles: dia, docx"


def test_export_endpoint_returns_422_for_invalid_document(
    auth_headers: Callable[..., dict[str, str]],
) -> None:
    client = TestClient(create_app())
    headers = auth_headers(client)
    payload = _payload()
    payload["edges"][0]["target"] = "missing_node"

    response = client.post("/api/export/docx", json=payload, headers=headers)

    assert response.status_code == 422

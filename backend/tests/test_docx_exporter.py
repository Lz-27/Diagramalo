import zipfile
from io import BytesIO
from typing import Any

from docx import Document as WordDocument
from docx.enum.section import WD_ORIENT
from docx.shared import Cm
from lxml import etree
import pytest

from app.domain.ir_models import DiagramDocument
from app.domain.shape_registry import SHAPE_DEFINITIONS
from app.exporters.docx_exporter import (
    NS_A,
    NS_W,
    NS_WP,
    NS_WPG,
    NS_WPS,
    DocxExporter,
)

REQUIRED_PARTS = {
    "[Content_Types].xml",
    "_rels/.rels",
    "word/document.xml",
}


def _reference_payload(direction: str = "TB") -> dict[str, Any]:
    return {
        "meta": {
            "title": "Flujo de referencia",
            "direction": direction,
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
                "label": "Ingresar datos / Ejecutar proceso",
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
            {
                "id": "n4",
                "order": 3,
                "type": "display",
                "label": "Mostrar resultado",
                "x": 200,
                "y": 392,
                "width": 180,
                "height": 68,
            },
            {
                "id": "n5",
                "order": 4,
                "type": "terminator",
                "label": "Fin",
                "x": 200,
                "y": 500,
                "width": 180,
                "height": 64,
            },
        ],
        "edges": [
            {"id": "e1", "source": "n1", "target": "n2", "sourceHandle": "bottom", "targetHandle": "top", "label": "", "type": "orthogonal"},
            {"id": "e2", "source": "n2", "target": "n3", "sourceHandle": "bottom", "targetHandle": "top", "label": "", "type": "orthogonal"},
            {"id": "e3", "source": "n3", "target": "n4", "sourceHandle": "bottom", "targetHandle": "top", "label": "Sí", "type": "orthogonal"},
            {"id": "e4", "source": "n4", "target": "n5", "sourceHandle": "bottom", "targetHandle": "top", "label": "", "type": "orthogonal"},
        ],
    }


def _validate_docx_package(raw: bytes) -> bytes:
    assert raw[:2] == b"PK"
    with zipfile.ZipFile(BytesIO(raw)) as zf:
        assert zf.testzip() is None
        names = set(zf.namelist())
        assert REQUIRED_PARTS <= names

        content_types = etree.fromstring(zf.read("[Content_Types].xml"))
        document_override = content_types.find(
            ".//{*}Override[@PartName='/word/document.xml']"
        )
        assert document_override is not None
        assert document_override.get("ContentType") == (
            "application/vnd.openxmlformats-officedocument."
            "wordprocessingml.document.main+xml"
        )

        xml_parts = [
            name for name in names if name.endswith((".xml", ".rels"))
        ]
        assert "word/document.xml" in xml_parts
        for part_name in xml_parts:
            etree.fromstring(zf.read(part_name))

        return zf.read("word/document.xml")


def _export_xml(payload: dict[str, Any]) -> tuple[bytes, etree._Element]:
    raw = DocxExporter().export(DiagramDocument.model_validate(payload))
    xml_root = etree.fromstring(_validate_docx_package(raw))
    return raw, xml_root


def _wsp_presets_by_name(xml_root: etree._Element) -> dict[str, str]:
    presets: dict[str, str] = {}
    for wsp in xml_root.findall(f".//{{{NS_WPS}}}wsp"):
        c_nv_pr = wsp.find(f"{{{NS_WPS}}}cNvPr")
        prst_geom = wsp.find(f"{{{NS_WPS}}}spPr/{{{NS_A}}}prstGeom")
        if c_nv_pr is not None and prst_geom is not None:
            presets[c_nv_pr.get("name") or ""] = prst_geom.get("prst") or ""
    return presets


def test_docx_generates_valid_ooxml_with_native_shapes_and_connectors() -> None:
    raw, xml_root = _export_xml(_reference_payload())

    presets_by_name = _wsp_presets_by_name(xml_root)
    assert [presets_by_name[name] for name in ("n1", "n2", "n3", "n4", "n5")] == [
        "flowChartTerminator",
        "flowChartProcess",
        "flowChartDecision",
        "flowChartDisplay",
        "flowChartTerminator",
    ]
    assert xml_root.find(f".//{{{NS_WPG}}}wgp") is not None

    presets = [el.get("prst") for el in xml_root.findall(f".//{{{NS_A}}}prstGeom")]
    # Todas las aristas del demo están alineadas verticalmente.
    assert presets.count("straightConnector1") == 4
    assert "bentConnector3" not in presets

    text_runs = [el.text or "" for el in xml_root.findall(f".//{{{NS_W}}}t")]
    assert "¿Condición cumplida?" in text_runs
    assert "Sí" in text_runs

    st_cxns = xml_root.findall(f".//{{{NS_A}}}stCxn")
    end_cxns = xml_root.findall(f".//{{{NS_A}}}endCxn")
    assert len(st_cxns) == 4
    assert len(end_cxns) == 4
    # Índices OOXML: bottom = 2 para el origen, top = 0 para el destino.
    assert {el.get("idx") for el in st_cxns} == {"2"}
    assert {el.get("idx") for el in end_cxns} == {"0"}

    wsp_names = [el.get("name") for el in xml_root.findall(f".//{{{NS_WPS}}}cNvPr")]
    assert "n1" in wsp_names
    assert "e3" in wsp_names
    assert "e3_label" in wsp_names

    assert raw[:2] == b"PK"


def test_docx_zip_has_required_parts_and_only_well_formed_xml() -> None:
    raw = DocxExporter().export(DiagramDocument.model_validate(_reference_payload()))

    with zipfile.ZipFile(BytesIO(raw)) as zf:
        bad_member = zf.testzip()
        assert bad_member is None
        names = set(zf.namelist())
        assert REQUIRED_PARTS <= names
        xml_parts = [name for name in names if name.endswith((".xml", ".rels"))]
        assert len(xml_parts) >= 4
        for part_name in xml_parts:
            etree.fromstring(zf.read(part_name))

        document = etree.fromstring(zf.read("word/document.xml"))
        assert document.tag == f"{{{NS_W}}}document"
        assert document.find(f".//{{{NS_W}}}drawing") is not None


def test_docx_uses_bent_connector_when_handles_are_not_aligned() -> None:
    payload = _reference_payload()
    payload["nodes"][1]["x"] = 420
    _, xml_root = _export_xml(payload)

    presets = [el.get("prst") for el in xml_root.findall(f".//{{{NS_A}}}prstGeom")]
    # Al desplazar n2 quedan sin alinear e1 (n1→n2) y e2 (n2→n3).
    assert presets.count("bentConnector3") == 2
    assert presets.count("straightConnector1") == 2


def test_docx_uses_a4_portrait_with_1_5_cm_margins_for_tall_tb_diagram() -> None:
    raw, xml_root = _export_xml(_reference_payload())
    word_doc = WordDocument(BytesIO(raw))
    section = word_doc.sections[0]

    assert section.orientation == WD_ORIENT.PORTRAIT
    assert section.page_width == pytest.approx(Cm(21.0), abs=1000)
    assert section.page_height == pytest.approx(Cm(29.7), abs=1000)
    assert section.left_margin == pytest.approx(Cm(1.5), abs=1000)
    assert section.right_margin == pytest.approx(Cm(1.5), abs=1000)
    assert section.top_margin == pytest.approx(Cm(1.5), abs=1000)
    assert section.bottom_margin == pytest.approx(Cm(1.5), abs=1000)

    paragraphs = [p.text for p in word_doc.paragraphs]
    assert "Flujo de referencia" in paragraphs

    extent = xml_root.find(f".//{{{NS_WP}}}inline/{{{NS_WP}}}extent")
    assert extent is not None
    assert int(extent.get("cx")) <= Cm(21.0) - 2 * Cm(1.5)


def test_docx_catalog_of_31_shapes_uses_landscape_and_all_presets() -> None:
    nodes = [
        {
            "id": f"s_{i}",
            "order": i,
            "type": shape.type,
            "label": shape.name_es,
            "x": (i % 7) * 220,
            "y": (i // 7) * 140,
            "width": 180,
            "height": 72,
        }
        for i, shape in enumerate(SHAPE_DEFINITIONS)
    ]
    raw, xml_root = _export_xml(
        {
            "meta": {"title": "Catálogo 31", "direction": "LR"},
            "nodes": nodes,
            "edges": [],
        }
    )

    presets = [el.get("prst") for el in xml_root.findall(f".//{{{NS_A}}}prstGeom")]
    assert presets == [shape.ooxml_preset for shape in SHAPE_DEFINITIONS]

    word_doc = WordDocument(BytesIO(raw))
    section = word_doc.sections[0]
    assert section.orientation == WD_ORIENT.LANDSCAPE
    assert section.page_width == pytest.approx(Cm(29.7), abs=1000)
    assert section.page_height == pytest.approx(Cm(21.0), abs=1000)


def test_docx_scales_large_diagram_uniformly_to_fit_printable_width() -> None:
    payload = {
        "meta": {"title": "Diagrama ancho", "direction": "TB"},
        "nodes": [
            {
                "id": "wide",
                "order": 0,
                "type": "process",
                "label": "Proceso ancho",
                "x": 0,
                "y": 0,
                "width": 5000,
                "height": 1000,
            }
        ],
        "edges": [],
    }
    raw, xml_root = _export_xml(payload)
    section = WordDocument(BytesIO(raw)).sections[0]

    extent = xml_root.find(f".//{{{NS_WP}}}inline/{{{NS_WP}}}extent")
    assert extent is not None
    cx = int(extent.get("cx"))
    cy = int(extent.get("cy"))
    available_width = int(section.page_width - section.left_margin - section.right_margin)
    assert cx <= available_width
    assert cx > available_width * 0.98
    assert cx / cy == pytest.approx(5.0, rel=1e-2)


def test_docx_applies_custom_node_colors_and_handles_empty_diagram() -> None:
    payload = _reference_payload()
    payload["nodes"][0]["style"] = {
        "fill": "#ff0000",
        "stroke": "#00ff00",
        "textColor": "#0000ff",
    }
    _, xml_root = _export_xml(payload)
    colors = {el.get("val") for el in xml_root.findall(f".//{{{NS_A}}}srgbClr")}
    text_colors = {el.get(f"{{{NS_W}}}val") for el in xml_root.findall(f".//{{{NS_W}}}color")}
    assert {"FF0000", "00FF00"} <= colors
    assert "0000FF" in text_colors

    raw, empty_root = _export_xml(
        {
            "meta": {"title": "Vacío"},
            "nodes": [],
            "edges": [],
        }
    )
    word_doc = WordDocument(BytesIO(raw))
    assert any("Diagrama vacío." in p.text for p in word_doc.paragraphs)
    assert empty_root.find(f".//{{{NS_W}}}drawing") is None


def test_docx_stress_exports_31_shapes_with_edges_and_connectors() -> None:
    nodes = [
        {
            "id": f"s_{i}",
            "order": i,
            "type": shape.type,
            "label": shape.name_es,
            "x": (i % 4) * 240,
            "y": (i // 4) * 160,
            "width": shape.default_width,
            "height": shape.default_height,
        }
        for i, shape in enumerate(SHAPE_DEFINITIONS)
    ]
    edges = [
        {
            "id": f"e_{i}",
            "source": f"s_{i}",
            "target": f"s_{i + 1}",
            "sourceHandle": "bottom",
            "targetHandle": "top",
            "label": "",
            "type": "orthogonal",
        }
        for i in range(len(nodes) - 1)
    ]
    edges.append(
        {
            "id": "e_loop",
            "source": "s_2",
            "target": "s_1",
            "sourceHandle": "right",
            "targetHandle": "right",
            "label": "No",
            "type": "orthogonal",
        }
    )
    payload = {
        "meta": {"title": "Estrés 31 DOCX", "direction": "TB"},
        "nodes": nodes,
        "edges": edges,
    }

    raw, xml_root = _export_xml(payload)

    presets_by_name = _wsp_presets_by_name(xml_root)
    assert [presets_by_name[f"s_{i}"] for i in range(len(nodes))] == [
        shape.ooxml_preset for shape in SHAPE_DEFINITIONS
    ]
    connector_presets = [presets_by_name[edge["id"]] for edge in edges]
    assert len(connector_presets) == len(edges)
    assert set(connector_presets) <= {"straightConnector1", "bentConnector3"}
    assert "bentConnector3" in connector_presets

    st_cxns = xml_root.findall(f".//{{{NS_A}}}stCxn")
    end_cxns = xml_root.findall(f".//{{{NS_A}}}endCxn")
    assert len(st_cxns) == len(edges)
    assert len(end_cxns) == len(edges)
    node_ooxml_ids = {str(10 + index) for index in range(len(nodes))}
    assert {el.get("id") for el in st_cxns} <= node_ooxml_ids
    assert {el.get("id") for el in end_cxns} <= node_ooxml_ids
    assert {el.get("idx") for el in st_cxns} <= {"0", "1", "2", "3"}
    assert {el.get("idx") for el in end_cxns} <= {"0", "1", "2", "3"}

    text_runs = [el.text or "" for el in xml_root.findall(f".//{{{NS_W}}}t")]
    for shape in SHAPE_DEFINITIONS:
        assert shape.name_es in text_runs
    assert "No" in text_runs

    word_doc = WordDocument(BytesIO(raw))
    assert any("Estrés 31 DOCX" in p.text for p in word_doc.paragraphs)

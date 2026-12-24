import gzip
from typing import Any

import pytest
from lxml import etree

from app.domain.ir_models import DiagramDocument
from app.domain.shape_registry import SHAPE_DEFINITIONS
from app.exporters.dia_exporter import (
    DIA_NS,
    DIA_SHAPE_CONNECTIONS,
    DiaExporter,
)
from app.exporters.units import px_to_cm

NS = {"dia": DIA_NS}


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


def _export_root(payload: dict[str, Any]) -> etree._Element:
    raw = DiaExporter().export(DiagramDocument.model_validate(payload))
    assert raw[:2] == b"\x1f\x8b"
    return etree.fromstring(gzip.decompress(raw))


def _objects_by_id(root: etree._Element) -> dict[str, etree._Element]:
    return {
        obj.get("id"): obj
        for obj in root.findall(".//dia:object", NS)
    }


def _route_points(obj: etree._Element) -> list[tuple[float, float]]:
    pts = []
    for point in obj.findall("dia:attribute[@name='orth_points']/dia:point", NS):
        x, y = point.get("val").split(",")
        pts.append((float(x), float(y)))
    return pts


def _route_orientations(obj: etree._Element) -> list[str]:
    return [
        enum.get("val")
        for enum in obj.findall(
            "dia:attribute[@name='orth_orient']/dia:enum", NS
        )
    ]


def _assert_orthogonal_route(obj: etree._Element) -> None:
    points = _route_points(obj)
    orientations = _route_orientations(obj)
    assert len(points) >= 2
    assert len(orientations) == len(points) - 1
    for (x1, y1), (x2, y2), orient in zip(points, points[1:], orientations):
        if orient == "0":
            assert y1 == pytest.approx(y2)
            assert x1 != x2
        elif orient == "1":
            assert x1 == pytest.approx(x2)
            assert y1 != y2
        else:
            pytest.fail(f"Orientación Dia inválida: {orient}")


def _connection_pairs(obj: etree._Element) -> list[tuple[str, str]]:
    return [
        (conn.get("to"), conn.get("connection"))
        for conn in obj.findall("dia:connections/dia:connection", NS)
    ]


def test_dia_generates_valid_gzipped_xml_with_nodes_edges_and_label() -> None:
    root = _export_root(_reference_payload())

    assert root.tag == f"{{{DIA_NS}}}diagram"
    paper = root.find("dia:diagramdata/dia:attribute[@name='paper']", NS)
    assert paper is not None
    assert paper.find(".//dia:string", NS).text == "#A4#"
    is_portrait = root.find(
        "dia:diagramdata/dia:attribute[@name='paper']/dia:composite/"
        "dia:attribute[@name='is_portrait']/dia:boolean",
        NS,
    )
    assert is_portrait.get("val") == "true"

    layer = root.find("dia:layer", NS)
    assert layer is not None
    assert layer.get("name") == "Background"

    types = [obj.get("type") for obj in root.findall(".//dia:object", NS)]
    assert "Flowchart - Terminal" in types
    assert "Flowchart - Box" in types
    assert "Flowchart - Diamond" in types
    assert "Flowchart - Display" in types
    assert types.count("Standard - ZigZagLine") == 4
    assert types.count("Standard - Text") == 1

    label_obj = root.find(".//dia:object[@type='Standard - Text']", NS)
    assert label_obj is not None
    assert label_obj.find(".//dia:string", NS).text == "#Sí#"
    assert label_obj.find("dia:attribute[@name='obj_bb']/dia:rectangle", NS) is not None
    assert label_obj.find("dia:attribute[@name='valign']/dia:enum", NS) is not None

    assert len(root.findall(".//dia:connection", NS)) == 8


def test_dia_gzipped_payload_is_valid_xml_with_diagram_nodes_and_connections() -> None:
    raw = DiaExporter().export(DiagramDocument.model_validate(_reference_payload()))
    assert raw[:2] == b"\x1f\x8b"

    xml_bytes = gzip.decompress(raw)
    assert xml_bytes.lstrip().startswith(b"<?xml")
    root = etree.fromstring(xml_bytes)
    assert root.tag == f"{{{DIA_NS}}}diagram"

    layer = root.find("dia:layer", NS)
    assert layer is not None
    objects = root.findall(".//dia:object", NS)
    assert len(objects) == 10  # 5 figuras + 4 aristas + 1 etiqueta "Sí"

    shape_objects = [
        obj for obj in objects if (obj.get("type") or "").startswith("Flowchart - ")
    ]
    edge_objects = [
        obj for obj in objects if obj.get("type") == "Standard - ZigZagLine"
    ]
    label_objects = [
        obj for obj in objects if obj.get("type") == "Standard - Text"
    ]
    assert len(shape_objects) == 5
    assert len(edge_objects) == 4
    assert len(label_objects) == 1

    object_ids = {obj.get("id") for obj in objects}
    connections = root.findall(".//dia:connections/dia:connection", NS)
    assert len(connections) == 8
    for connection in connections:
        assert connection.get("to") in object_ids
        assert connection.get("connection", "").isdigit()
    for edge_obj in edge_objects:
        edge_connections = edge_obj.findall("dia:connections/dia:connection", NS)
        assert len(edge_connections) == 2
        assert [conn.get("handle") for conn in edge_connections] == ["0", "1"]


def test_dia_connections_use_real_shape_connection_indices() -> None:
    root = _export_root(_reference_payload())
    objs = _objects_by_id(root)

    assert _connection_pairs(objs["E0"]) == [("O0", "14"), ("O1", "2")]
    assert _connection_pairs(objs["E1"]) == [("O1", "13"), ("O2", "0")]
    assert _connection_pairs(objs["E2"]) == [("O2", "8"), ("O3", "2")]
    assert _connection_pairs(objs["E3"]) == [("O3", "14"), ("O4", "2")]


def test_dia_connections_for_ellipse_and_data_source_and_catalog_coverage() -> None:
    payload = {
        "meta": {"title": "Conexiones", "direction": "TB"},
        "nodes": [
            {
                "id": "a",
                "order": 0,
                "type": "connector",
                "label": "A",
                "x": 100,
                "y": 40,
                "width": 96,
                "height": 96,
            },
            {
                "id": "b",
                "order": 1,
                "type": "stored_data",
                "label": "B",
                "x": 100,
                "y": 200,
                "width": 180,
                "height": 72,
            },
        ],
        "edges": [
            {"id": "e1", "source": "a", "target": "b", "sourceHandle": "bottom", "targetHandle": "top", "label": "", "type": "orthogonal"},
        ],
    }
    root = _export_root(payload)
    types = [obj.get("type") for obj in root.findall(".//dia:object", NS)]
    assert "Flowchart - Ellipse" in types
    assert "Flowchart - Data Source" in types
    edge = root.find(".//dia:object[@type='Standard - ZigZagLine']", NS)
    # Ellipse: bottom = 12; Data Source: top = 2.
    assert _connection_pairs(edge) == [("O0", "12"), ("O1", "2")]

    catalog_dia_types = {shape.dia_type for shape in SHAPE_DEFINITIONS}
    assert catalog_dia_types <= set(DIA_SHAPE_CONNECTIONS)


def test_dia_vertical_and_horizontal_forward_edges_are_straight() -> None:
    tb_root = _export_root(_reference_payload())
    tb_objs = _objects_by_id(tb_root)
    for edge_id in ("E0", "E1", "E2", "E3"):
        points = _route_points(tb_objs[edge_id])
        assert len(points) == 2
        assert _route_orientations(tb_objs[edge_id]) == ["1"]
        assert points[0][0] == pytest.approx(points[1][0])

    lr_payload = {
        "meta": {"title": "LR", "direction": "LR"},
        "nodes": [
            {
                "id": "n1",
                "order": 0,
                "type": "process",
                "label": "Uno",
                "x": 40,
                "y": 80,
                "width": 180,
                "height": 64,
            },
            {
                "id": "n2",
                "order": 1,
                "type": "process",
                "label": "Dos",
                "x": 300,
                "y": 80,
                "width": 180,
                "height": 64,
            },
        ],
        "edges": [
            {"id": "e1", "source": "n1", "target": "n2", "sourceHandle": "right", "targetHandle": "left", "label": "", "type": "orthogonal"},
        ],
    }
    lr_root = _export_root(lr_payload)
    is_portrait = lr_root.find(
        "dia:diagramdata/dia:attribute[@name='paper']/dia:composite/"
        "dia:attribute[@name='is_portrait']/dia:boolean",
        NS,
    )
    assert is_portrait.get("val") == "false"

    edge = lr_root.find(".//dia:object[@type='Standard - ZigZagLine']", NS)
    assert edge is not None
    points = _route_points(edge)
    assert len(points) == 2
    assert _route_orientations(edge) == ["0"]
    assert points[0][0] == pytest.approx(round(px_to_cm(40 + 180), 4))
    assert points[1][0] == pytest.approx(round(px_to_cm(300), 4))
    assert points[0][1] == pytest.approx(points[1][1])
    assert _connection_pairs(edge) == [("O0", "8"), ("O1", "7")]


def test_dia_bent_forward_edge_has_v_h_v_route() -> None:
    payload = _reference_payload()
    payload["nodes"][1]["x"] = 420
    root = _export_root(payload)
    edge = _objects_by_id(root)["E0"]
    points = _route_points(edge)
    assert len(points) == 4
    assert _route_orientations(edge) == ["1", "0", "1"]
    assert points[0][0] == pytest.approx(points[1][0])
    assert points[1][1] == pytest.approx(points[2][1])
    assert points[2][0] == pytest.approx(points[3][0])
    _assert_orthogonal_route(edge)


def test_dia_tb_loop_exits_right_and_returns_to_right_handle() -> None:
    payload = _reference_payload()
    payload["edges"].append(
        {
            "id": "e5",
            "source": "n3",
            "target": "n2",
            "sourceHandle": "right",
            "targetHandle": "right",
            "label": "No",
            "type": "orthogonal",
        }
    )
    root = _export_root(payload)
    objs = _objects_by_id(root)
    edge = objs["E4"]
    points = _route_points(edge)
    assert len(points) == 4
    assert _route_orientations(edge) == ["0", "1", "0"]
    assert points[1][0] == pytest.approx(points[2][0])
    assert points[1][0] > points[0][0]
    assert points[0][1] == pytest.approx(points[1][1])
    assert points[2][1] == pytest.approx(points[3][1])
    _assert_orthogonal_route(edge)
    # El rombo (O2) sale por su handle derecho (4) y la caja (O1) recibe por el suyo (8).
    assert _connection_pairs(edge) == [("O2", "4"), ("O1", "8")]

    label = objs["L4"]
    assert label.get("type") == "Standard - Text"
    assert label.find(".//dia:string", NS).text == "#No#"
    # La etiqueta se ubica sobre el segmento vertical del bucle.
    bb = label.find("dia:attribute[@name='obj_bb']/dia:rectangle", NS).get("val")
    left, top, right, bottom = bb.replace(";", ",").split(",")
    assert float(left) <= points[1][0] <= float(right)
    assert float(top) <= (points[1][1] + points[2][1]) / 2 <= float(bottom)


def test_dia_lr_loop_exits_bottom_and_returns_to_bottom_handle() -> None:
    payload = {
        "meta": {"title": "Bucle LR", "direction": "LR"},
        "nodes": [
            {
                "id": "n1",
                "order": 0,
                "type": "process",
                "label": "Uno",
                "x": 40,
                "y": 80,
                "width": 180,
                "height": 64,
            },
            {
                "id": "n2",
                "order": 1,
                "type": "process",
                "label": "Dos",
                "x": 300,
                "y": 80,
                "width": 180,
                "height": 64,
            },
        ],
        "edges": [
            {"id": "e1", "source": "n2", "target": "n1", "sourceHandle": "bottom", "targetHandle": "bottom", "label": "No", "type": "orthogonal"},
        ],
    }
    root = _export_root(payload)
    edge = root.find(".//dia:object[@type='Standard - ZigZagLine']", NS)
    assert edge is not None
    points = _route_points(edge)
    assert len(points) == 4
    assert _route_orientations(edge) == ["1", "0", "1"]
    assert points[1][1] == pytest.approx(points[2][1])
    assert points[1][1] > points[0][1]
    assert points[0][0] == pytest.approx(points[1][0])
    assert points[2][0] == pytest.approx(points[3][0])
    _assert_orthogonal_route(edge)
    assert _connection_pairs(edge) == [("O1", "13"), ("O0", "13")]


def test_dia_edge_and_label_metadata_are_complete() -> None:
    root = _export_root(_reference_payload())
    edge = _objects_by_id(root)["E2"]

    end_arrow = edge.find("dia:attribute[@name='end_arrow']/dia:enum", NS)
    assert end_arrow is not None and end_arrow.get("val") == "3"
    assert edge.find("dia:attribute[@name='autorouting']/dia:boolean", NS).get("val") == "false"
    assert edge.find("dia:attribute[@name='obj_bb']/dia:rectangle", NS) is not None
    assert edge.find("dia:attribute[@name='line_color']/dia:color", NS).get("val") == "#334155"
    assert edge.find("dia:attribute[@name='line_width']/dia:real", NS) is not None


def test_dia_supports_all_31_shapes_with_expected_types_and_styles() -> None:
    nodes = [
        {
            "id": f"s_{i}",
            "order": i,
            "type": shape.type,
            "label": shape.name_es,
            "x": (i % 7) * 220,
            "y": (i // 7) * 140,
            "width": 180,
            "height": 88,
            **(
                {"style": {"fill": "#FF0000", "stroke": "#00FF00", "textColor": "#0000FF"}}
                if i == 0
                else {}
            ),
        }
        for i, shape in enumerate(SHAPE_DEFINITIONS)
    ]
    payload = {
        "meta": {"title": "Catálogo 31 Dia", "direction": "TB"},
        "nodes": nodes,
        "edges": [],
    }
    root = _export_root(payload)
    objects = root.findall(".//dia:object", NS)
    assert len(objects) == len(SHAPE_DEFINITIONS)
    assert [obj.get("type") for obj in objects] == [
        shape.dia_type for shape in SHAPE_DEFINITIONS
    ]

    first = objects[0]
    assert first.find("dia:attribute[@name='inner_color']/dia:color", NS).get("val") == "#ff0000"
    assert first.find("dia:attribute[@name='border_color']/dia:color", NS).get("val") == "#00ff00"
    text_comp = first.find("dia:attribute[@name='text']/dia:composite", NS)
    assert text_comp is not None
    assert text_comp.find("dia:attribute[@name='color']/dia:color", NS).get("val") == "#0000ff"
    assert text_comp.find("dia:attribute[@name='font']/dia:font", NS) is not None
    assert text_comp.find("dia:attribute[@name='string']/dia:string", NS).text == f"#{SHAPE_DEFINITIONS[0].name_es}#"

    second = objects[1]
    assert second.find("dia:attribute[@name='inner_color']/dia:color", NS).get("val") == "#4472c4"
    assert second.find("dia:attribute[@name='border_color']/dia:color", NS).get("val") == "#2f5597"
    assert second.find("dia:attribute[@name='text']/dia:composite/dia:attribute[@name='color']/dia:color", NS).get("val") == "#ffffff"


def test_dia_stress_exports_31_shapes_with_edges_and_connections() -> None:
    nodes = [
        {
            "id": f"s_{i}",
            "order": i,
            "type": shape.type,
            "label": shape.name_es,
            "x": (i % 4) * 260,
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
        "meta": {"title": "Estrés 31 Dia", "direction": "TB"},
        "nodes": nodes,
        "edges": edges,
    }

    raw = DiaExporter().export(DiagramDocument.model_validate(payload))
    assert raw[:2] == b"\x1f\x8b"
    root = etree.fromstring(gzip.decompress(raw))
    assert root.tag == f"{{{DIA_NS}}}diagram"

    objects = root.findall(".//dia:object", NS)
    shape_objects = [
        obj for obj in objects if (obj.get("type") or "").startswith("Flowchart - ")
    ]
    edge_objects = [
        obj for obj in objects if obj.get("type") == "Standard - ZigZagLine"
    ]
    label_objects = [
        obj for obj in objects if obj.get("type") == "Standard - Text"
    ]

    assert [obj.get("type") for obj in shape_objects] == [
        shape.dia_type for shape in SHAPE_DEFINITIONS
    ]
    assert len(edge_objects) == len(edges)
    assert len(label_objects) == 1
    assert label_objects[0].find(".//dia:string", NS).text == "#No#"
    assert len(objects) == len(nodes) + len(edges) + 1

    shape_ids = {obj.get("id") for obj in shape_objects}
    for edge_obj in edge_objects:
        connections = edge_obj.findall("dia:connections/dia:connection", NS)
        assert len(connections) == 2
        assert [conn.get("handle") for conn in connections] == ["0", "1"]
        assert all(conn.get("to") in shape_ids for conn in connections)
        assert all(int(conn.get("connection")) >= 0 for conn in connections)
        _assert_orthogonal_route(edge_obj)

    assert len(root.findall(".//dia:connections/dia:connection", NS)) == len(edges) * 2
    loop_edge = _objects_by_id(root)[f"E{len(nodes) - 1}"]
    # Decisión (O2) sale por right=4 hacia el proceso (O1), que recibe por right=8.
    assert _connection_pairs(loop_edge) == [("O2", "4"), ("O1", "8")]

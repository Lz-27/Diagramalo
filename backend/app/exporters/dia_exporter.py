"""Exportador de DiagramDocument a formato Dia (.dia) — XML comprimido con gzip."""

from __future__ import annotations

import gzip
import math
from typing import Dict, Iterable, List, Tuple

from lxml import etree

from app.domain.ir_models import DiagramDocument, DiagramEdge, DiagramNode, Handle
from app.domain.shape_registry import get_shape
from app.exporters.base import DiagramExporter
from app.exporters.units import px_to_cm

DIA_NS = "http://www.lysator.liu.se/~alla/dia/"
DIA_OBJECT_VERSION = "0"
DIA_LINE_VERSION = "1"

# Dia ArrowType: 3 = ARROW_FILLED_TRIANGLE (flecha triangular estándar).
DIA_ARROW_FILLED_TRIANGLE = 3
DIA_EDGE_COLOR = "#334155"
DIA_LABEL_COLOR = "#1e293b"
DIA_LOOP_OFFSET_PX = 28.0

# Índices de conexión de cada tipo de objeto Flowchart en Dia.
# Proceden de la lista <connections> de los .shape oficiales y de box.c,
# diamond.c, ellipse.c y parallelogram.c para los objetos nativos.
DIA_SHAPE_CONNECTIONS: Dict[str, Dict[Handle, int]] = {
    "Flowchart - Box": {"top": 2, "right": 8, "bottom": 13, "left": 7},
    "Flowchart - Diamond": {"top": 0, "right": 4, "bottom": 8, "left": 12},
    "Flowchart - Parallelogram": {"top": 2, "right": 8, "bottom": 13, "left": 7},
    "Flowchart - Ellipse": {"top": 4, "right": 0, "bottom": 12, "left": 8},
    "Flowchart - Terminal": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Display": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Document": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Preparation": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Manual Input": {"top": 2, "right": 10, "bottom": 14, "left": 5},
    "Flowchart - Manual Operation": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Off Page Connector": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Punched Card": {"top": 3, "right": 11, "bottom": 15, "left": 7},
    "Flowchart - Punched Tape": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Internal Storage": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Predefined Process": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Magnetic Disk": {"top": 2, "right": 10, "bottom": 14, "left": 7},
    "Flowchart - Magnetic Drum": {"top": 2, "right": 10, "bottom": 14, "left": 6},
    "Flowchart - Magnetic Tape": {"top": 2, "right": 4, "bottom": 6, "left": 0},
    "Flowchart - Or": {"top": 2, "right": 4, "bottom": 6, "left": 0},
    "Flowchart - Summing Junction": {"top": 2, "right": 4, "bottom": 6, "left": 0},
    "Flowchart - Collate": {"top": 2, "right": 9, "bottom": 13, "left": 5},
    "Flowchart - Extract": {"top": 8, "right": 10, "bottom": 2, "left": 6},
    "Flowchart - Merge": {"top": 2, "right": 10, "bottom": 8, "left": 6},
    "Flowchart - Sort": {"top": 0, "right": 12, "bottom": 8, "left": 4},
    "Flowchart - Delay": {"top": 3, "right": 10, "bottom": 15, "left": 6},
    "Flowchart - Data Source": {"top": 2, "right": 10, "bottom": 14, "left": 6},
}

DIA_DEFAULT_CONNECTIONS = DIA_SHAPE_CONNECTIONS["Flowchart - Box"]


def _qn(tag: str) -> str:
    return f"{{{DIA_NS}}}{tag}"


def _num(value: float) -> str:
    text = f"{round(value, 4):.4f}".rstrip("0").rstrip(".")
    return "0" if text in ("", "-0") else text


def _cm(px: float) -> float:
    return round(px_to_cm(px), 4)


def _dia_color(value: str, fallback: str) -> str:
    cleaned = (value or "").strip().lstrip("#").lower()
    if len(cleaned) == 6 and all(c in "0123456789abcdef" for c in cleaned):
        return f"#{cleaned}"
    return f"#{fallback.lower()}"


def _handle_point_px(node: DiagramNode, handle: Handle) -> Tuple[float, float]:
    if handle == "top":
        return (node.x + node.width / 2.0, node.y)
    if handle == "bottom":
        return (node.x + node.width / 2.0, node.y + node.height)
    if handle == "left":
        return (node.x, node.y + node.height / 2.0)
    return (node.x + node.width, node.y + node.height / 2.0)


def _add_attr_point(parent: etree._Element, name: str, x: float, y: float) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(attr, _qn("point"), val=f"{_num(x)},{_num(y)}")


def _add_attr_rectangle(
    parent: etree._Element,
    name: str,
    left: float,
    top: float,
    right: float,
    bottom: float,
) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(
        attr,
        _qn("rectangle"),
        val=f"{_num(left)},{_num(top)};{_num(right)},{_num(bottom)}",
    )


def _add_attr_real(parent: etree._Element, name: str, val: float) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(attr, _qn("real"), val=_num(val))


def _add_attr_bool(parent: etree._Element, name: str, val: bool) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(attr, _qn("boolean"), val="true" if val else "false")


def _add_attr_color(parent: etree._Element, name: str, val: str) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(attr, _qn("color"), val=val)


def _add_attr_enum(parent: etree._Element, name: str, val: int) -> None:
    attr = etree.SubElement(parent, _qn("attribute"), name=name)
    etree.SubElement(attr, _qn("enum"), val=str(val))


def _add_text_attribute(
    parent: etree._Element,
    text: str,
    *,
    height: float,
    pos_x: float,
    pos_y: float,
    color: str,
) -> None:
    text_attr = etree.SubElement(parent, _qn("attribute"), name="text")
    text_comp = etree.SubElement(text_attr, _qn("composite"), type="text")

    str_attr = etree.SubElement(text_comp, _qn("attribute"), name="string")
    etree.SubElement(str_attr, _qn("string")).text = text

    font_attr = etree.SubElement(text_comp, _qn("attribute"), name="font")
    etree.SubElement(font_attr, _qn("font"), family="sans", style="0", name="Helvetica")

    _add_attr_real(text_comp, "height", height)
    _add_attr_point(text_comp, "pos", pos_x, pos_y)
    _add_attr_color(text_comp, "color", color)
    _add_attr_enum(text_comp, "alignment", 1)


def _simplify_orthogonal(points: Iterable[Tuple[float, float]]) -> List[Tuple[float, float]]:
    """Elimina puntos duplicados y vértices colineales de una polilínea ortogonal."""
    cleaned: List[Tuple[float, float]] = []
    for x, y in points:
        point = (round(x, 4), round(y, 4))
        if cleaned and cleaned[-1] == point:
            continue
        if len(cleaned) >= 2:
            a, b = cleaned[-2], cleaned[-1]
            same_x = a[0] == b[0] == point[0]
            same_y = a[1] == b[1] == point[1]
            if same_x or same_y:
                cleaned[-1] = point
                continue
        cleaned.append(point)
    return cleaned


def _orthogonal_route_px(
    edge: DiagramEdge,
    src_node: DiagramNode,
    tgt_node: DiagramNode,
) -> List[Tuple[float, float]]:
    """Calcula una ruta ortogonal simple (px) entre los handles de la arista."""
    sx, sy = _handle_point_px(src_node, edge.source_handle)
    tx, ty = _handle_point_px(tgt_node, edge.target_handle)
    source_handle = edge.source_handle
    target_handle = edge.target_handle
    src_horizontal = source_handle in ("left", "right")
    tgt_horizontal = target_handle in ("left", "right")

    if (
        abs(sx - tx) < 0.5
        and not src_horizontal
        and not tgt_horizontal
    ) or (
        abs(sy - ty) < 0.5
        and src_horizontal
        and tgt_horizontal
    ):
        return [(sx, sy), (tx, ty)]

    if source_handle == target_handle:
        if source_handle == "right":
            loop_x = max(sx, tx) + DIA_LOOP_OFFSET_PX
            return [(sx, sy), (loop_x, sy), (loop_x, ty), (tx, ty)]
        if source_handle == "left":
            loop_x = min(sx, tx) - DIA_LOOP_OFFSET_PX
            return [(sx, sy), (loop_x, sy), (loop_x, ty), (tx, ty)]
        if source_handle == "bottom":
            loop_y = max(sy, ty) + DIA_LOOP_OFFSET_PX
            return [(sx, sy), (sx, loop_y), (tx, loop_y), (tx, ty)]
        loop_y = min(sy, ty) - DIA_LOOP_OFFSET_PX
        return [(sx, sy), (sx, loop_y), (tx, loop_y), (tx, ty)]

    if src_horizontal and tgt_horizontal:
        mid_x = (sx + tx) / 2.0
        return [(sx, sy), (mid_x, sy), (mid_x, ty), (tx, ty)]
    if not src_horizontal and not tgt_horizontal:
        mid_y = (sy + ty) / 2.0
        return [(sx, sy), (sx, mid_y), (tx, mid_y), (tx, ty)]
    if src_horizontal:
        return [(sx, sy), (tx, sy), (tx, ty)]
    return [(sx, sy), (sx, ty), (tx, ty)]


def _route_points_cm(
    edge: DiagramEdge,
    src_node: DiagramNode,
    tgt_node: DiagramNode,
) -> List[Tuple[float, float]]:
    raw_points = _orthogonal_route_px(edge, src_node, tgt_node)
    points_cm = _simplify_orthogonal((_cm(x), _cm(y)) for x, y in raw_points)
    if len(points_cm) < 2:
        x, y = points_cm[0] if points_cm else (0.0, 0.0)
        points_cm = [(x, y), (round(x + 0.01, 4), y)]
    return points_cm


def _polyline_midpoint(points: List[Tuple[float, float]]) -> Tuple[float, float]:
    lengths = [
        math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:])
    ]
    total = sum(lengths)
    if total <= 0:
        return points[0]
    remaining = total / 2.0
    for (a, b), segment_length in zip(zip(points, points[1:]), lengths):
        if segment_length > 0 and remaining <= segment_length:
            t = remaining / segment_length
            return (
                a[0] + (b[0] - a[0]) * t,
                a[1] + (b[1] - a[1]) * t,
            )
        remaining -= segment_length
    return points[-1]


def _connection_index(dia_type: str, handle: Handle) -> int:
    mapping = DIA_SHAPE_CONNECTIONS.get(dia_type, DIA_DEFAULT_CONNECTIONS)
    return mapping[handle]


class DiaExporter(DiagramExporter):
    """Genera un archivo .dia válido (XML Dia comprimido con gzip)."""

    @property
    def media_type(self) -> str:
        return "application/x-dia-diagram"

    @property
    def file_extension(self) -> str:
        return "dia"

    def export(self, doc: DiagramDocument) -> bytes:
        root = etree.Element(_qn("diagram"), nsmap={"dia": DIA_NS})
        is_portrait = doc.meta.direction != "LR"

        diagramdata = etree.SubElement(root, _qn("diagramdata"))
        _add_attr_color(diagramdata, "background", "#ffffff")
        paper = etree.SubElement(diagramdata, _qn("attribute"), name="paper")
        paper_comp = etree.SubElement(paper, _qn("composite"), type="paper")
        name_attr = etree.SubElement(paper_comp, _qn("attribute"), name="name")
        etree.SubElement(name_attr, _qn("string")).text = "#A4#"
        for margin_name in ("tmargin", "bmargin", "lmargin", "rmargin"):
            _add_attr_real(paper_comp, margin_name, 2.8222)
        _add_attr_bool(paper_comp, "is_portrait", is_portrait)
        _add_attr_real(paper_comp, "scaling", 1.0)
        _add_attr_bool(paper_comp, "fitto", False)

        layer = etree.SubElement(
            root,
            _qn("layer"),
            name="Background",
            visible="true",
            active="true",
        )

        node_dia_ids: Dict[str, str] = {}
        nodes_by_id: Dict[str, DiagramNode] = {}

        for idx, node in enumerate(doc.nodes):
            obj_id = f"O{idx}"
            node_dia_ids[node.id] = obj_id
            nodes_by_id[node.id] = node
            layer.append(self._build_node_object(node, obj_id))

        for idx, edge in enumerate(doc.edges):
            src_node = nodes_by_id.get(edge.source)
            tgt_node = nodes_by_id.get(edge.target)
            if not src_node or not tgt_node:
                continue

            route = _route_points_cm(edge, src_node, tgt_node)
            layer.append(
                self._build_edge_object(
                    edge=edge,
                    edge_obj_id=f"E{idx}",
                    src_obj_id=node_dia_ids[edge.source],
                    tgt_obj_id=node_dia_ids[edge.target],
                    src_node=src_node,
                    tgt_node=tgt_node,
                    route=route,
                )
            )

            label = edge.label.strip()
            if label:
                layer.append(
                    self._build_edge_label_object(
                        label=label,
                        label_obj_id=f"L{idx}",
                        route=route,
                    )
                )

        xml_bytes = etree.tostring(
            root,
            xml_declaration=True,
            encoding="UTF-8",
            pretty_print=True,
        )
        return gzip.compress(xml_bytes, mtime=0)

    def _build_node_object(self, node: DiagramNode, obj_id: str) -> etree._Element:
        shape_def = get_shape(node.type)
        x = _cm(node.x)
        y = _cm(node.y)
        w = _cm(node.width)
        h = _cm(node.height)

        fill_hex = _dia_color(node.style.fill if node.style else "", "4472c4")
        stroke_hex = _dia_color(node.style.stroke if node.style else "", "2f5597")
        text_hex = _dia_color(node.style.text_color if node.style else "", "ffffff")

        obj = etree.Element(
            _qn("object"),
            type=shape_def.dia_type,
            version=DIA_OBJECT_VERSION,
            id=obj_id,
        )
        _add_attr_point(obj, "obj_pos", x, y)
        _add_attr_rectangle(obj, "obj_bb", x - 0.05, y - 0.05, x + w + 0.05, y + h + 0.05)
        _add_attr_point(obj, "elem_corner", x, y)
        _add_attr_real(obj, "elem_width", w)
        _add_attr_real(obj, "elem_height", h)
        _add_attr_real(obj, "border_width", 0.08)
        _add_attr_color(obj, "border_color", stroke_hex)
        _add_attr_color(obj, "inner_color", fill_hex)
        _add_attr_bool(obj, "show_background", True)

        text_height = 0.7
        _add_text_attribute(
            obj,
            f"#{node.label}#",
            height=text_height,
            pos_x=round(x + w / 2.0, 4),
            pos_y=round(y + h / 2.0 + text_height * 0.3, 4),
            color=text_hex,
        )
        return obj

    def _build_edge_object(
        self,
        *,
        edge: DiagramEdge,
        edge_obj_id: str,
        src_obj_id: str,
        tgt_obj_id: str,
        src_node: DiagramNode,
        tgt_node: DiagramNode,
        route: List[Tuple[float, float]],
    ) -> etree._Element:
        obj = etree.Element(
            _qn("object"),
            type="Standard - ZigZagLine",
            version=DIA_LINE_VERSION,
            id=edge_obj_id,
        )
        _add_attr_point(obj, "obj_pos", route[0][0], route[0][1])
        xs = [p[0] for p in route]
        ys = [p[1] for p in route]
        _add_attr_rectangle(
            obj,
            "obj_bb",
            min(xs) - 0.05,
            min(ys) - 0.05,
            max(xs) + 0.05,
            max(ys) + 0.05,
        )

        pts_attr = etree.SubElement(obj, _qn("attribute"), name="orth_points")
        for px, py in route:
            etree.SubElement(pts_attr, _qn("point"), val=f"{_num(px)},{_num(py)}")

        orient_attr = etree.SubElement(obj, _qn("attribute"), name="orth_orient")
        for (x1, y1), (x2, y2) in zip(route, route[1:]):
            vertical = abs(y2 - y1) > abs(x2 - x1)
            etree.SubElement(orient_attr, _qn("enum"), val="1" if vertical else "0")

        _add_attr_bool(obj, "autorouting", False)
        _add_attr_enum(obj, "end_arrow", DIA_ARROW_FILLED_TRIANGLE)
        _add_attr_real(obj, "end_arrow_length", 0.4)
        _add_attr_real(obj, "end_arrow_width", 0.5)
        _add_attr_color(obj, "line_color", DIA_EDGE_COLOR)
        _add_attr_real(obj, "line_width", 0.08)

        src_dia_type = get_shape(src_node.type).dia_type
        tgt_dia_type = get_shape(tgt_node.type).dia_type
        conns = etree.SubElement(obj, _qn("connections"))
        etree.SubElement(
            conns,
            _qn("connection"),
            handle="0",
            to=src_obj_id,
            connection=str(_connection_index(src_dia_type, edge.source_handle)),
        )
        etree.SubElement(
            conns,
            _qn("connection"),
            handle="1",
            to=tgt_obj_id,
            connection=str(_connection_index(tgt_dia_type, edge.target_handle)),
        )
        return obj

    def _build_edge_label_object(
        self,
        *,
        label: str,
        label_obj_id: str,
        route: List[Tuple[float, float]],
    ) -> etree._Element:
        mid_x, mid_y = _polyline_midpoint(route)
        mid_x, mid_y = round(mid_x, 4), round(mid_y, 4)
        text_height = 0.55
        estimated_width = max(text_height, len(label) * text_height * 0.58)

        obj = etree.Element(
            _qn("object"),
            type="Standard - Text",
            version=DIA_LINE_VERSION,
            id=label_obj_id,
        )
        _add_attr_point(obj, "obj_pos", mid_x, mid_y + text_height * 0.3)
        _add_attr_rectangle(
            obj,
            "obj_bb",
            mid_x - estimated_width / 2.0,
            mid_y - text_height / 2.0,
            mid_x + estimated_width / 2.0,
            mid_y + text_height / 2.0,
        )
        _add_text_attribute(
            obj,
            f"#{label}#",
            height=text_height,
            pos_x=mid_x,
            pos_y=round(mid_y + text_height * 0.3, 4),
            color=DIA_LABEL_COLOR,
        )
        _add_attr_enum(obj, "valign", 3)
        return obj

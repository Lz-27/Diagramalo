"""Exportador de DiagramDocument a Microsoft Word (.docx) usando OOXML / DrawingML."""

from __future__ import annotations

from io import BytesIO
from typing import Callable, Dict, Tuple

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.shared import Emu, Pt
from lxml import etree

from app.domain.ir_models import DiagramDocument, DiagramEdge, DiagramNode, Handle
from app.domain.shape_registry import get_shape
from app.exporters.base import DiagramExporter
from app.exporters.units import (
    DEFAULT_MARGIN_CM,
    DEFAULT_PAGE_SIZE,
    cm_to_emu,
    choose_orientation,
    fit_to_page,
    page_size_emu,
    px_to_emu,
)

# Constantes OOXML
NS_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS_WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
NS_WPG = "http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
NS_WPS = "http://schemas.microsoft.com/office/word/2010/wordprocessingShape"

NSMAP_DRAWING = {
    "w": NS_W,
    "wp": NS_WP,
    "a": NS_A,
    "wpg": NS_WPG,
    "wps": NS_WPS,
}

# Índices de sitios de conexión estándar en formas flowChart* de OOXML:
# 0 = top, 1 = left, 2 = bottom, 3 = right
OOXML_HANDLE_IDX: Dict[Handle, int] = {
    "top": 0,
    "left": 1,
    "bottom": 2,
    "right": 3,
}

TITLE_RESERVE_CM = 1.0
ALIGN_TOLERANCE_PX = 0.75
NODE_FONT_HALF_POINTS = 20
LABEL_FONT_HALF_POINTS = 16


def _qn(ns: str, tag: str) -> str:
    return f"{{{ns}}}{tag}"


def _hex_color(value: str, fallback: str) -> str:
    cleaned = (value or "").strip().lstrip("#").upper()
    if len(cleaned) == 6 and all(c in "0123456789ABCDEF" for c in cleaned):
        return cleaned
    return fallback


def _handle_point(node: DiagramNode, handle: Handle) -> Tuple[float, float]:
    if handle == "top":
        return (node.x + node.width / 2.0, node.y)
    if handle == "bottom":
        return (node.x + node.width / 2.0, node.y + node.height)
    if handle == "left":
        return (node.x, node.y + node.height / 2.0)
    return (node.x + node.width, node.y + node.height / 2.0)


class DocxExporter(DiagramExporter):
    """Genera un archivo .docx con grupo DrawingML nativo (figuras + conectores anclados)."""

    @property
    def media_type(self) -> str:
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    @property
    def file_extension(self) -> str:
        return "docx"

    def export(self, doc: DiagramDocument) -> bytes:
        word_doc = Document()
        section = word_doc.sections[0]
        has_title = bool(doc.meta.title.strip())
        title_reserve = TITLE_RESERVE_CM if has_title else 0.0

        if doc.nodes:
            min_x = min(n.x for n in doc.nodes)
            min_y = min(n.y for n in doc.nodes)
            max_x = max(n.x + n.width for n in doc.nodes)
            max_y = max(n.y + n.height for n in doc.nodes)
            diagram_w_px = max(max_x - min_x, 1.0)
            diagram_h_px = max(max_y - min_y, 1.0)
            orientation = choose_orientation(
                doc.meta.direction, diagram_w_px, diagram_h_px
            )
            fit = fit_to_page(
                diagram_w_px,
                diagram_h_px,
                page=DEFAULT_PAGE_SIZE,
                orientation=orientation,
                margin_cm=DEFAULT_MARGIN_CM,
                vertical_reserve_cm=title_reserve,
            )
            page_width_emu = fit.page_width_emu
            page_height_emu = fit.page_height_emu
            margin_emu = fit.margin_emu
        else:
            orientation = "portrait"
            fit = None
            page_width_emu, page_height_emu = page_size_emu(
                DEFAULT_PAGE_SIZE, orientation
            )
            margin_emu = cm_to_emu(DEFAULT_MARGIN_CM)

        # La orientación se asigna antes de fijar dimensiones para que
        # python-docx no intercambie ancho/alto de forma inesperada.
        section.orientation = (
            WD_ORIENT.LANDSCAPE if orientation == "landscape" else WD_ORIENT.PORTRAIT
        )
        section.page_width = Emu(page_width_emu)
        section.page_height = Emu(page_height_emu)
        section.top_margin = Emu(margin_emu)
        section.bottom_margin = Emu(margin_emu)
        section.left_margin = Emu(margin_emu)
        section.right_margin = Emu(margin_emu)

        if has_title:
            heading = word_doc.add_heading(doc.meta.title, level=2)
            heading.paragraph_format.space_after = Pt(6)

        if not doc.nodes or fit is None:
            word_doc.add_paragraph("Diagrama vacío.")
            return self._save(word_doc)

        scale = fit.scale
        node_font_hp = max(14, min(NODE_FONT_HALF_POINTS, round(NODE_FONT_HALF_POINTS * scale)))
        label_font_hp = max(12, min(LABEL_FONT_HALF_POINTS, round(LABEL_FONT_HALF_POINTS * scale)))

        def to_emu_x(px: float) -> int:
            return px_to_emu((px - min_x) * scale)

        def to_emu_y(px: float) -> int:
            return px_to_emu((px - min_y) * scale)

        def to_emu_dim(px: float) -> int:
            return max(px_to_emu(px * scale), 1)

        drawing_el = self._build_drawing_element(
            doc=doc,
            canvas_w_emu=fit.canvas_width_emu,
            canvas_h_emu=fit.canvas_height_emu,
            to_emu_x=to_emu_x,
            to_emu_y=to_emu_y,
            to_emu_dim=to_emu_dim,
            node_font_hp=node_font_hp,
            label_font_hp=label_font_hp,
        )

        paragraph = word_doc.add_paragraph()
        run = paragraph.add_run()
        run._r.append(drawing_el)
        return self._save(word_doc)

    @staticmethod
    def _save(word_doc: Document) -> bytes:
        buf = BytesIO()
        word_doc.save(buf)
        return buf.getvalue()

    def _build_drawing_element(
        self,
        *,
        doc: DiagramDocument,
        canvas_w_emu: int,
        canvas_h_emu: int,
        to_emu_x: Callable[[float], int],
        to_emu_y: Callable[[float], int],
        to_emu_dim: Callable[[float], int],
        node_font_hp: int,
        label_font_hp: int,
    ) -> etree._Element:
        drawing = etree.Element(_qn(NS_W, "drawing"), nsmap=NSMAP_DRAWING)
        inline = etree.SubElement(
            drawing,
            _qn(NS_WP, "inline"),
            distT="0",
            distB="0",
            distL="0",
            distR="0",
        )
        etree.SubElement(
            inline, _qn(NS_WP, "extent"), cx=str(canvas_w_emu), cy=str(canvas_h_emu)
        )
        etree.SubElement(inline, _qn(NS_WP, "effectExtent"), l="0", t="0", r="0", b="0")
        etree.SubElement(inline, _qn(NS_WP, "docPr"), id="1", name="DiagramaFlowchart")
        etree.SubElement(inline, _qn(NS_WP, "cNvGraphicFramePr"))

        graphic = etree.SubElement(inline, _qn(NS_A, "graphic"))
        graphic_data = etree.SubElement(
            graphic,
            _qn(NS_A, "graphicData"),
            uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup",
        )

        wgp = etree.SubElement(graphic_data, _qn(NS_WPG, "wgp"))
        etree.SubElement(wgp, _qn(NS_WPG, "cNvGrpSpPr"))

        grp_sp_pr = etree.SubElement(wgp, _qn(NS_WPG, "grpSpPr"))
        xfrm = etree.SubElement(grp_sp_pr, _qn(NS_A, "xfrm"))
        etree.SubElement(xfrm, _qn(NS_A, "off"), x="0", y="0")
        etree.SubElement(xfrm, _qn(NS_A, "ext"), cx=str(canvas_w_emu), cy=str(canvas_h_emu))
        etree.SubElement(xfrm, _qn(NS_A, "chOff"), x="0", y="0")
        etree.SubElement(
            xfrm, _qn(NS_A, "chExt"), cx=str(canvas_w_emu), cy=str(canvas_h_emu)
        )

        # Asignar IDs numéricos únicos secuenciales (docPr=1, grupo=2, nodos y conectores >= 10)
        next_id = 10
        node_ooxml_ids: Dict[str, int] = {}
        nodes_by_id: Dict[str, DiagramNode] = {}

        for node in doc.nodes:
            shape_id = next_id
            next_id += 1
            node_ooxml_ids[node.id] = shape_id
            nodes_by_id[node.id] = node

            wgp.append(
                self._build_shape_node(
                    node=node,
                    shape_id=shape_id,
                    x_emu=to_emu_x(node.x),
                    y_emu=to_emu_y(node.y),
                    w_emu=to_emu_dim(node.width),
                    h_emu=to_emu_dim(node.height),
                    font_half_points=node_font_hp,
                )
            )

        for edge in doc.edges:
            src_node = nodes_by_id.get(edge.source)
            tgt_node = nodes_by_id.get(edge.target)
            if not src_node or not tgt_node:
                continue

            cxn_id = next_id
            next_id += 1
            wgp.append(
                self._build_connector(
                    edge=edge,
                    cxn_id=cxn_id,
                    src_ooxml_id=node_ooxml_ids[edge.source],
                    tgt_ooxml_id=node_ooxml_ids[edge.target],
                    src_node=src_node,
                    tgt_node=tgt_node,
                    to_emu_x=to_emu_x,
                    to_emu_y=to_emu_y,
                )
            )

            if edge.label.strip():
                label_id = next_id
                next_id += 1
                wgp.append(
                    self._build_edge_label(
                        edge=edge,
                        label_id=label_id,
                        src_node=src_node,
                        tgt_node=tgt_node,
                        to_emu_x=to_emu_x,
                        to_emu_y=to_emu_y,
                        to_emu_dim=to_emu_dim,
                        font_half_points=label_font_hp,
                    )
                )

        return drawing

    def _build_shape_node(
        self,
        *,
        node: DiagramNode,
        shape_id: int,
        x_emu: int,
        y_emu: int,
        w_emu: int,
        h_emu: int,
        font_half_points: int,
    ) -> etree._Element:
        shape_def = get_shape(node.type)
        fill_hex = _hex_color(node.style.fill if node.style else "", "4472C4")
        stroke_hex = _hex_color(node.style.stroke if node.style else "", "2F5597")
        text_hex = _hex_color(node.style.text_color if node.style else "", "FFFFFF")

        wsp = etree.Element(_qn(NS_WPS, "wsp"))
        etree.SubElement(wsp, _qn(NS_WPS, "cNvPr"), id=str(shape_id), name=node.id)
        etree.SubElement(wsp, _qn(NS_WPS, "cNvSpPr"))

        sp_pr = etree.SubElement(wsp, _qn(NS_WPS, "spPr"))
        xfrm = etree.SubElement(sp_pr, _qn(NS_A, "xfrm"))
        etree.SubElement(xfrm, _qn(NS_A, "off"), x=str(x_emu), y=str(y_emu))
        etree.SubElement(xfrm, _qn(NS_A, "ext"), cx=str(w_emu), cy=str(h_emu))

        prst_geom = etree.SubElement(sp_pr, _qn(NS_A, "prstGeom"), prst=shape_def.ooxml_preset)
        etree.SubElement(prst_geom, _qn(NS_A, "avLst"))

        solid_fill = etree.SubElement(sp_pr, _qn(NS_A, "solidFill"))
        etree.SubElement(solid_fill, _qn(NS_A, "srgbClr"), val=fill_hex)

        ln = etree.SubElement(sp_pr, _qn(NS_A, "ln"), w="12700")
        ln_fill = etree.SubElement(ln, _qn(NS_A, "solidFill"))
        etree.SubElement(ln_fill, _qn(NS_A, "srgbClr"), val=stroke_hex)

        txbx = etree.SubElement(wsp, _qn(NS_WPS, "txbx"))
        txbx_content = etree.SubElement(txbx, _qn(NS_W, "txbxContent"))
        p = etree.SubElement(txbx_content, _qn(NS_W, "p"))
        p_pr = etree.SubElement(p, _qn(NS_W, "pPr"))
        etree.SubElement(p_pr, _qn(NS_W, "jc"), **{_qn(NS_W, "val"): "center"})

        r = etree.SubElement(p, _qn(NS_W, "r"))
        r_pr = etree.SubElement(r, _qn(NS_W, "rPr"))
        etree.SubElement(r_pr, _qn(NS_W, "color"), **{_qn(NS_W, "val"): text_hex})
        etree.SubElement(
            r_pr, _qn(NS_W, "sz"), **{_qn(NS_W, "val"): str(font_half_points)}
        )
        t = etree.SubElement(r, _qn(NS_W, "t"))
        t.text = node.label

        etree.SubElement(
            wsp,
            _qn(NS_WPS, "bodyPr"),
            rot="0",
            vert="horz",
            wrap="square",
            lIns="45720",
            tIns="27432",
            rIns="45720",
            bIns="27432",
            anchor="ctr",
        )
        return wsp

    def _build_connector(
        self,
        *,
        edge: DiagramEdge,
        cxn_id: int,
        src_ooxml_id: int,
        tgt_ooxml_id: int,
        src_node: DiagramNode,
        tgt_node: DiagramNode,
        to_emu_x: Callable[[float], int],
        to_emu_y: Callable[[float], int],
    ) -> etree._Element:
        sx, sy = _handle_point(src_node, edge.source_handle)
        tx, ty = _handle_point(tgt_node, edge.target_handle)
        aligned = (
            abs(sx - tx) <= ALIGN_TOLERANCE_PX or abs(sy - ty) <= ALIGN_TOLERANCE_PX
        )

        sx_emu, sy_emu = to_emu_x(sx), to_emu_y(sy)
        tx_emu, ty_emu = to_emu_x(tx), to_emu_y(ty)
        dx_emu = tx_emu - sx_emu
        dy_emu = ty_emu - sy_emu

        x_emu = min(sx_emu, tx_emu)
        y_emu = min(sy_emu, ty_emu)
        w_emu = max(abs(dx_emu), 1)
        h_emu = max(abs(dy_emu), 1)

        wsp = etree.Element(_qn(NS_WPS, "wsp"))
        etree.SubElement(wsp, _qn(NS_WPS, "cNvPr"), id=str(cxn_id), name=edge.id)

        c_nv_cn_pr = etree.SubElement(wsp, _qn(NS_WPS, "cNvCnPr"))
        etree.SubElement(
            c_nv_cn_pr,
            _qn(NS_A, "stCxn"),
            id=str(src_ooxml_id),
            idx=str(OOXML_HANDLE_IDX[edge.source_handle]),
        )
        etree.SubElement(
            c_nv_cn_pr,
            _qn(NS_A, "endCxn"),
            id=str(tgt_ooxml_id),
            idx=str(OOXML_HANDLE_IDX[edge.target_handle]),
        )

        sp_pr = etree.SubElement(wsp, _qn(NS_WPS, "spPr"))
        xfrm_attrs = {}
        if dx_emu < 0:
            xfrm_attrs["flipH"] = "1"
        if dy_emu < 0:
            xfrm_attrs["flipV"] = "1"
        xfrm = etree.SubElement(sp_pr, _qn(NS_A, "xfrm"), **xfrm_attrs)
        etree.SubElement(xfrm, _qn(NS_A, "off"), x=str(x_emu), y=str(y_emu))
        etree.SubElement(xfrm, _qn(NS_A, "ext"), cx=str(w_emu), cy=str(h_emu))

        preset = "straightConnector1" if aligned else "bentConnector3"
        prst_geom = etree.SubElement(sp_pr, _qn(NS_A, "prstGeom"), prst=preset)
        etree.SubElement(prst_geom, _qn(NS_A, "avLst"))

        ln = etree.SubElement(sp_pr, _qn(NS_A, "ln"), w="12700")
        ln_fill = etree.SubElement(ln, _qn(NS_A, "solidFill"))
        etree.SubElement(ln_fill, _qn(NS_A, "srgbClr"), val="334155")
        etree.SubElement(ln, _qn(NS_A, "tailEnd"), type="triangle", w="med", len="med")

        etree.SubElement(wsp, _qn(NS_WPS, "bodyPr"))
        return wsp

    def _build_edge_label(
        self,
        *,
        edge: DiagramEdge,
        label_id: int,
        src_node: DiagramNode,
        tgt_node: DiagramNode,
        to_emu_x: Callable[[float], int],
        to_emu_y: Callable[[float], int],
        to_emu_dim: Callable[[float], int],
        font_half_points: int,
    ) -> etree._Element:
        sx, sy = _handle_point(src_node, edge.source_handle)
        tx, ty = _handle_point(tgt_node, edge.target_handle)
        mid_x = (sx + tx) / 2.0
        mid_y = (sy + ty) / 2.0

        text = edge.label.strip()
        label_w_px = max(32.0, min(140.0, 14.0 + 7.5 * len(text)))
        label_h_px = 22.0

        wsp = etree.Element(_qn(NS_WPS, "wsp"))
        etree.SubElement(wsp, _qn(NS_WPS, "cNvPr"), id=str(label_id), name=f"{edge.id}_label")
        etree.SubElement(wsp, _qn(NS_WPS, "cNvSpPr"))

        sp_pr = etree.SubElement(wsp, _qn(NS_WPS, "spPr"))
        xfrm = etree.SubElement(sp_pr, _qn(NS_A, "xfrm"))
        etree.SubElement(
            xfrm,
            _qn(NS_A, "off"),
            x=str(to_emu_x(mid_x - label_w_px / 2.0)),
            y=str(to_emu_y(mid_y - label_h_px / 2.0)),
        )
        etree.SubElement(
            xfrm,
            _qn(NS_A, "ext"),
            cx=str(to_emu_dim(label_w_px)),
            cy=str(to_emu_dim(label_h_px)),
        )

        prst_geom = etree.SubElement(sp_pr, _qn(NS_A, "prstGeom"), prst="roundRect")
        av_lst = etree.SubElement(prst_geom, _qn(NS_A, "avLst"))
        etree.SubElement(av_lst, _qn(NS_A, "gd"), name="adj", fmla="val 30000")

        solid_fill = etree.SubElement(sp_pr, _qn(NS_A, "solidFill"))
        etree.SubElement(solid_fill, _qn(NS_A, "srgbClr"), val="FFFFFF")

        ln = etree.SubElement(sp_pr, _qn(NS_A, "ln"), w="9525")
        ln_fill = etree.SubElement(ln, _qn(NS_A, "solidFill"))
        etree.SubElement(ln_fill, _qn(NS_A, "srgbClr"), val="CBD5E1")

        txbx = etree.SubElement(wsp, _qn(NS_WPS, "txbx"))
        txbx_content = etree.SubElement(txbx, _qn(NS_W, "txbxContent"))
        p = etree.SubElement(txbx_content, _qn(NS_W, "p"))
        p_pr = etree.SubElement(p, _qn(NS_W, "pPr"))
        etree.SubElement(p_pr, _qn(NS_W, "jc"), **{_qn(NS_W, "val"): "center"})

        r = etree.SubElement(p, _qn(NS_W, "r"))
        r_pr = etree.SubElement(r, _qn(NS_W, "rPr"))
        etree.SubElement(r_pr, _qn(NS_W, "color"), **{_qn(NS_W, "val"): "1E293B"})
        etree.SubElement(
            r_pr, _qn(NS_W, "sz"), **{_qn(NS_W, "val"): str(font_half_points)}
        )
        t = etree.SubElement(r, _qn(NS_W, "t"))
        t.text = text

        etree.SubElement(
            wsp,
            _qn(NS_WPS, "bodyPr"),
            rot="0",
            vert="horz",
            wrap="none",
            lIns="22860",
            tIns="11430",
            rIns="22860",
            bIns="11430",
            anchor="ctr",
        )
        return wsp

"""Contrato único de representación intermedia (IR: ``DiagramDocument``).

Modelos Pydantic v2 espejo de ``frontend/src/domain/ir.ts``. Este contrato es la
Fuente Única de Verdad que consumen tanto el lienzo como los exportadores.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.domain.shape_registry import SHAPE_KEYS

Direction = Literal["TB", "LR"]
DiagramKind = Literal["flowchart"]
Handle = Literal["top", "right", "bottom", "left"]
EdgeType = Literal["orthogonal", "straight", "smoothstep"]
ShapeType = Literal[*SHAPE_KEYS]


class NodeStyle(BaseModel):
    """Estilo visual opcional de un nodo."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    fill: str = Field(min_length=1)
    stroke: str = Field(min_length=1)
    text_color: str = Field(alias="textColor", min_length=1)


class DiagramMeta(BaseModel):
    """Metadatos generales del diagrama."""

    model_config = ConfigDict(extra="ignore")

    title: str
    kind: DiagramKind = "flowchart"
    direction: Direction = "TB"
    theme: str = Field(default="corporate-blue", min_length=1)
    version: str = Field(default="1.0", min_length=1)


class DiagramNode(BaseModel):
    """Nodo (paso) del diagrama ubicado en píxeles lógicos (96 DPI)."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    id: str = Field(min_length=1)
    order: int = Field(ge=0)
    type: ShapeType
    label: str = ""
    x: float = Field(allow_inf_nan=False)
    y: float = Field(allow_inf_nan=False)
    width: float = Field(gt=0, allow_inf_nan=False)
    height: float = Field(gt=0, allow_inf_nan=False)
    style: NodeStyle | None = None
    subprocess_id: str | None = Field(default=None, alias="subprocessId", min_length=1)


class DiagramEdge(BaseModel):
    """Arista dirigida y ortogonal entre dos nodos."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    id: str = Field(min_length=1)
    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    source_handle: Handle = Field(alias="sourceHandle")
    target_handle: Handle = Field(alias="targetHandle")
    label: str = ""
    type: EdgeType = "orthogonal"


class DiagramDocument(BaseModel):
    """Documento completo del diagrama (IR)."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    meta: DiagramMeta
    nodes: list[DiagramNode]
    edges: list[DiagramEdge]

    @model_validator(mode="after")
    def validate_references(self) -> DiagramDocument:
        node_ids: set[str] = set()
        duplicate_node_ids: set[str] = set()
        for node in self.nodes:
            if node.id in node_ids:
                duplicate_node_ids.add(node.id)
            node_ids.add(node.id)
        if duplicate_node_ids:
            duplicated = ", ".join(sorted(duplicate_node_ids))
            raise ValueError(f"IDs de nodo duplicados: {duplicated}")

        edge_ids: set[str] = set()
        duplicate_edge_ids: set[str] = set()
        for edge in self.edges:
            if edge.id in edge_ids:
                duplicate_edge_ids.add(edge.id)
            edge_ids.add(edge.id)
        if duplicate_edge_ids:
            duplicated = ", ".join(sorted(duplicate_edge_ids))
            raise ValueError(f"IDs de arista duplicados: {duplicated}")

        for edge in self.edges:
            if edge.source not in node_ids:
                raise ValueError(
                    f"La arista '{edge.id}' referencia un nodo origen inexistente: "
                    f"'{edge.source}'"
                )
            if edge.target not in node_ids:
                raise ValueError(
                    f"La arista '{edge.id}' referencia un nodo destino inexistente: "
                    f"'{edge.target}'"
                )
        return self

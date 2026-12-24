"""Catálogo maestro de las 32 figuras: 28 estándar (ISO / OOXML / Dia), las
3 estructuras repetitivas (PARA, MIENTRAS y HACER MIENTRAS) y la estructura
condicional múltiple SEGÚN (SWITCH).

Este registro es el espejo en Python de ``frontend/src/domain/shapeRegistry.ts``.
Ambos deben mantener exactamente los mismos 32 identificadores (``type``).
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class ShapeDefinition:
    """Metadatos de una figura del catálogo."""

    type: str
    name_es: str
    category: str
    description: str
    default_width: int
    default_height: int
    ooxml_preset: str
    dia_type: str


SHAPE_CATEGORIES: tuple[str, ...] = (
    "Básicas",
    "Condicionales",
    "Procesos",
    "Datos",
    "Documentos",
    "E/S y Manual",
    "Conectores y Lógica",
    "Ciclos",
)

SHAPE_DEFINITIONS: tuple[ShapeDefinition, ...] = (
    ShapeDefinition(
        type="process",
        name_es="Proceso",
        category="Básicas",
        description="Paso o actividad estándar del flujo.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartProcess",
        dia_type="Flowchart - Box",
    ),
    ShapeDefinition(
        type="alternate_process",
        name_es="Proceso alternativo",
        category="Básicas",
        description="Proceso con borde redondeado, usado como alternativa al proceso estándar.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartAlternateProcess",
        dia_type="Flowchart - Box",
    ),
    ShapeDefinition(
        type="decision",
        name_es="Decisión",
        category="Condicionales",
        description=(
            "Rombo de bifurcación condicional con salidas Sí / No que convergen "
            "en un conector."
        ),
        default_width=180,
        default_height=96,
        ooxml_preset="flowChartDecision",
        dia_type="Flowchart - Diamond",
    ),
    ShapeDefinition(
        type="data",
        name_es="Datos E/S",
        category="Básicas",
        description="Entrada o salida de datos mediante paralelogramo.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartInputOutput",
        dia_type="Flowchart - Parallelogram",
    ),
    ShapeDefinition(
        type="predefined_process",
        name_es="Proceso predefinido",
        category="Procesos",
        description="Proceso invocable definido en otro lugar, con franjas laterales.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartPredefinedProcess",
        dia_type="Flowchart - Predefined Process",
    ),
    ShapeDefinition(
        type="internal_storage",
        name_es="Almacenamiento interno",
        category="Datos",
        description="Almacenamiento interno representado por una caja con líneas cruzadas.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartInternalStorage",
        dia_type="Flowchart - Internal Storage",
    ),
    ShapeDefinition(
        type="document",
        name_es="Documento",
        category="Documentos",
        description="Documento impreso o reporte con base ondulada.",
        default_width=180,
        default_height=72,
        ooxml_preset="flowChartDocument",
        dia_type="Flowchart - Document",
    ),
    ShapeDefinition(
        type="multidocument",
        name_es="Multidocumento",
        category="Documentos",
        description="Conjunto de documentos apilados.",
        default_width=180,
        default_height=80,
        ooxml_preset="flowChartMultidocument",
        dia_type="Flowchart - Document",
    ),
    ShapeDefinition(
        type="terminator",
        name_es="Terminador / Inicio-Fin",
        category="Básicas",
        description="Inicio o fin del diagrama de flujo.",
        default_width=160,
        default_height=56,
        ooxml_preset="flowChartTerminator",
        dia_type="Flowchart - Terminal",
    ),
    ShapeDefinition(
        type="preparation",
        name_es="Preparación",
        category="Procesos",
        description="Preparación de una condición o inicialización mediante hexágono.",
        default_width=180,
        default_height=72,
        ooxml_preset="flowChartPreparation",
        dia_type="Flowchart - Preparation",
    ),
    ShapeDefinition(
        type="manual_input",
        name_es="Entrada manual",
        category="E/S y Manual",
        description="Entrada manual de datos mediante trapecio inclinado superior.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartManualInput",
        dia_type="Flowchart - Manual Input",
    ),
    ShapeDefinition(
        type="manual_operation",
        name_es="Operación manual",
        category="E/S y Manual",
        description="Operación realizada manualmente mediante trapecio invertido.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartManualOperation",
        dia_type="Flowchart - Manual Operation",
    ),
    ShapeDefinition(
        type="connector",
        name_es="Conector",
        category="Conectores y Lógica",
        description="Conector circular compacto para enlazar secciones del diagrama.",
        default_width=52,
        default_height=52,
        ooxml_preset="flowChartConnector",
        dia_type="Flowchart - Ellipse",
    ),
    ShapeDefinition(
        type="offpage_connector",
        name_es="Conector fuera de página",
        category="Conectores y Lógica",
        description="Conector pentagonal hacia abajo para continuaciones fuera de página.",
        default_width=140,
        default_height=96,
        ooxml_preset="flowChartOffpageConnector",
        dia_type="Flowchart - Off Page Connector",
    ),
    ShapeDefinition(
        type="card",
        name_es="Tarjeta",
        category="Datos",
        description="Tarjeta perforada con la esquina superior izquierda cortada.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartPunchedCard",
        dia_type="Flowchart - Punched Card",
    ),
    ShapeDefinition(
        type="punched_tape",
        name_es="Cinta perforada",
        category="Datos",
        description="Cinta perforada con bordes ondulados.",
        default_width=180,
        default_height=64,
        ooxml_preset="flowChartPunchedTape",
        dia_type="Flowchart - Punched Tape",
    ),
    ShapeDefinition(
        type="summing_junction",
        name_es="Unión de suma",
        category="Conectores y Lógica",
        description="Círculo con aspa para unir o sumar flujos.",
        default_width=96,
        default_height=96,
        ooxml_preset="flowChartSummingJunction",
        dia_type="Flowchart - Summing Junction",
    ),
    ShapeDefinition(
        type="or",
        name_es="O lógico",
        category="Conectores y Lógica",
        description="Círculo con signo más para representar una condición OR.",
        default_width=96,
        default_height=96,
        ooxml_preset="flowChartOr",
        dia_type="Flowchart - Or",
    ),
    ShapeDefinition(
        type="collate",
        name_es="Intercalar",
        category="Conectores y Lógica",
        description="Reloj de arena para ordenar o intercalar información.",
        default_width=120,
        default_height=80,
        ooxml_preset="flowChartCollate",
        dia_type="Flowchart - Collate",
    ),
    ShapeDefinition(
        type="sort",
        name_es="Ordenar",
        category="Conectores y Lógica",
        description="Rombo con línea horizontal para clasificar u ordenar.",
        default_width=140,
        default_height=88,
        ooxml_preset="flowChartSort",
        dia_type="Flowchart - Sort",
    ),
    ShapeDefinition(
        type="extract",
        name_es="Extraer",
        category="Conectores y Lógica",
        description="Triángulo hacia arriba para extraer un elemento de un conjunto.",
        default_width=140,
        default_height=80,
        ooxml_preset="flowChartExtract",
        dia_type="Flowchart - Extract",
    ),
    ShapeDefinition(
        type="merge",
        name_es="Combinar",
        category="Conectores y Lógica",
        description="Triángulo hacia abajo para combinar varios flujos en uno.",
        default_width=140,
        default_height=80,
        ooxml_preset="flowChartMerge",
        dia_type="Flowchart - Merge",
    ),
    ShapeDefinition(
        type="stored_data",
        name_es="Datos almacenados",
        category="Datos",
        description="Datos almacenados con lados curvos en forma de barril horizontal.",
        default_width=180,
        default_height=72,
        ooxml_preset="flowChartOnlineStorage",
        dia_type="Flowchart - Data Source",
    ),
    ShapeDefinition(
        type="delay",
        name_es="Retraso",
        category="Procesos",
        description="Espera o retraso con forma de letra D.",
        default_width=160,
        default_height=64,
        ooxml_preset="flowChartDelay",
        dia_type="Flowchart - Delay",
    ),
    ShapeDefinition(
        type="sequential_access",
        name_es="Acceso secuencial",
        category="Datos",
        description="Almacenamiento de acceso secuencial (cinta magnética).",
        default_width=120,
        default_height=88,
        ooxml_preset="flowChartMagneticTape",
        dia_type="Flowchart - Magnetic Tape",
    ),
    ShapeDefinition(
        type="magnetic_disk",
        name_es="Disco magnético",
        category="Datos",
        description="Base de datos o disco magnético representado como cilindro vertical.",
        default_width=128,
        default_height=88,
        ooxml_preset="flowChartMagneticDisk",
        dia_type="Flowchart - Magnetic Disk",
    ),
    ShapeDefinition(
        type="direct_access",
        name_es="Acceso directo",
        category="Datos",
        description="Almacenamiento de acceso directo (tambor magnético horizontal).",
        default_width=160,
        default_height=72,
        ooxml_preset="flowChartMagneticDrum",
        dia_type="Flowchart - Magnetic Drum",
    ),
    ShapeDefinition(
        type="display",
        name_es="Pantalla",
        category="E/S y Manual",
        description="Pantalla de visualización con punta izquierda y lado derecho redondeado.",
        default_width=180,
        default_height=72,
        ooxml_preset="flowChartDisplay",
        dia_type="Flowchart - Display",
    ),
    ShapeDefinition(
        type="for_loop",
        name_es="PARA (FOR)",
        category="Ciclos",
        description=(
            "Ciclo controlado por contador: Variable = Valor Inicial, Valor Final, "
            "Operador (hexágono alargado)."
        ),
        default_width=200,
        default_height=72,
        ooxml_preset="flowChartPreparation",
        dia_type="Flowchart - Preparation",
    ),
    ShapeDefinition(
        type="while_loop",
        name_es="MIENTRAS (WHILE)",
        category="Ciclos",
        description=(
            "Ciclo con condición al inicio: repite el cuerpo mientras la condición "
            "sea verdadera (pentágono invertido)."
        ),
        default_width=180,
        default_height=80,
        ooxml_preset="flowChartDisplay",
        dia_type="Flowchart - Display",
    ),
    ShapeDefinition(
        type="do_while_loop",
        name_es="HACER MIENTRAS (DO WHILE)",
        category="Ciclos",
        description=(
            "Ciclo con condición al final: ejecuta el cuerpo al menos una vez y "
            "repite mientras la condición sea verdadera (pentágono invertido)."
        ),
        default_width=180,
        default_height=80,
        ooxml_preset="flowChartDisplay",
        dia_type="Flowchart - Display",
    ),
    ShapeDefinition(
        type="switch",
        name_es="SEGÚN (SWITCH)",
        category="Condicionales",
        description=(
            "Condicional múltiple: triángulo superior con la expresión selector y "
            "fila de casillas adyacentes para cada opción; todas las ramas "
            "convergen en un conector."
        ),
        default_width=280,
        default_height=140,
        ooxml_preset="flowChartExtract",
        dia_type="Flowchart - Extract",
    ),
)

SHAPE_REGISTRY: dict[str, ShapeDefinition] = {
    shape.type: shape for shape in SHAPE_DEFINITIONS
}
SHAPE_KEYS: tuple[str, ...] = tuple(SHAPE_REGISTRY.keys())


def get_shape(shape_type: str) -> ShapeDefinition:
    """Devuelve la definición de una figura o lanza ``KeyError`` si no existe."""
    try:
        return SHAPE_REGISTRY[shape_type]
    except KeyError as exc:
        raise KeyError(f"Figura desconocida: {shape_type!r}") from exc

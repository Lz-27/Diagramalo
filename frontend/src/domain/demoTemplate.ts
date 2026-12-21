import type { DiagramDocument, DiagramEdge, DiagramNode } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'
import type { ShapeType } from './shapeRegistry.ts'
import { getShapeDefinition } from './shapeRegistry.ts'
import { DEFAULT_THEME_ID, getNodeStyle } from './themes.ts'

interface DemoNodeSpec {
  id: string
  order: number
  type: ShapeType
  label: string
  x: number
  y: number
}

const DEMO_NODES: readonly DemoNodeSpec[] = [
  {
    id: 'node_1',
    order: 0,
    type: 'terminator',
    label: 'Inicio',
    x: 210,
    y: 40,
  },
  {
    id: 'node_2',
    order: 1,
    type: 'process',
    label: 'Ingresar datos / Ejecutar proceso',
    x: 200,
    y: 128,
  },
  {
    id: 'node_3',
    order: 2,
    type: 'decision',
    label: '¿Condición cumplida?',
    x: 200,
    y: 224,
  },
  {
    id: 'node_4',
    order: 3,
    type: 'display',
    label: 'Mostrar resultado',
    x: 200,
    y: 352,
  },
  {
    id: 'node_5',
    order: 4,
    type: 'terminator',
    label: 'Fin',
    x: 210,
    y: 456,
  },
]

const DEMO_EDGES: readonly DiagramEdge[] = [
  {
    id: 'edge_1_2',
    source: 'node_1',
    target: 'node_2',
    sourceHandle: 'bottom',
    targetHandle: 'top',
    label: '',
    type: 'orthogonal',
  },
  {
    id: 'edge_2_3',
    source: 'node_2',
    target: 'node_3',
    sourceHandle: 'bottom',
    targetHandle: 'top',
    label: '',
    type: 'orthogonal',
  },
  {
    id: 'edge_3_4',
    source: 'node_3',
    target: 'node_4',
    sourceHandle: 'bottom',
    targetHandle: 'top',
    label: 'Sí',
    type: 'orthogonal',
  },
  {
    id: 'edge_4_5',
    source: 'node_4',
    target: 'node_5',
    sourceHandle: 'bottom',
    targetHandle: 'top',
    label: '',
    type: 'orthogonal',
  },
  {
    id: 'edge_3_2_no',
    source: 'node_3',
    target: 'node_2',
    sourceHandle: 'right',
    targetHandle: 'right',
    label: 'No',
    type: 'orthogonal',
  },
]

function buildDemoNode(spec: DemoNodeSpec): DiagramNode {
  const shape = getShapeDefinition(spec.type)
  return {
    id: spec.id,
    order: spec.order,
    type: spec.type,
    label: spec.label,
    x: spec.x,
    y: spec.y,
    width: shape.defaultWidth,
    height: shape.defaultHeight,
    style: getNodeStyle(DEFAULT_THEME_ID, spec.type),
  }
}

/**
 * Flujo vertical de referencia obligatorio:
 * Inicio → Procesar → ¿Condición cumplida? → (Sí) Mostrar resultado → Fin,
 * con retorno en bucle (No) desde la decisión hacia el proceso anterior.
 */
export function createDemoTemplate(): DiagramDocument {
  return diagramDocumentSchema.parse({
    meta: {
      title: 'Flujo de referencia',
      direction: 'TB',
      theme: DEFAULT_THEME_ID,
      version: '1.0',
    },
    nodes: DEMO_NODES.map(buildDemoNode),
    edges: DEMO_EDGES.map((edge) => ({ ...edge })),
  })
}

import type {
  DiagramDocument,
  DiagramEdge,
  Direction,
  EdgeType,
  Handle,
} from '../domain/ir.ts'

export interface LayoutPoint {
  x: number
  y: number
}

export interface LayoutOptions {
  direction?: Direction
  padding?: number
  nodeSpacing?: number
  layerSpacing?: number
  edgeNodeSpacing?: number
  edgeEdgeSpacing?: number
}

export const DEFAULT_LAYOUT_OPTIONS = {
  padding: 24,
  nodeSpacing: 48,
  layerSpacing: 64,
  edgeNodeSpacing: 20,
  edgeEdgeSpacing: 14,
} as const

/** Resultado de posicionamiento de un nodo (píxeles lógicos). */
export interface LayoutNodeResult {
  id: string
  x: number
  y: number
  width: number
  height: number
}

/** Ruta ortogonal calculada para una arista, con su punto de etiqueta. */
export interface LayoutEdgeRoute {
  id: string
  source: string
  target: string
  sourceHandle: Handle
  targetHandle: Handle
  label: string
  type: EdgeType
  points: readonly LayoutPoint[]
  labelPoint: LayoutPoint
}

export interface LayoutResult {
  width: number
  height: number
  direction: Direction
  nodes: readonly LayoutNodeResult[]
  edgeRoutes: readonly LayoutEdgeRoute[]
  durationMs: number
}

/**
 * Contrato abstracto del motor de layout. Permite intercambiar ELK.js por
 * Dagre u otra implementación sin cambiar el store ni los componentes.
 */
export interface LayoutEngine {
  readonly id: string
  layout(document: DiagramDocument, options?: LayoutOptions): Promise<LayoutResult>
}

/** Puertos usados por las aristas que avanzan en el sentido del flujo. */
export const FORWARD_HANDLES: Readonly<
  Record<Direction, { readonly source: Handle; readonly target: Handle }>
> = {
  TB: { source: 'bottom', target: 'top' },
  LR: { source: 'right', target: 'left' },
}

/** Puertos usados por las aristas de retorno (bucles hacia pasos previos). */
export const LOOP_HANDLES: Readonly<
  Record<Direction, { readonly source: Handle; readonly target: Handle }>
> = {
  TB: { source: 'right', target: 'right' },
  LR: { source: 'bottom', target: 'bottom' },
}

/**
 * Puertos de retorno para las estructuras repetitivas (FOR / WHILE / DO WHILE):
 * el conector y el control se enlazan por su lado izquierdo en TB (punta
 * izquierda de la figura) y por su lado superior en LR.
 */
export const REPETITIVE_LOOP_HANDLES: Readonly<
  Record<Direction, { readonly source: Handle; readonly target: Handle }>
> = {
  TB: { source: 'left', target: 'left' },
  LR: { source: 'top', target: 'top' },
}

/**
 * Rotación de puertos al alternar la orientación del diagrama.
 * Es una involución: aplicarla dos veces devuelve el puerto original.
 */
export const ROTATED_HANDLE: Readonly<Record<Handle, Handle>> = {
  top: 'left',
  right: 'bottom',
  bottom: 'right',
  left: 'top',
}

export function rotateEdgeHandles(edges: readonly DiagramEdge[]): DiagramEdge[] {
  return edges.map((edge) => ({
    ...edge,
    sourceHandle: ROTATED_HANDLE[edge.sourceHandle],
    targetHandle: ROTATED_HANDLE[edge.targetHandle],
  }))
}

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Punto situado a una fracción de la longitud total de una polilínea.
 * Se usa para colocar las etiquetas `Sí` / `No` sobre el trazo ortogonal.
 */
export function pointAlongPolyline(
  points: readonly LayoutPoint[],
  fraction = 0.5,
): LayoutPoint {
  if (points.length === 0) {
    return { x: 0, y: 0 }
  }
  if (points.length === 1) {
    return { ...points[0] }
  }

  const clampedFraction = Math.min(1, Math.max(0, fraction))
  let totalLength = 0
  const segments: Array<{ start: LayoutPoint; end: LayoutPoint; length: number }> = []

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1]
    const end = points[index]
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    if (length > 0) {
      segments.push({ start, end, length })
      totalLength += length
    }
  }

  if (totalLength === 0) {
    return { ...points[0] }
  }

  let remaining = totalLength * clampedFraction
  for (const segment of segments) {
    if (remaining <= segment.length) {
      const ratio = remaining / segment.length
      return {
        x: roundCoordinate(segment.start.x + (segment.end.x - segment.start.x) * ratio),
        y: roundCoordinate(segment.start.y + (segment.end.y - segment.start.y) * ratio),
      }
    }
    remaining -= segment.length
  }

  const lastPoint = points[points.length - 1]
  return { ...lastPoint }
}

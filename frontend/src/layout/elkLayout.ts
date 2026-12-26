import ELK, {
  type ELK as ElkApi,
  type ElkEdgeSection,
  type ElkExtendedEdge,
  type ElkNode,
} from 'elkjs/lib/elk.bundled.js'
import type { DiagramDocument, DiagramEdge, DiagramNode, Direction, Handle } from '../domain/ir.ts'
import { HANDLES } from '../domain/ir.ts'
import { getSwitchCellCenterFraction } from '../domain/switchGeometry.ts'
import {
  DEFAULT_LAYOUT_OPTIONS,
  pointAlongPolyline,
  type LayoutEdgeRoute,
  type LayoutEngine,
  type LayoutNodeResult,
  type LayoutOptions,
  type LayoutPoint,
  type LayoutResult,
} from './layoutEngine.ts'

const PORT_SEPARATOR = '__port__'

const ELK_SIDE_BY_HANDLE: Readonly<Record<Handle, string>> = {
  top: 'NORTH',
  right: 'EAST',
  bottom: 'SOUTH',
  left: 'WEST',
}

interface ResolvedLayoutOptions {
  padding: number
  nodeSpacing: number
  layerSpacing: number
  edgeNodeSpacing: number
  edgeEdgeSpacing: number
}

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100
}

function portId(nodeId: string, handle: Handle): string {
  return `${nodeId}${PORT_SEPARATOR}${handle}`
}

function resolveOptions(options?: LayoutOptions): ResolvedLayoutOptions {
  return {
    padding: options?.padding ?? DEFAULT_LAYOUT_OPTIONS.padding,
    nodeSpacing: options?.nodeSpacing ?? DEFAULT_LAYOUT_OPTIONS.nodeSpacing,
    layerSpacing: options?.layerSpacing ?? DEFAULT_LAYOUT_OPTIONS.layerSpacing,
    edgeNodeSpacing: options?.edgeNodeSpacing ?? DEFAULT_LAYOUT_OPTIONS.edgeNodeSpacing,
    edgeEdgeSpacing: options?.edgeEdgeSpacing ?? DEFAULT_LAYOUT_OPTIONS.edgeEdgeSpacing,
  }
}

function buildLayoutOptions(
  direction: Direction,
  options: ResolvedLayoutOptions,
): Record<string, string> {
  return {
    'elk.algorithm': 'layered',
    'elk.direction': direction === 'TB' ? 'DOWN' : 'RIGHT',
    'elk.edgeRouting': 'ORTHOGONAL',
    'elk.padding': `[top=${options.padding},left=${options.padding},bottom=${options.padding},right=${options.padding}]`,
    'elk.spacing.nodeNode': String(options.nodeSpacing),
    'elk.layered.spacing.nodeNodeBetweenLayers': String(options.layerSpacing),
    'elk.spacing.edgeNode': String(options.edgeNodeSpacing),
    'elk.spacing.edgeEdge': String(options.edgeEdgeSpacing),
    'elk.layered.spacing.edgeNodeBetweenLayers': String(
      Math.max(8, Math.round(options.edgeNodeSpacing * 0.75)),
    ),
    'elk.layered.spacing.edgeEdgeBetweenLayers': String(
      Math.max(8, Math.round(options.edgeEdgeSpacing * 0.75)),
    ),
    'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
    // Alinea las bifurcaciones y su conector de convergencia en torno al eje
    // central en vez de adosarlos a una de las ramas.
    'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED',

    'elk.layered.layering.strategy': 'NETWORK_SIMPLEX',
    'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
    // Respeta el orden de los pasos al romper ciclos: las aristas que apuntan
    // a un paso anterior se tratan como bucles de retorno, no al revés.
    'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER',
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  }
}

function buildElkGraph(
  document: DiagramDocument,
  direction: Direction,
  options: ResolvedLayoutOptions,
): ElkNode {
  const sortedNodes = [...document.nodes].sort((a, b) => a.order - b.order)

  return {
    id: 'root',
    layoutOptions: buildLayoutOptions(direction, options),
    children: sortedNodes.map((node) => ({
      id: node.id,
      width: node.width,
      height: node.height,
      layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
      ports: HANDLES.map((handle) => ({
        id: portId(node.id, handle),
        width: 1,
        height: 1,
        layoutOptions: { 'elk.port.side': ELK_SIDE_BY_HANDLE[handle] },
      })),
    })),
    edges: document.edges.map((edge) => ({
      id: edge.id,
      sources: [portId(edge.source, edge.sourceHandle)],
      targets: [portId(edge.target, edge.targetHandle)],
    })),
  }
}

function extractRoutePoints(sections: readonly ElkEdgeSection[] | undefined): LayoutPoint[] {
  if (!sections || sections.length === 0) {
    return []
  }

  const rawPoints: LayoutPoint[] = []
  for (const section of sections) {
    rawPoints.push(section.startPoint)
    if (section.bendPoints) {
      rawPoints.push(...section.bendPoints)
    }
    rawPoints.push(section.endPoint)
  }

  const uniquePoints: LayoutPoint[] = []
  for (const point of rawPoints) {
    const previous = uniquePoints[uniquePoints.length - 1]
    if (
      !previous ||
      Math.abs(previous.x - point.x) > 0.01 ||
      Math.abs(previous.y - point.y) > 0.01
    ) {
      uniquePoints.push({
        x: roundCoordinate(point.x),
        y: roundCoordinate(point.y),
      })
    }
  }
  return uniquePoints
}

function boundaryPoint(node: DiagramNode, handle: Handle): LayoutPoint {
  switch (handle) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y }
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 }
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height }
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 }
  }
}

const SWITCH_OPTION_EDGE_SUFFIX = /_op(\d+)$/

function switchOptionIndex(edge: DiagramEdge): number | null {
  const match = SWITCH_OPTION_EDGE_SUFFIX.exec(edge.id)
  if (!match) {
    return null
  }
  const optionNumber = Number.parseInt(match[1], 10)
  return Number.isInteger(optionNumber) && optionNumber > 0 ? optionNumber - 1 : null
}

function collectSwitchOptionCounts(document: DiagramDocument): Map<string, number> {
  const counts = new Map<string, number>()
  const nodeById = new Map(document.nodes.map((node) => [node.id, node]))
  for (const edge of document.edges) {
    const optionIndex = switchOptionIndex(edge)
    if (optionIndex === null || nodeById.get(edge.source)?.type !== 'switch') {
      continue
    }
    counts.set(edge.source, Math.max(counts.get(edge.source) ?? 0, optionIndex + 1))
  }
  return counts
}

function simplifyOrthogonalPoints(points: readonly LayoutPoint[]): LayoutPoint[] {
  const result: LayoutPoint[] = []
  for (const point of points) {
    const candidate = {
      x: roundCoordinate(point.x),
      y: roundCoordinate(point.y),
    }
    const last = result[result.length - 1]
    if (
      last &&
      Math.abs(last.x - candidate.x) <= 0.01 &&
      Math.abs(last.y - candidate.y) <= 0.01
    ) {
      continue
    }
    while (result.length >= 2) {
      const previous = result[result.length - 2]
      const current = result[result.length - 1]
      const sameVertical =
        Math.abs(previous.x - current.x) <= 0.01 &&
        Math.abs(current.x - candidate.x) <= 0.01
      const sameHorizontal =
        Math.abs(previous.y - current.y) <= 0.01 &&
        Math.abs(current.y - candidate.y) <= 0.01
      if (!sameVertical && !sameHorizontal) {
        break
      }
      result.pop()
    }
    result.push(candidate)
  }
  return result
}

/**
 * Reancla una arista de opción de SEGÚN al centro inferior de su propia
 * casilla. Conserva el carril y el resto del recorrido calculado por ELK para
 * no cruzar los nodos de la siguiente capa.
 */
function rerouteSwitchOptionPoints(
  points: readonly LayoutPoint[],
  source: LayoutNodeResult,
  cellCenterX: number,
): LayoutPoint[] {
  if (points.length < 2) {
    return [...points]
  }

  const start: LayoutPoint = {
    x: roundCoordinate(cellCenterX),
    y: roundCoordinate(source.y + source.height),
  }
  const originalStartX = points[0].x
  const last = points[points.length - 1]
  const horizontalIndex = points.findIndex(
    (point, index) => index > 0 && Math.abs(point.x - originalStartX) > 0.05,
  )

  if (horizontalIndex === -1) {
    if (Math.abs(cellCenterX - originalStartX) <= 0.05) {
      return simplifyOrthogonalPoints([start, { x: originalStartX, y: last.y }])
    }
    const availableDrop = last.y - start.y
    const drop = availableDrop > 0 ? Math.min(20, Math.max(8, availableDrop / 3)) : 0
    const laneY = roundCoordinate(
      availableDrop > 0
        ? Math.min(last.y, start.y + drop)
        : Math.max(start.y, last.y),
    )
    return simplifyOrthogonalPoints([
      start,
      { x: start.x, y: laneY },
      { x: last.x, y: laneY },
      last,
    ])
  }

  if (Math.abs(cellCenterX - originalStartX) <= 0.05) {
    return simplifyOrthogonalPoints([start, ...points.slice(1)])
  }

  const laneY = points[horizontalIndex].y
  return simplifyOrthogonalPoints([
    start,
    { x: start.x, y: laneY },
    ...points.slice(horizontalIndex),
  ])
}

/**
 * Estira cada `switch` en TB para que sus casillas de opción queden
 * alineadas con las columnas de sus ramas. Así las flechas de salida bajan
 * verticalmente hacia cada bloque, como en un diagrama de flujo clásico.
 */
function alignSwitchNodesToOptionColumns(
  document: DiagramDocument,
  nodes: readonly LayoutNodeResult[],
  direction: Direction,
  padding: number,
  switchOptionCounts: ReadonlyMap<string, number>,
): { nodes: LayoutNodeResult[]; shiftX: number } {
  if (direction !== 'TB') {
    return { nodes: [...nodes], shiftX: 0 }
  }

  const documentNodesById = new Map(document.nodes.map((node) => [node.id, node]))
  const layoutNodesById = new Map(nodes.map((node) => [node.id, { ...node }]))
  const optionTargetsBySwitch = new Map<string, Map<number, string>>()

  for (const edge of document.edges) {
    const optionIndex = switchOptionIndex(edge)
    if (
      optionIndex === null ||
      documentNodesById.get(edge.source)?.type !== 'switch'
    ) {
      continue
    }
    const targets = optionTargetsBySwitch.get(edge.source) ?? new Map<number, string>()
    targets.set(optionIndex, edge.target)
    optionTargetsBySwitch.set(edge.source, targets)
  }

  let expanded = false
  for (const [switchId, optionTargets] of optionTargetsBySwitch) {
    const source = layoutNodesById.get(switchId)
    const optionCount = switchOptionCounts.get(switchId) ?? optionTargets.size
    if (!source || optionCount < 2) {
      continue
    }

    const fractions: number[] = []
    const centers: number[] = []
    let hasAllColumns = true
    for (let optionIndex = 0; optionIndex < optionCount; optionIndex += 1) {
      const targetId = optionTargets.get(optionIndex)
      const targetDocumentNode = targetId ? documentNodesById.get(targetId) : undefined
      const targetLayoutNode = targetId ? layoutNodesById.get(targetId) : undefined
      if (
        !targetId ||
        !targetDocumentNode ||
        targetDocumentNode.type === 'connector' ||
        !targetLayoutNode ||
        targetLayoutNode.y <= source.y + source.height
      ) {
        hasAllColumns = false
        break
      }
      fractions.push(getSwitchCellCenterFraction(optionIndex, optionCount))
      centers.push(targetLayoutNode.x + targetLayoutNode.width / 2)
    }
    if (!hasAllColumns) {
      continue
    }

    const strictlyIncreasing = centers.every(
      (center, index) => index === 0 || center > centers[index - 1] + 0.5,
    )
    const fractionSpan = fractions[fractions.length - 1] - fractions[0]
    const centerSpan = centers[centers.length - 1] - centers[0]
    if (!strictlyIncreasing || fractionSpan <= 0 || centerSpan <= 0) {
      continue
    }

    const requiredWidth = roundCoordinate(centerSpan / fractionSpan)
    if (requiredWidth <= source.width + 1) {
      continue
    }
    const desiredX = roundCoordinate(centers[0] - fractions[0] * requiredWidth)

    // No se estira si invadiera otro nodo de su misma franja vertical.
    const collides = [...layoutNodesById.values()].some((candidate) => {
      if (candidate.id === switchId) {
        return false
      }
      const sharesVerticalBand =
        candidate.y < source.y + source.height &&
        candidate.y + candidate.height > source.y
      if (!sharesVerticalBand) {
        return false
      }
      const margin = 12
      return (
        desiredX - margin < candidate.x + candidate.width &&
        desiredX + requiredWidth + margin > candidate.x
      )
    })
    if (collides) {
      continue
    }

    source.x = desiredX
    source.width = requiredWidth
    expanded = true
  }

  const alignedNodes = nodes.map((node) => layoutNodesById.get(node.id) ?? node)
  if (!expanded) {
    return { nodes: alignedNodes, shiftX: 0 }
  }

  const minX = Math.min(...alignedNodes.map((node) => node.x))
  const shiftX = minX < padding ? roundCoordinate(padding - minX) : 0
  if (shiftX > 0) {
    for (const node of alignedNodes) {
      node.x = roundCoordinate(node.x + shiftX)
    }
  }
  return { nodes: alignedNodes, shiftX }
}

function fallbackRoutePoints(
  edge: DiagramEdge,
  nodesById: ReadonlyMap<string, DiagramNode>,
): LayoutPoint[] {
  const source = nodesById.get(edge.source)
  const target = nodesById.get(edge.target)
  if (!source || !target) {
    return []
  }

  const start = boundaryPoint(source, edge.sourceHandle)
  const end = boundaryPoint(target, edge.targetHandle)

  if (Math.abs(start.x - end.x) <= 0.01 || Math.abs(start.y - end.y) <= 0.01) {
    return [start, end]
  }

  const elbow =
    edge.sourceHandle === 'top' || edge.sourceHandle === 'bottom'
      ? { x: start.x, y: end.y }
      : { x: end.x, y: start.y }
  return [start, elbow, end]
}

/**
 * Motor de auto-layout jerárquico basado en ELK.js (`layered`).
 *
 * - `TB` → `DOWN`, `LR` → `RIGHT`.
 * - Enrutado ortogonal con puertos fijos N/S/E/W.
 * - `MODEL_ORDER` garantiza que los bucles hacia pasos previos se enruten como
 *   aristas de retorno sin invertir el orden vertical/horizontal del flujo.
 */
export class ElkLayoutEngine implements LayoutEngine {
  readonly id = 'elk-layered'
  private readonly elk: ElkApi

  constructor(elkInstance?: ElkApi) {
    this.elk = elkInstance ?? new ELK()
  }

  async layout(document: DiagramDocument, options?: LayoutOptions): Promise<LayoutResult> {
    const direction = options?.direction ?? document.meta.direction
    const resolvedOptions = resolveOptions(options)
    const startedAt = performance.now()

    if (document.nodes.length === 0) {
      return {
        width: 0,
        height: 0,
        direction,
        nodes: [],
        edgeRoutes: [],
        durationMs: roundCoordinate(performance.now() - startedAt),
      }
    }

    const graph = buildElkGraph(document, direction, resolvedOptions)
    const laidOut = await this.elk.layout(graph)
    const durationMs = roundCoordinate(performance.now() - startedAt)

    const childrenById = new Map(
      (laidOut.children ?? []).map((child) => [child.id, child]),
    )
    const sortedNodes = [...document.nodes].sort((a, b) => a.order - b.order)
    let nodes: LayoutNodeResult[] = sortedNodes.map((node) => {
      const positioned = childrenById.get(node.id)
      return {
        id: node.id,
        x: roundCoordinate(positioned?.x ?? node.x),
        y: roundCoordinate(positioned?.y ?? node.y),
        width: roundCoordinate(positioned?.width ?? node.width),
        height: roundCoordinate(positioned?.height ?? node.height),
      }
    })

    const elkEdgesById = new Map(
      (laidOut.edges ?? []).map((edge) => [edge.id, edge as ElkExtendedEdge]),
    )
    const nodesById = new Map(document.nodes.map((node) => [node.id, node]))
    const switchOptionCounts = collectSwitchOptionCounts(document)
    const alignedLayout = alignSwitchNodesToOptionColumns(
      document,
      nodes,
      direction,
      resolvedOptions.padding,
      switchOptionCounts,
    )
    nodes = alignedLayout.nodes
    const shiftX = alignedLayout.shiftX
    const layoutNodesById = new Map(nodes.map((node) => [node.id, node]))

    const edgeRoutes: LayoutEdgeRoute[] = document.edges.map((edge) => {
      const extracted = extractRoutePoints(elkEdgesById.get(edge.id)?.sections)
      let points = extracted.length >= 2 ? extracted : fallbackRoutePoints(edge, nodesById)
      if (shiftX !== 0) {
        points = points.map((point) => ({
          x: roundCoordinate(point.x + shiftX),
          y: point.y,
        }))
      }
      const optionIndex = switchOptionIndex(edge)
      const sourceNode = layoutNodesById.get(edge.source)
      if (
        direction === 'TB' &&
        optionIndex !== null &&
        sourceNode &&
        nodesById.get(edge.source)?.type === 'switch' &&
        edge.sourceHandle === 'bottom'
      ) {
        const optionCount = switchOptionCounts.get(edge.source) ?? optionIndex + 1
        const cellCenterX =
          sourceNode.x +
          sourceNode.width * getSwitchCellCenterFraction(optionIndex, optionCount)
        points = rerouteSwitchOptionPoints(points, sourceNode, cellCenterX)
      }
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle,
        targetHandle: edge.targetHandle,
        label: edge.label,
        type: edge.type,
        points,
        labelPoint: pointAlongPolyline(points, 0.5),
      }
    })

    const maxNodeX = nodes.reduce((max, node) => Math.max(max, node.x + node.width), 0)
    const maxNodeY = nodes.reduce((max, node) => Math.max(max, node.y + node.height), 0)

    return {
      width: roundCoordinate(
        Math.max(laidOut.width ?? 0, shiftX !== 0 ? maxNodeX + resolvedOptions.padding : 0),
      ),
      height: roundCoordinate(Math.max(laidOut.height ?? 0, maxNodeY)),
      direction,
      nodes,
      edgeRoutes,
      durationMs,
    }
  }
}

export const elkLayoutEngine = new ElkLayoutEngine()

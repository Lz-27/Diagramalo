import type { DiagramDocument, DiagramEdge, DiagramNode, Direction, Handle } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'
import { FORWARD_HANDLES, LOOP_HANDLES, REPETITIVE_LOOP_HANDLES } from '../layout/layoutEngine.ts'
import type { ShapeType } from './shapeRegistry.ts'

/**
 * Modelo estructural del flujo: una secuencia ordenada de pasos, ramas
 * explícitas para los nodos de decisión (`Sí` / `No`) y el conector asociado a
 * cada estructura repetitiva (FOR / WHILE / DO WHILE).
 *
 * Las aristas del documento se derivan de esta estructura para que agregar,
 * eliminar o reordenar pasos mantenga el flujo coherente sin crear aristas
 * huérfanas. Las aristas importadas que no encajan en el modelo secuencial se
 * conservan como `extraEdges`.
 */

export const BRANCH_LABELS = ['Sí', 'No'] as const
export type BranchLabel = (typeof BRANCH_LABELS)[number]

export interface DecisionBranches {
  readonly yes?: string
  readonly no?: string
}

export type DecisionBranchMap = Readonly<Record<string, DecisionBranches>>

export const LOOP_CONTROL_TYPES = ['for_loop', 'while_loop', 'do_while_loop'] as const
export type LoopControlType = (typeof LOOP_CONTROL_TYPES)[number]

export function isLoopControlType(type: ShapeType): type is LoopControlType {
  return (LOOP_CONTROL_TYPES as readonly string[]).includes(type)
}

/** Conector (círculo) que cierra o inicia el cuerpo de una estructura repetitiva. */
export interface LoopConnection {
  readonly connector?: string
}

export type LoopConnectionMap = Readonly<Record<string, LoopConnection>>

export interface FlowStructure {
  readonly branches: DecisionBranchMap
  readonly loops?: LoopConnectionMap
  readonly extraEdges: readonly DiagramEdge[]
}

interface HandlePair {
  readonly sourceHandle: Handle
  readonly targetHandle: Handle
}

function repetitiveLoopHandles(direction: Direction): HandlePair {
  const handles = REPETITIVE_LOOP_HANDLES[direction]
  return { sourceHandle: handles.source, targetHandle: handles.target }
}

/** Ordena copias de los nodos por `order` (y por id como desempate estable). */
export function sortNodesByOrder(nodes: readonly DiagramNode[]): DiagramNode[] {
  return [...nodes].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

/** Reasigna `order` secuencial 0..n-1 respetando la secuencia recibida. */
export function withNormalizedOrders(nodes: readonly DiagramNode[]): DiagramNode[] {
  return nodes.map((node, index) => (node.order === index ? node : { ...node, order: index }))
}

export function normalizeDocumentOrders(document: DiagramDocument): DiagramDocument {
  const nodes = withNormalizedOrders(sortNodesByOrder(document.nodes))
  const unchanged =
    nodes.length === document.nodes.length &&
    nodes.every((node, index) => node.order === document.nodes[index].order)
  return unchanged ? document : { ...document, nodes }
}

function nodeSuffix(nodeId: string): string {
  return nodeId.startsWith('node_') ? nodeId.slice(5) : nodeId
}

function handlePairFor(
  direction: Direction,
  sourceOrder: number,
  targetOrder: number,
): Pick<DiagramEdge, 'sourceHandle' | 'targetHandle'> {
  const handles = targetOrder <= sourceOrder ? LOOP_HANDLES[direction] : FORWARD_HANDLES[direction]
  return { sourceHandle: handles.source, targetHandle: handles.target }
}

function edgeSignature(edge: Pick<DiagramEdge, 'source' | 'target' | 'label'>): string {
  return `${edge.source}→${edge.target}:${edge.label}`
}

interface ResolvedLoopLinks {
  /** Control repetitivo → nodo conector válido que cierra (FOR/WHILE) o inicia (DO WHILE). */
  readonly connectorByLoop: ReadonlyMap<string, string>
  /** Conectores que cierran un WHILE y cuya salida inferior lleva la etiqueta `No`. */
  readonly whileExitConnectors: ReadonlySet<string>
}

function resolveLoopLinks(
  ordered: readonly DiagramNode[],
  nodeById: ReadonlyMap<string, DiagramNode>,
  loops: LoopConnectionMap,
): ResolvedLoopLinks {
  const connectorByLoop = new Map<string, string>()
  const whileExitConnectors = new Set<string>()

  for (const node of ordered) {
    if (!isLoopControlType(node.type)) {
      continue
    }
    const candidate = loops[node.id]?.connector
    if (!candidate || candidate === node.id) {
      continue
    }
    const connector = nodeById.get(candidate)
    if (!connector || connector.type !== 'connector') {
      continue
    }
    connectorByLoop.set(node.id, candidate)
    if (node.type === 'while_loop') {
      whileExitConnectors.add(candidate)
    }
  }

  return { connectorByLoop, whileExitConnectors }
}

/**
 * Genera las aristas del documento a partir de la secuencia de pasos, las
 * ramas de decisión, los conectores de ciclo y las aristas extra. Los
 * identificadores son deterministas:
 * - `edge_<origen>_<destino>` para el avance secuencial,
 * - `edge_<origen>_<destino>_no` para la rama `No` y las salidas `No` de ciclos,
 * - `edge_<origen>_<destino>_si` para una rama `Sí` que no apunta al siguiente paso,
 * - `edge_<origen>_<destino>_retorno` para la línea de retorno con el conector.
 */
export function regenerateEdges(
  nodes: readonly DiagramNode[],
  branches: DecisionBranchMap,
  extraEdges: readonly DiagramEdge[],
  direction: Direction,
  loops: LoopConnectionMap = {},
): DiagramEdge[] {
  const ordered = sortNodesByOrder(nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const nodeById = new Map(ordered.map((node) => [node.id, node]))
  const orderById = new Map(ordered.map((node, index) => [node.id, index]))
  const usedIds = new Set<string>()
  const derivedSignatures = new Set<string>()
  const { connectorByLoop, whileExitConnectors } = resolveLoopLinks(ordered, nodeById, loops)

  const uniqueId = (base: string): string => {
    if (!usedIds.has(base)) {
      usedIds.add(base)
      return base
    }
    let suffix = 2
    while (usedIds.has(`${base}-${suffix}`)) {
      suffix += 1
    }
    const id = `${base}-${suffix}`
    usedIds.add(id)
    return id
  }

  const makeEdge = (
    source: DiagramNode,
    targetId: string,
    label: string,
    baseId: string,
    type: DiagramEdge['type'] = 'orthogonal',
    handles?: HandlePair,
  ): DiagramEdge => {
    const sourceOrder = orderById.get(source.id) ?? 0
    const targetOrder = orderById.get(targetId) ?? sourceOrder + 1
    const edgeHandles = handles ?? handlePairFor(direction, sourceOrder, targetOrder)
    return {
      id: uniqueId(baseId),
      source: source.id,
      target: targetId,
      sourceHandle: edgeHandles.sourceHandle,
      targetHandle: edgeHandles.targetHandle,
      label,
      type,
    }
  }

  const edges: DiagramEdge[] = []
  const pushDerivedEdge = (
    source: DiagramNode,
    targetId: string,
    label: string,
    baseId: string,
    handles?: HandlePair,
  ): void => {
    const edge = makeEdge(source, targetId, label, baseId, 'orthogonal', handles)
    derivedSignatures.add(edgeSignature(edge))
    edges.push(edge)
  }

  ordered.forEach((node, index) => {
    const nextNode = ordered[index + 1]
    const nodeBranches = branches[node.id] ?? {}
    const loopConnectorId = connectorByLoop.get(node.id)

    if (node.type === 'decision') {
      const yesOverride =
        nodeBranches.yes && nodeBranches.yes !== node.id && nodeIds.has(nodeBranches.yes)
          ? nodeBranches.yes
          : undefined
      const yesTarget = yesOverride ?? nextNode?.id
      if (yesTarget) {
        const isDefault = yesTarget === nextNode?.id
        const baseId = isDefault
          ? `edge_${nodeSuffix(node.id)}_${nodeSuffix(yesTarget)}`
          : `edge_${nodeSuffix(node.id)}_${nodeSuffix(yesTarget)}_si`
        pushDerivedEdge(node, yesTarget, 'Sí', baseId)
      }

      const noTarget =
        nodeBranches.no && nodeBranches.no !== node.id && nodeIds.has(nodeBranches.no)
          ? nodeBranches.no
          : undefined
      if (noTarget) {
        pushDerivedEdge(
          node,
          noTarget,
          'No',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(noTarget)}_no`,
        )
      }
      return
    }

    if (node.type === 'for_loop' || node.type === 'while_loop') {
      // El control está al inicio: sale por la parte inferior hacia el cuerpo.
      if (nextNode) {
        pushDerivedEdge(
          node,
          nextNode.id,
          node.type === 'while_loop' ? 'Sí' : '',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}`,
        )
      }
      // El conector del cuerpo retorna por su lado izquierdo al control.
      if (loopConnectorId) {
        const connector = nodeById.get(loopConnectorId)
        if (connector) {
          pushDerivedEdge(
            connector,
            node.id,
            '',
            `edge_${nodeSuffix(connector.id)}_${nodeSuffix(node.id)}_retorno`,
            repetitiveLoopHandles(direction),
          )
        }
      }
      return
    }

    if (node.type === 'do_while_loop') {
      // El control está al final: `No` sale por la parte inferior y `Sí`
      // retorna desde la punta izquierda al conector inicial del cuerpo.
      if (nextNode) {
        pushDerivedEdge(
          node,
          nextNode.id,
          'No',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}_no`,
        )
      }
      if (loopConnectorId) {
        pushDerivedEdge(
          node,
          loopConnectorId,
          'Sí',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(loopConnectorId)}_retorno`,
          repetitiveLoopHandles(direction),
        )
      }
      return
    }

    if (nextNode) {
      const isWhileExit = node.type === 'connector' && whileExitConnectors.has(node.id)
      pushDerivedEdge(
        node,
        nextNode.id,
        isWhileExit ? 'No' : '',
        `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}${isWhileExit ? '_no' : ''}`,
      )
    }
  })

  for (const extra of extraEdges) {
    if (!nodeIds.has(extra.source) || !nodeIds.has(extra.target)) {
      continue
    }
    if (derivedSignatures.has(edgeSignature(extra))) {
      continue
    }
    const sourceOrder = orderById.get(extra.source) ?? 0
    const targetOrder = orderById.get(extra.target) ?? sourceOrder + 1
    const edgeId = uniqueId(extra.id || `edge_${nodeSuffix(extra.source)}_${nodeSuffix(extra.target)}`)
    derivedSignatures.add(edgeSignature(extra))
    edges.push({
      id: edgeId,
      source: extra.source,
      target: extra.target,
      ...handlePairFor(direction, sourceOrder, targetOrder),
      label: extra.label,
      type: extra.type,
    })
  }

  return edges
}

/**
 * Extrae la estructura (ramas explícitas, conectores de ciclo y aristas extra)
 * de un documento. Las aristas que forman la espina secuencial, las ramas
 * estándar o los retornos de estructuras repetitivas no se duplican en
 * `extraEdges`.
 */
export function extractFlowStructure(document: DiagramDocument): FlowStructure {
  const ordered = sortNodesByOrder(document.nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const nodeById = new Map(ordered.map((node) => [node.id, node]))
  const consumedEdgeIds = new Set<string>()
  const branches: Record<string, DecisionBranches> = {}
  const loops: Record<string, LoopConnection> = {}

  const takeEdge = (predicate: (edge: DiagramEdge) => boolean): DiagramEdge | undefined => {
    const edge = document.edges.find(
      (candidate) => !consumedEdgeIds.has(candidate.id) && predicate(candidate),
    )
    if (edge) {
      consumedEdgeIds.add(edge.id)
    }
    return edge
  }

  // Primero se reconocen los conectores de retorno de cada estructura repetitiva.
  for (const node of ordered) {
    if (node.type === 'for_loop' || node.type === 'while_loop') {
      const returnEdge = takeEdge(
        (edge) =>
          edge.target === node.id &&
          edge.label === '' &&
          nodeById.get(edge.source)?.type === 'connector',
      )
      if (returnEdge) {
        loops[node.id] = { connector: returnEdge.source }
      }
    } else if (node.type === 'do_while_loop') {
      const returnEdge = takeEdge(
        (edge) =>
          edge.source === node.id &&
          edge.label === 'Sí' &&
          nodeById.get(edge.target)?.type === 'connector',
      )
      if (returnEdge) {
        loops[node.id] = { connector: returnEdge.target }
      }
    }
  }

  const whileExitConnectors = new Set<string>()
  for (const [loopId, connection] of Object.entries(loops)) {
    if (nodeById.get(loopId)?.type === 'while_loop' && connection.connector) {
      whileExitConnectors.add(connection.connector)
    }
  }

  ordered.forEach((node, index) => {
    const nextNode = ordered[index + 1]

    if (node.type === 'decision') {
      const yesEdge = takeEdge(
        (edge) => edge.source === node.id && edge.label === 'Sí' && nodeIds.has(edge.target),
      )
      const noEdge = takeEdge(
        (edge) => edge.source === node.id && edge.label === 'No' && nodeIds.has(edge.target),
      )

      const branchesForNode: { yes?: string; no?: string } = {}
      if (yesEdge && yesEdge.target !== nextNode?.id) {
        branchesForNode.yes = yesEdge.target
      }
      if (noEdge) {
        branchesForNode.no = noEdge.target
      }
      if (branchesForNode.yes !== undefined || branchesForNode.no !== undefined) {
        branches[node.id] = branchesForNode
      }
      return
    }

    if (node.type === 'for_loop' || node.type === 'while_loop' || node.type === 'do_while_loop') {
      if (!nextNode) {
        return
      }
      const expectedLabel =
        node.type === 'while_loop' ? 'Sí' : node.type === 'do_while_loop' ? 'No' : ''
      takeEdge(
        (edge) =>
          edge.source === node.id &&
          edge.target === nextNode.id &&
          edge.label === expectedLabel,
      )
      return
    }

    if (nextNode) {
      const expectedLabel =
        node.type === 'connector' && whileExitConnectors.has(node.id) ? 'No' : ''
      takeEdge(
        (edge) =>
          edge.source === node.id &&
          edge.target === nextNode.id &&
          edge.label === expectedLabel,
      )
    }
  })

  const seenExtras = new Set<string>()
  const extraEdges: DiagramEdge[] = []
  for (const edge of document.edges) {
    if (consumedEdgeIds.has(edge.id)) {
      continue
    }
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      continue
    }
    const signature = edgeSignature(edge)
    if (seenExtras.has(signature)) {
      continue
    }
    seenExtras.add(signature)
    extraEdges.push({ ...edge })
  }

  return { branches, loops, extraEdges }
}

/** Reconstruye las aristas de un documento a partir de su estructura actual. */
export function rebuildDocumentEdges(
  document: DiagramDocument,
  structure: FlowStructure,
  direction: Direction = document.meta.direction,
): DiagramDocument {
  const nodes = withNormalizedOrders(sortNodesByOrder(document.nodes))
  const nextDocument: DiagramDocument = {
    meta: { ...document.meta, direction },
    nodes,
    edges: regenerateEdges(
      nodes,
      structure.branches,
      structure.extraEdges,
      direction,
      structure.loops ?? {},
    ),
  }
  return diagramDocumentSchema.parse(nextDocument)
}

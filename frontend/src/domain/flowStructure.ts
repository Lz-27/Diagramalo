import type { DiagramDocument, DiagramEdge, DiagramNode, Direction } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'
import { FORWARD_HANDLES, LOOP_HANDLES } from '../layout/layoutEngine.ts'

/**
 * Modelo estructural del flujo: una secuencia ordenada de pasos más ramas
 * explícitas para los nodos de decisión (`Sí` / `No`).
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

export interface FlowStructure {
  readonly branches: DecisionBranchMap
  readonly extraEdges: readonly DiagramEdge[]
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

/**
 * Genera las aristas del documento a partir de la secuencia de pasos, las
 * ramas de decisión y las aristas extra. Los identificadores son deterministas:
 * `edge_<origen>_<destino>` para el avance secuencial,
 * `edge_<origen>_<destino>_no` para la rama `No` y
 * `edge_<origen>_<destino>_si` para una rama `Sí` que no apunta al siguiente paso.
 */
export function regenerateEdges(
  nodes: readonly DiagramNode[],
  branches: DecisionBranchMap,
  extraEdges: readonly DiagramEdge[],
  direction: Direction,
): DiagramEdge[] {
  const ordered = sortNodesByOrder(nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const orderById = new Map(ordered.map((node, index) => [node.id, index]))
  const usedIds = new Set<string>()
  const derivedSignatures = new Set<string>()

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
  ): DiagramEdge => {
    const sourceOrder = orderById.get(source.id) ?? 0
    const targetOrder = orderById.get(targetId) ?? sourceOrder + 1
    return {
      id: uniqueId(baseId),
      source: source.id,
      target: targetId,
      ...handlePairFor(direction, sourceOrder, targetOrder),
      label,
      type,
    }
  }

  const edges: DiagramEdge[] = []

  ordered.forEach((node, index) => {
    const nextNode = ordered[index + 1]
    const nodeBranches = branches[node.id] ?? {}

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
        const edge = makeEdge(node, yesTarget, 'Sí', baseId)
        derivedSignatures.add(edgeSignature(edge))
        edges.push(edge)
      }

      const noTarget =
        nodeBranches.no && nodeBranches.no !== node.id && nodeIds.has(nodeBranches.no)
          ? nodeBranches.no
          : undefined
      if (noTarget) {
        const edge = makeEdge(
          node,
          noTarget,
          'No',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(noTarget)}_no`,
        )
        derivedSignatures.add(edgeSignature(edge))
        edges.push(edge)
      }
      return
    }

    if (nextNode) {
      const edge = makeEdge(
        node,
        nextNode.id,
        '',
        `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}`,
      )
      derivedSignatures.add(edgeSignature(edge))
      edges.push(edge)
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
 * Extrae la estructura (ramas explícitas y aristas extra) de un documento.
 * Las aristas que forman la espina secuencial o las ramas estándar no se
 * duplican en `extraEdges`.
 */
export function extractFlowStructure(document: DiagramDocument): FlowStructure {
  const ordered = sortNodesByOrder(document.nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const consumedEdgeIds = new Set<string>()
  const branches: Record<string, DecisionBranches> = {}

  const takeEdge = (predicate: (edge: DiagramEdge) => boolean): DiagramEdge | undefined => {
    const edge = document.edges.find(
      (candidate) => !consumedEdgeIds.has(candidate.id) && predicate(candidate),
    )
    if (edge) {
      consumedEdgeIds.add(edge.id)
    }
    return edge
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

    if (nextNode) {
      takeEdge(
        (edge) => edge.source === node.id && edge.target === nextNode.id && edge.label === '',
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

  return { branches, extraEdges }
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
    edges: regenerateEdges(nodes, structure.branches, structure.extraEdges, direction),
  }
  return diagramDocumentSchema.parse(nextDocument)
}

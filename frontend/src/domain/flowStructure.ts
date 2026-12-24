import type { DiagramDocument, DiagramEdge, DiagramNode, Direction, Handle } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'
import {
  FORWARD_HANDLES,
  LOOP_HANDLES,
  REPETITIVE_LOOP_HANDLES,
  ROTATED_HANDLE,
} from '../layout/layoutEngine.ts'
import type { ShapeType } from './shapeRegistry.ts'

/**
 * Modelo estructural del flujo: una secuencia ordenada de pasos, ramas
 * explícitas para los nodos de decisión (`Sí` / `No`) con su conector de
 * convergencia, opciones de la estructura `switch` (`SEGÚN`) y el conector
 * asociado a cada estructura repetitiva (FOR / WHILE / DO WHILE).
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
  /** Conector (círculo) obligatorio donde convergen las ramas Sí y No. */
  readonly connector?: string
}

export type DecisionBranchMap = Readonly<Record<string, DecisionBranches>>

export const LOOP_CONTROL_TYPES = ['for_loop', 'while_loop', 'do_while_loop'] as const
export type LoopControlType = (typeof LOOP_CONTROL_TYPES)[number]

export function isLoopControlType(type: ShapeType): type is LoopControlType {
  return (LOOP_CONTROL_TYPES as readonly string[]).includes(type)
}

export const DEFAULT_SWITCH_OPTION_LABELS = [
  'Opción 1',
  'Opción 2',
  'Opción 3',
] as const

/** Opción individual de la estructura condicional múltiple `SEGÚN (SWITCH)`. */
export interface SwitchOption {
  readonly label: string
  readonly target?: string
}

/** Opciones y conector de convergencia de una estructura `switch`. */
export interface SwitchConnection {
  readonly options: readonly SwitchOption[]
  readonly connector?: string
}

export type SwitchConnectionMap = Readonly<Record<string, SwitchConnection>>

/** Crea las tres opciones por defecto de una estructura `switch` vacía. */
export function defaultSwitchOptions(): SwitchOption[] {
  return DEFAULT_SWITCH_OPTION_LABELS.map((label) => ({ label }))
}

/** Conector (círculo) que cierra o inicia el cuerpo de una estructura repetitiva. */
export interface LoopConnection {
  readonly connector?: string
}

export type LoopConnectionMap = Readonly<Record<string, LoopConnection>>

export interface FlowStructure {
  readonly branches: DecisionBranchMap
  readonly loops?: LoopConnectionMap
  readonly switches?: SwitchConnectionMap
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

/** Orientación de un par de puertos definido originalmente en TB. */
function orientedHandles(
  sourceHandle: Handle,
  targetHandle: Handle,
  direction: Direction,
): HandlePair {
  if (direction === 'TB') {
    return { sourceHandle, targetHandle }
  }
  return {
    sourceHandle: ROTATED_HANDLE[sourceHandle],
    targetHandle: ROTATED_HANDLE[targetHandle],
  }
}

function switchOptionLabel(label: string, index: number): string {
  const trimmed = label.trim()
  return trimmed || `Opción ${index + 1}`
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

interface PlannedBranchEdge {
  readonly label: string
  readonly targetId: string
  readonly sourceHandle: Handle
  readonly targetHandle: Handle
  readonly baseId: string
}

type ConditionalPlan =
  | {
      readonly kind: 'decision'
      readonly connectorId: string
      readonly branchEdges: readonly PlannedBranchEdge[]
    }
  | {
      readonly kind: 'switch'
      readonly connectorId: string
      readonly branchEdges: readonly PlannedBranchEdge[]
    }

/**
 * Genera las aristas del documento a partir de la secuencia de pasos, las
 * ramas de decisión, las opciones de `switch`, los conectores de ciclo y las
 * aristas extra. Los identificadores son deterministas:
 * - `edge_<origen>_<destino>` para el avance secuencial,
 * - `edge_<origen>_<destino>_no` para la rama `No` y las salidas `No` de ciclos,
 * - `edge_<origen>_<destino>_si` para una rama `Sí` que no apunta al siguiente paso,
 * - `edge_<origen>_<destino>_op<N>` para cada opción de un `switch`,
 * - `edge_<origen>_<destino>_retorno` para la línea de retorno con el conector.
 */
export function regenerateEdges(
  nodes: readonly DiagramNode[],
  branches: DecisionBranchMap,
  extraEdges: readonly DiagramEdge[],
  direction: Direction,
  loops: LoopConnectionMap = {},
  switches: SwitchConnectionMap = {},
): DiagramEdge[] {
  const ordered = sortNodesByOrder(nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const nodeById = new Map(ordered.map((node) => [node.id, node]))
  const orderById = new Map(ordered.map((node, index) => [node.id, index]))
  const usedIds = new Set<string>()
  const derivedSignatures = new Set<string>()
  const { connectorByLoop, whileExitConnectors } = resolveLoopLinks(ordered, nodeById, loops)

  const plans = new Map<string, ConditionalPlan>()
  /** Paso final de un bloque de rama → conector de convergencia del condicional. */
  const nextOverride = new Map<string, string>()
  /** Puerto de entrada al conector para la arista de convergencia de cada bloque. */
  const convergenceBySource = new Map<
    string,
    { readonly connectorId: string; readonly targetHandle: Handle }
  >()

  const registerBlockBoundaries = (
    connectorId: string,
    targetIndices: readonly number[],
    connectorIndex: number,
    handleForBlock: (startIndex: number, position: number, total: number) => Handle,
  ): void => {
    const uniqueStarts = [
      ...new Set(targetIndices.filter((index) => index < connectorIndex)),
    ].sort((a, b) => a - b)
    uniqueStarts.forEach((startIndex, position) => {
      const nextStart =
        position + 1 < uniqueStarts.length ? uniqueStarts[position + 1] : connectorIndex
      const endNode = ordered[nextStart - 1]
      if (!endNode) {
        return
      }
      nextOverride.set(endNode.id, connectorId)
      convergenceBySource.set(endNode.id, {
        connectorId,
        targetHandle: handleForBlock(startIndex, position, uniqueStarts.length),
      })
    })
  }

  // 1) Planifica las estructuras condicionales con conector de convergencia.
  ordered.forEach((node, controlIndex) => {
    if (node.type === 'decision') {
      const entry = branches[node.id]
      const connectorId = entry?.connector
      if (!connectorId || connectorId === node.id) {
        return
      }
      const connector = nodeById.get(connectorId)
      const connectorIndex = orderById.get(connectorId)
      if (
        !connector ||
        connector.type !== 'connector' ||
        connectorIndex === undefined ||
        connectorIndex <= controlIndex
      ) {
        return
      }

      const isValidTarget = (id: string | undefined): id is string =>
        typeof id === 'string' && id !== node.id && nodeIds.has(id)
      const defaultNextId = nextOverride.get(node.id) ?? ordered[controlIndex + 1]?.id
      const yesTarget = isValidTarget(entry?.yes) ? entry.yes : defaultNextId
      const noTarget = isValidTarget(entry?.no) ? entry.no : connector.id
      if (!yesTarget || !noTarget) {
        return
      }
      const yesIndex = orderById.get(yesTarget)
      const noIndex = orderById.get(noTarget)
      if (
        yesIndex === undefined ||
        noIndex === undefined ||
        yesIndex <= controlIndex ||
        yesIndex > connectorIndex ||
        noIndex <= controlIndex ||
        noIndex > connectorIndex
      ) {
        return
      }

      const yesToBlock = yesTarget !== connector.id
      const noToBlock = noTarget !== connector.id
      const yesSource: Handle = yesToBlock ? (noToBlock ? 'left' : 'bottom') : 'left'
      const noSource: Handle = 'right'
      const yesTargetHandle: Handle = yesToBlock
        ? 'top'
        : yesSource === 'bottom'
          ? 'top'
          : yesSource === 'left'
            ? 'left'
            : 'right'
      const noTargetHandle: Handle = noToBlock ? 'top' : 'right'

      plans.set(node.id, {
        kind: 'decision',
        connectorId: connector.id,
        branchEdges: [
          {
            label: 'Sí',
            targetId: yesTarget,
            sourceHandle: yesSource,
            targetHandle: yesTargetHandle,
            baseId:
              yesTarget === defaultNextId
                ? `edge_${nodeSuffix(node.id)}_${nodeSuffix(yesTarget)}`
                : `edge_${nodeSuffix(node.id)}_${nodeSuffix(yesTarget)}_si`,
          },
          {
            label: 'No',
            targetId: noTarget,
            sourceHandle: noSource,
            targetHandle: noTargetHandle,
            baseId: `edge_${nodeSuffix(node.id)}_${nodeSuffix(noTarget)}_no`,
          },
        ],
      })

      registerBlockBoundaries(
        connector.id,
        [yesIndex, noIndex],
        connectorIndex,
        (startIndex) => {
          if (yesIndex === noIndex) {
            return 'top'
          }
          if (yesIndex !== connectorIndex && startIndex === yesIndex) {
            return noToBlock ? 'left' : 'top'
          }
          if (noIndex !== connectorIndex && startIndex === noIndex) {
            return yesToBlock ? 'right' : 'top'
          }
          return 'top'
        },
      )
      return
    }

    if (node.type !== 'switch') {
      return
    }
    const entry = switches[node.id]
    const connectorId = entry?.connector
    if (!connectorId || connectorId === node.id) {
      return
    }
    const connector = nodeById.get(connectorId)
    const connectorIndex = orderById.get(connectorId)
    if (
      !connector ||
      connector.type !== 'connector' ||
      connectorIndex === undefined ||
      connectorIndex <= controlIndex
    ) {
      return
    }

    const rawOptions = entry?.options?.length ? entry.options : defaultSwitchOptions()
    const resolved = rawOptions.map((option, index) => {
      const label = switchOptionLabel(option.label, index)
      const explicitTarget =
        option.target &&
        option.target !== node.id &&
        nodeIds.has(option.target)
          ? option.target
          : undefined
      return {
        label,
        explicitTarget,
        targetId: explicitTarget ?? connector.id,
      }
    })
    const targetsInRegion = resolved.every(({ explicitTarget }) => {
      if (!explicitTarget) {
        return true
      }
      const index = orderById.get(explicitTarget)
      return index !== undefined && index > controlIndex && index <= connectorIndex
    })
    if (!targetsInRegion) {
      return
    }

    plans.set(node.id, {
      kind: 'switch',
      connectorId: connector.id,
      branchEdges: resolved.map(({ label, targetId }, index) => ({
        label,
        targetId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        baseId: `edge_${nodeSuffix(node.id)}_${nodeSuffix(targetId)}_op${index + 1}`,
      })),
    })

    registerBlockBoundaries(
      connector.id,
      resolved.map(({ targetId }) => orderById.get(targetId) ?? connectorIndex),
      connectorIndex,
      (_startIndex, position, total) =>
        total >= 2 ? (position === 0 ? 'left' : position === total - 1 ? 'right' : 'top') : 'top',
    )
  })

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

  const effectiveNextNode = (node: DiagramNode, index: number): DiagramNode | undefined => {
    const override = nextOverride.get(node.id)
    return override ? nodeById.get(override) : ordered[index + 1]
  }

  const forwardHandlesFor = (
    source: DiagramNode,
    targetId: string,
    sourceOrder: number,
    targetOrder: number,
  ): Pick<DiagramEdge, 'sourceHandle' | 'targetHandle'> => {
    const convergence = convergenceBySource.get(source.id)
    if (convergence && convergence.connectorId === targetId) {
      return orientedHandles('bottom', convergence.targetHandle, direction)
    }
    return handlePairFor(direction, sourceOrder, targetOrder)
  }

  // 2) Deriva las aristas respetando los bloques y la convergencia.
  ordered.forEach((node, index) => {
    const nextNode = effectiveNextNode(node, index)
    const nodeBranches = branches[node.id] ?? {}
    const loopConnectorId = connectorByLoop.get(node.id)

    if (node.type === 'decision') {
      const plan = plans.get(node.id)
      if (plan) {
        for (const branch of plan.branchEdges) {
          pushDerivedEdge(
            node,
            branch.targetId,
            branch.label,
            branch.baseId,
            orientedHandles(branch.sourceHandle, branch.targetHandle, direction),
          )
        }
        return
      }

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
        const sourceOrder = orderById.get(node.id) ?? 0
        const targetOrder = orderById.get(yesTarget) ?? sourceOrder + 1
        pushDerivedEdge(
          node,
          yesTarget,
          'Sí',
          baseId,
          forwardHandlesFor(node, yesTarget, sourceOrder, targetOrder),
        )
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

    if (node.type === 'switch') {
      const plan = plans.get(node.id)
      if (plan) {
        for (const branch of plan.branchEdges) {
          pushDerivedEdge(
            node,
            branch.targetId,
            branch.label,
            branch.baseId,
            orientedHandles(branch.sourceHandle, branch.targetHandle, direction),
          )
        }
        return
      }

      const options = switches[node.id]?.options ?? []
      options.forEach((option, optionIndex) => {
        const targetId = option.target
        if (!targetId || targetId === node.id || !nodeIds.has(targetId)) {
          return
        }
        const sourceOrder = orderById.get(node.id) ?? 0
        const targetOrder = orderById.get(targetId) ?? sourceOrder + 1
        const handles =
          targetOrder <= sourceOrder ? LOOP_HANDLES[direction] : FORWARD_HANDLES[direction]
        pushDerivedEdge(
          node,
          targetId,
          switchOptionLabel(option.label, optionIndex),
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(targetId)}_op${optionIndex + 1}`,
          { sourceHandle: handles.source, targetHandle: handles.target },
        )
      })
      return
    }

    if (node.type === 'for_loop' || node.type === 'while_loop') {
      // El control está al inicio: sale por la parte inferior hacia el cuerpo.
      if (nextNode) {
        const sourceOrder = orderById.get(node.id) ?? 0
        const targetOrder = orderById.get(nextNode.id) ?? sourceOrder + 1
        pushDerivedEdge(
          node,
          nextNode.id,
          node.type === 'while_loop' ? 'Sí' : '',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}`,
          forwardHandlesFor(node, nextNode.id, sourceOrder, targetOrder),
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
        const sourceOrder = orderById.get(node.id) ?? 0
        const targetOrder = orderById.get(nextNode.id) ?? sourceOrder + 1
        pushDerivedEdge(
          node,
          nextNode.id,
          'No',
          `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}_no`,
          forwardHandlesFor(node, nextNode.id, sourceOrder, targetOrder),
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
      const sourceOrder = orderById.get(node.id) ?? 0
      const targetOrder = orderById.get(nextNode.id) ?? sourceOrder + 1
      pushDerivedEdge(
        node,
        nextNode.id,
        isWhileExit ? 'No' : '',
        `edge_${nodeSuffix(node.id)}_${nodeSuffix(nextNode.id)}${isWhileExit ? '_no' : ''}`,
        forwardHandlesFor(node, nextNode.id, sourceOrder, targetOrder),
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

interface DetectionBranch {
  readonly edgeId: string
  readonly label: string
  readonly target: string
}

interface ConditionalDetection {
  readonly kind: 'decision' | 'switch'
  readonly connectorId: string
  readonly branches: readonly DetectionBranch[]
}

function detectConditionalConvergence(
  ordered: readonly DiagramNode[],
  orderById: ReadonlyMap<string, number>,
  outgoingBySource: ReadonlyMap<string, readonly DiagramEdge[]>,
): {
  readonly detections: ReadonlyMap<string, ConditionalDetection>
  readonly nextOverride: ReadonlyMap<string, string>
} {
  const detections = new Map<string, ConditionalDetection>()
  const overrideEntries: Array<{ nodeId: string; connectorId: string }> = []

  ordered.forEach((node, controlIndex) => {
    if (node.type !== 'decision' && node.type !== 'switch') {
      return
    }
    const outgoing = outgoingBySource.get(node.id) ?? []
    let branches: DetectionBranch[]

    if (node.type === 'decision') {
      const yes = outgoing.find((edge) => edge.label === 'Sí' && edge.target !== node.id)
      const no = outgoing.find((edge) => edge.label === 'No' && edge.target !== node.id)
      if (!yes || !no) {
        return
      }
      branches = [
        { edgeId: yes.id, label: yes.label, target: yes.target },
        { edgeId: no.id, label: no.label, target: no.target },
      ]
    } else {
      const optionEdges = outgoing.filter(
        (edge) => edge.label.trim() !== '' && edge.target !== node.id,
      )
      if (optionEdges.length === 0) {
        return
      }
      branches = optionEdges.map((edge) => ({
        edgeId: edge.id,
        label: edge.label,
        target: edge.target,
      }))
    }

    const branchIndices: number[] = []
    for (const branch of branches) {
      const index = orderById.get(branch.target)
      if (index === undefined) {
        return
      }
      branchIndices.push(index)
    }

    const reachesConnector = (startId: string, connectorId: string, connectorIndex: number): boolean => {
      if (startId === connectorId) {
        return true
      }
      const seen = new Set<string>([startId])
      const queue = [startId]
      while (queue.length > 0) {
        const current = queue.shift()!
        for (const edge of outgoingBySource.get(current) ?? []) {
          const fromIndex = orderById.get(edge.source)
          const toIndex = orderById.get(edge.target)
          if (fromIndex === undefined || toIndex === undefined) {
            continue
          }
          if (toIndex <= fromIndex || toIndex > connectorIndex) {
            continue
          }
          if (edge.target === connectorId) {
            return true
          }
          if (!seen.has(edge.target)) {
            seen.add(edge.target)
            queue.push(edge.target)
          }
        }
      }
      return false
    }

    for (let connectorIndex = controlIndex + 1; connectorIndex < ordered.length; connectorIndex += 1) {
      const candidate = ordered[connectorIndex]
      if (candidate.type !== 'connector') {
        continue
      }
      if (branchIndices.some((index) => index <= controlIndex || index > connectorIndex)) {
        continue
      }
      if (!branches.every((branch) => reachesConnector(branch.target, candidate.id, connectorIndex))) {
        continue
      }

      detections.set(node.id, {
        kind: node.type,
        connectorId: candidate.id,
        branches,
      })

      const blockStarts = [
        ...new Set(branchIndices.filter((index) => index < connectorIndex)),
      ].sort((a, b) => a - b)
      blockStarts.forEach((_startIndex, position) => {
        const nextStart =
          position + 1 < blockStarts.length ? blockStarts[position + 1] : connectorIndex
        const endNode = ordered[nextStart - 1]
        if (endNode) {
          overrideEntries.push({ nodeId: endNode.id, connectorId: candidate.id })
        }
      })
      break
    }
  })

  const nextOverride = new Map<string, string>()
  for (const entry of overrideEntries) {
    if (!nextOverride.has(entry.nodeId)) {
      nextOverride.set(entry.nodeId, entry.connectorId)
    }
  }
  return { detections, nextOverride }
}

/**
 * Extrae la estructura (ramas explícitas, conectores de convergencia,
 * opciones de `switch`, conectores de ciclo y aristas extra) de un documento.
 * Las aristas que forman la espina secuencial, las ramas estándar, las
 * convergencias o los retornos de estructuras repetitivas no se duplican en
 * `extraEdges`.
 */
export function extractFlowStructure(document: DiagramDocument): FlowStructure {
  const ordered = sortNodesByOrder(document.nodes)
  const nodeIds = new Set(ordered.map((node) => node.id))
  const nodeById = new Map(ordered.map((node) => [node.id, node]))
  const orderById = new Map(ordered.map((node, index) => [node.id, index]))
  const consumedEdgeIds = new Set<string>()
  const branches: Record<string, DecisionBranches> = {}
  const loops: Record<string, LoopConnection> = {}
  const switches: Record<string, SwitchConnection> = {}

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

  const outgoingBySource = new Map<string, DiagramEdge[]>()
  for (const edge of document.edges) {
    if (
      consumedEdgeIds.has(edge.id) ||
      !nodeIds.has(edge.source) ||
      !nodeIds.has(edge.target)
    ) {
      continue
    }
    const list = outgoingBySource.get(edge.source) ?? []
    list.push(edge)
    outgoingBySource.set(edge.source, list)
  }

  const { detections, nextOverride } = detectConditionalConvergence(
    ordered,
    orderById,
    outgoingBySource,
  )
  const effectiveNext = (node: DiagramNode, index: number): DiagramNode | undefined => {
    const override = nextOverride.get(node.id)
    return override ? nodeById.get(override) : ordered[index + 1]
  }

  ordered.forEach((node, index) => {
    const nextNode = effectiveNext(node, index)

    if (node.type === 'decision') {
      const detection = detections.get(node.id)
      if (detection?.kind === 'decision') {
        const yesBranch = detection.branches.find((branch) => branch.label === 'Sí')
        const noBranch = detection.branches.find((branch) => branch.label === 'No')
        const yesEdge = yesBranch ? takeEdge((edge) => edge.id === yesBranch.edgeId) : undefined
        const noEdge = noBranch ? takeEdge((edge) => edge.id === noBranch.edgeId) : undefined
        if (yesEdge && noEdge) {
          const branchesForNode: { yes?: string; no?: string; connector: string } = {
            connector: detection.connectorId,
          }
          if (yesEdge.target !== nextNode?.id) {
            branchesForNode.yes = yesEdge.target
          }
          if (noEdge.target !== detection.connectorId) {
            branchesForNode.no = noEdge.target
          }
          branches[node.id] = branchesForNode
          return
        }
      }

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

    if (node.type === 'switch') {
      const detection = detections.get(node.id)
      if (detection?.kind === 'switch') {
        const options: SwitchOption[] = []
        let complete = true
        for (const branch of detection.branches) {
          const edge = takeEdge((candidate) => candidate.id === branch.edgeId)
          if (!edge) {
            complete = false
            break
          }
          options.push({
            label: edge.label,
            ...(edge.target !== detection.connectorId ? { target: edge.target } : {}),
          })
        }
        if (complete && options.length > 0) {
          switches[node.id] = { options, connector: detection.connectorId }
          return
        }
      }

      const options: SwitchOption[] = []
      for (const edge of document.edges) {
        if (consumedEdgeIds.has(edge.id)) {
          continue
        }
        if (
          edge.source !== node.id ||
          edge.label.trim() === '' ||
          edge.target === node.id ||
          !nodeIds.has(edge.target)
        ) {
          continue
        }
        const taken = takeEdge((candidate) => candidate.id === edge.id)
        if (taken) {
          options.push({ label: taken.label, target: taken.target })
        }
      }
      if (options.length > 0) {
        switches[node.id] = { options }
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

  return { branches, loops, switches, extraEdges }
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
      structure.switches ?? {},
    ),
  }
  return diagramDocumentSchema.parse(nextDocument)
}

import { create } from 'zustand'
import type { StoreApi, UseBoundStore } from 'zustand'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import {
  extractFlowStructure,
  isLoopControlType,
  normalizeDocumentOrders,
  rebuildDocumentEdges,
  sortNodesByOrder,
  withNormalizedOrders,
  type BranchLabel,
  type DecisionBranchMap,
  type DecisionBranches,
  type LoopConnection,
  type LoopConnectionMap,
} from '../domain/flowStructure.ts'
import type {
  DiagramDocument,
  DiagramEdge,
  DiagramNode,
  Direction,
} from '../domain/ir.ts'
import {
  formatValidationIssues,
  safeValidateDiagramDocument,
} from '../domain/ir.ts'
import {
  fitDocumentNodesToLabels,
  fitNodeToLabel,
} from '../domain/nodeSizing.ts'
import { getShapeDefinition, type ShapeType } from '../domain/shapeRegistry.ts'
import {
  DEFAULT_THEME_ID,
  THEME_IDS,
  getNodeStyle,
  type ThemeId,
} from '../domain/themes.ts'
import { elkLayoutEngine } from '../layout/elkLayout.ts'
import type { LayoutEngine, LayoutResult } from '../layout/layoutEngine.ts'

export const STORAGE_KEY = 'diagramalo.diagram.v1'
const HISTORY_LIMIT = 50

export type LayoutStatus = 'idle' | 'layouting' | 'ready' | 'error'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface DiagramStoreOptions {
  engine?: LayoutEngine
  /** `null` desactiva la persistencia; por defecto usa `localStorage` si existe. */
  storage?: StorageLike | null
  autoLayout?: boolean
  initialDocument?: DiagramDocument
  storageKey?: string
}

export interface AddStepInput {
  id?: string
  label?: string
  type?: ShapeType
  /** Inserta el nuevo paso justo después del nodo indicado; por defecto al final. */
  afterNodeId?: string
}

export interface ImportResult {
  ok: boolean
  errors: string[]
}

export interface DiagramStoreState {
  document: DiagramDocument
  branches: DecisionBranchMap
  loops: LoopConnectionMap
  extraEdges: readonly DiagramEdge[]
  layout: LayoutResult | null
  layoutStatus: LayoutStatus
  layoutError: string | null
  selectedNodeId: string | null
  past: readonly DiagramDocument[]
  future: readonly DiagramDocument[]

  addStep(input?: AddStepInput): string
  updateStepLabel(nodeId: string, label: string): void
  updateStepType(nodeId: string, type: ShapeType): void
  duplicateStep(nodeId: string): string | null
  deleteStep(nodeId: string): void
  reorderSteps(orderedIds: readonly string[]): boolean
  setDecisionBranch(
    nodeId: string,
    branchLabel: BranchLabel,
    targetNodeId: string | null,
  ): boolean
  setLoopConnector(nodeId: string, connectorNodeId: string | null): boolean
  setDirection(direction: Direction): void
  setTheme(themeId: ThemeId | string): boolean
  setTitle(title: string): void
  loadTemplate(): void
  importJson(rawJson: string): ImportResult
  exportJson(pretty?: boolean): string
  undo(): void
  redo(): void
  selectNode(nodeId: string | null): void
  recalculateLayout(): Promise<LayoutResult | null>
}

export type DiagramStore = UseBoundStore<StoreApi<DiagramStoreState>>

type CommitOverrides = Partial<
  Pick<DiagramStoreState, 'branches' | 'loops' | 'extraEdges' | 'selectedNodeId'>
>

function resolveDefaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage as StorageLike
    }
  } catch {
    // Acceso denegado (modo privado o entorno sin DOM).
  }
  return null
}

function resolveThemeId(themeId: string): ThemeId | null {
  return (THEME_IDS as readonly string[]).includes(themeId) ? (themeId as ThemeId) : null
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const copy: Record<string, T> = {}
  for (const [entryKey, value] of Object.entries(record)) {
    if (entryKey !== key) {
      copy[entryKey] = value
    }
  }
  return copy
}

/** Descarta la configuración de un control repetitivo y las referencias a un conector eliminado. */
function withoutLoopNode(loops: LoopConnectionMap, nodeId: string): LoopConnectionMap {
  const next: Record<string, LoopConnection> = {}
  let changed = false
  for (const [loopId, entry] of Object.entries(loops)) {
    if (loopId === nodeId || entry.connector === nodeId) {
      changed = true
      continue
    }
    next[loopId] = entry
  }
  return changed ? next : loops
}

function withoutLoopKey(loops: LoopConnectionMap, nodeId: string): LoopConnectionMap {
  return loops[nodeId] ? withoutKey(loops, nodeId) : loops
}

function withoutConnectorReferences(
  loops: LoopConnectionMap,
  nodeId: string,
): LoopConnectionMap {
  let changed = false
  const next: Record<string, LoopConnection> = {}
  for (const [loopId, entry] of Object.entries(loops)) {
    if (entry.connector === nodeId) {
      changed = true
      continue
    }
    next[loopId] = entry
  }
  return changed ? next : loops
}

function nextNodeId(nodes: readonly DiagramNode[]): string {
  const usedIds = new Set(nodes.map((node) => node.id))
  const numericIds = nodes
    .map((node) => /^node_(\d+)$/.exec(node.id))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
  let candidate = Math.max(0, ...numericIds) + 1
  while (usedIds.has(`node_${candidate}`)) {
    candidate += 1
  }
  return `node_${candidate}`
}

function nextStepLabel(nodes: readonly DiagramNode[]): string {
  const stepNumbers = nodes
    .map((node) => /^Paso (\d+)$/.exec(node.label))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
  const nextNumber = stepNumbers.length > 0 ? Math.max(...stepNumbers) + 1 : nodes.length + 1
  return `Paso ${nextNumber}`
}

function loadInitialDocument(
  options: DiagramStoreOptions,
  storage: StorageLike | null,
  storageKey: string,
): DiagramDocument {
  if (options.initialDocument) {
    return fitDocumentNodesToLabels(normalizeDocumentOrders(options.initialDocument))
  }

  if (storage) {
    try {
      const raw = storage.getItem(storageKey)
      if (raw) {
        const validation = safeValidateDiagramDocument(JSON.parse(raw))
        if (validation.success) {
          return fitDocumentNodesToLabels(normalizeDocumentOrders(validation.data))
        }
      }
    } catch {
      // Documento persistido corrupto: se ignora y se cae a la plantilla demo.
    }
  }

  return fitDocumentNodesToLabels(createDemoTemplate())
}

/**
 * Crea una instancia aislada del store del diagrama.
 *
 * Se usa la fábrica para las pruebas y para poder inyectar un motor de layout
 * distinto (por ejemplo Dagre en el futuro o un doble en tests).
 */
export function createDiagramStore(options: DiagramStoreOptions = {}): DiagramStore {
  const engine = options.engine ?? elkLayoutEngine
  const autoLayout = options.autoLayout ?? true
  const storage =
    options.storage === undefined ? resolveDefaultStorage() : options.storage
  const storageKey = options.storageKey ?? STORAGE_KEY
  let layoutRequestId = 0

  const initialDocument = loadInitialDocument(options, storage, storageKey)
  const initialStructure = extractFlowStructure(initialDocument)

  const store = create<DiagramStoreState>((set, get) => {
    const commit = (nextDocument: DiagramDocument, overrides: CommitOverrides = {}): void => {
      const previous = get()
      set({
        document: nextDocument,
        branches: overrides.branches ?? previous.branches,
        loops: overrides.loops ?? previous.loops,
        extraEdges: overrides.extraEdges ?? previous.extraEdges,
        selectedNodeId:
          overrides.selectedNodeId === undefined
            ? previous.selectedNodeId
            : overrides.selectedNodeId,
        past: [...previous.past, previous.document].slice(-HISTORY_LIMIT),
        future: [],
      })
    }

    const scheduleLayout = (): void => {
      if (autoLayout) {
        void get().recalculateLayout()
      }
    }

    return {
      document: initialDocument,
      branches: initialStructure.branches,
      loops: initialStructure.loops ?? {},
      extraEdges: initialStructure.extraEdges,
      layout: null,
      layoutStatus: 'idle',
      layoutError: null,
      selectedNodeId: null,
      past: [],
      future: [],

      addStep: (input = {}) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const type = input.type ?? 'process'
        const shape = getShapeDefinition(type)
        const themeId = resolveThemeId(state.document.meta.theme) ?? DEFAULT_THEME_ID

        let id: string
        if (input.id !== undefined) {
          if (state.document.nodes.some((node) => node.id === input.id)) {
            throw new Error(`Ya existe un nodo con id '${input.id}'`)
          }
          id = input.id
        } else {
          id = nextNodeId(ordered)
        }

        let insertAt = ordered.length
        if (input.afterNodeId !== undefined) {
          const anchorIndex = ordered.findIndex((node) => node.id === input.afterNodeId)
          if (anchorIndex === -1) {
            throw new Error(`No existe el nodo de referencia '${input.afterNodeId}'`)
          }
          insertAt = anchorIndex + 1
        }

        const label =
          input.label ??
          (type === 'decision'
            ? '¿Condición?'
            : type === 'for_loop'
              ? 'Item = Valor_Inicial, Valor_Final, ++'
              : type === 'while_loop' || type === 'do_while_loop'
                ? 'Condición'
                : nextStepLabel(state.document.nodes))
        const node = fitNodeToLabel({
          id,
          order: insertAt,
          type,
          label,
          x: 0,
          y: 0,
          width: shape.defaultWidth,
          height: shape.defaultHeight,
          style: getNodeStyle(themeId, type),
        })
        const nodes = withNormalizedOrders([
          ...ordered.slice(0, insertAt),
          node,
          ...ordered.slice(insertAt),
        ])
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches: state.branches, loops: state.loops, extraEdges: state.extraEdges },
        )

        commit(nextDocument, { selectedNodeId: id })
        scheduleLayout()
        return id
      },

      updateStepLabel: (nodeId, label) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (!node || node.label === label) {
          return
        }
        const resized = fitNodeToLabel({ ...node, label })
        const nextDocument: DiagramDocument = {
          ...state.document,
          nodes: state.document.nodes.map((candidate) =>
            candidate.id === nodeId ? resized : candidate,
          ),
        }
        commit(nextDocument)
        if (resized.height !== node.height) {
          scheduleLayout()
        }
      },

      updateStepType: (nodeId, type) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (!node || node.type === type) {
          return
        }
        const shape = getShapeDefinition(type)
        const themeId = resolveThemeId(state.document.meta.theme) ?? DEFAULT_THEME_ID
        const nodes = state.document.nodes.map((candidate) =>
          candidate.id === nodeId
            ? fitNodeToLabel({
                ...candidate,
                type,
                width: shape.defaultWidth,
                height: shape.defaultHeight,
                style: getNodeStyle(themeId, type),
              })
            : candidate,
        )

        // Si el nodo deja de ser una decisión, sus ramas Sí/No dejan de aplicar.
        const branches =
          type !== 'decision' && state.branches[nodeId]
            ? withoutKey(state.branches, nodeId)
            : state.branches
        // Los controles repetitivos solo conservan su conector si siguen siendo
        // un ciclo; un conector convertido en otra figura libera sus ciclos.
        let loops = isLoopControlType(type)
          ? state.loops
          : withoutLoopKey(state.loops, nodeId)
        if (type !== 'connector') {
          loops = withoutConnectorReferences(loops, nodeId)
        }
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches, loops, extraEdges: state.extraEdges },
        )

        commit(nextDocument, { branches, loops })
        scheduleLayout()
      },

      duplicateStep: (nodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const index = ordered.findIndex((node) => node.id === nodeId)
        if (index === -1) {
          return null
        }

        const source = ordered[index]
        const id = nextNodeId(ordered)
        const copy = fitNodeToLabel({
          ...source,
          id,
          label: source.label.length > 0 ? `${source.label} (copia)` : 'Copia',
          style: source.style ? { ...source.style } : source.style,
        })
        const nodes = withNormalizedOrders([
          ...ordered.slice(0, index + 1),
          copy,
          ...ordered.slice(index + 1),
        ])

        // La copia de una decisión hereda sus destinos explícitos de rama.
        const sourceBranches = state.branches[nodeId]
        const branches =
          source.type === 'decision' && sourceBranches
            ? { ...state.branches, [id]: { ...sourceBranches } }
            : state.branches
        // La copia de un ciclo conserva su conector asociado si existía.
        const sourceLoop = state.loops[nodeId]
        const loops =
          isLoopControlType(source.type) && sourceLoop
            ? { ...state.loops, [id]: { ...sourceLoop } }
            : state.loops

        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches, loops, extraEdges: state.extraEdges },
        )

        commit(nextDocument, { branches, loops, selectedNodeId: id })
        scheduleLayout()
        return id
      },

      deleteStep: (nodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        if (!ordered.some((node) => node.id === nodeId)) {
          return
        }

        const remaining = withNormalizedOrders(
          ordered.filter((node) => node.id !== nodeId),
        )
        const nextBranches: Record<string, DecisionBranches> = {}
        for (const [sourceId, entry] of Object.entries(state.branches)) {
          if (sourceId === nodeId) {
            continue
          }
          const yes = entry.yes === nodeId ? undefined : entry.yes
          const no = entry.no === nodeId ? undefined : entry.no
          if (yes !== undefined || no !== undefined) {
            nextBranches[sourceId] = {
              ...(yes !== undefined ? { yes } : {}),
              ...(no !== undefined ? { no } : {}),
            }
          }
        }

        const nextLoops = withoutLoopNode(state.loops, nodeId)
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes: remaining },
          { branches: nextBranches, loops: nextLoops, extraEdges: state.extraEdges },
        )

        commit(nextDocument, {
          branches: nextBranches,
          loops: nextLoops,
          selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
        })
        scheduleLayout()
      },

      reorderSteps: (orderedIds) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        if (orderedIds.length !== ordered.length) {
          return false
        }
        const byId = new Map(ordered.map((node) => [node.id, node]))
        if (new Set(orderedIds).size !== orderedIds.length) {
          return false
        }
        if (orderedIds.some((id) => !byId.has(id))) {
          return false
        }
        if (orderedIds.every((id, index) => ordered[index].id === id)) {
          return true
        }

        const nodes = orderedIds.map((id, index) => ({
          ...byId.get(id)!,
          order: index,
        }))
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches: state.branches, loops: state.loops, extraEdges: state.extraEdges },
        )

        commit(nextDocument)
        scheduleLayout()
        return true
      },

      setDecisionBranch: (nodeId, branchLabel, targetNodeId) => {
        if (branchLabel !== 'Sí' && branchLabel !== 'No') {
          return false
        }
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const nodeIndex = ordered.findIndex((node) => node.id === nodeId)
        const node = ordered[nodeIndex]
        if (!node || node.type !== 'decision') {
          return false
        }
        if (targetNodeId !== null) {
          if (targetNodeId === nodeId) {
            return false
          }
          if (!ordered.some((candidate) => candidate.id === targetNodeId)) {
            return false
          }
        }

        const nextNodeId = ordered[nodeIndex + 1]?.id
        const currentEntry = state.branches[nodeId] ?? {}
        const currentTarget =
          branchLabel === 'Sí'
            ? (currentEntry.yes ?? nextNodeId ?? null)
            : (currentEntry.no ?? null)
        if (currentTarget === targetNodeId) {
          return true
        }

        const nextEntry: { yes?: string; no?: string } = { ...currentEntry }
        if (branchLabel === 'Sí') {
          if (targetNodeId === null || targetNodeId === nextNodeId) {
            delete nextEntry.yes
          } else {
            nextEntry.yes = targetNodeId
          }
        } else if (targetNodeId === null) {
          delete nextEntry.no
        } else {
          nextEntry.no = targetNodeId
        }

        const nextBranches: Record<string, DecisionBranches> = { ...state.branches }
        if (nextEntry.yes === undefined && nextEntry.no === undefined) {
          delete nextBranches[nodeId]
        } else {
          nextBranches[nodeId] = nextEntry
        }

        const nextDocument = rebuildDocumentEdges(state.document, {
          branches: nextBranches,
          loops: state.loops,
          extraEdges: state.extraEdges,
        })

        commit(nextDocument, { branches: nextBranches })
        scheduleLayout()
        return true
      },

      setLoopConnector: (nodeId, connectorNodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || !isLoopControlType(node.type)) {
          return false
        }
        if (connectorNodeId !== null) {
          if (connectorNodeId === nodeId) {
            return false
          }
          const connector = ordered.find((candidate) => candidate.id === connectorNodeId)
          if (!connector || connector.type !== 'connector') {
            return false
          }
        }

        const currentConnector = state.loops[nodeId]?.connector ?? null
        if (currentConnector === connectorNodeId) {
          return true
        }

        const nextLoops: Record<string, LoopConnection> = { ...state.loops }
        if (connectorNodeId === null) {
          delete nextLoops[nodeId]
        } else {
          nextLoops[nodeId] = { connector: connectorNodeId }
        }

        const nextDocument = rebuildDocumentEdges(state.document, {
          branches: state.branches,
          loops: nextLoops,
          extraEdges: state.extraEdges,
        })

        commit(nextDocument, { loops: nextLoops })
        scheduleLayout()
        return true
      },

      setDirection: (direction) => {
        const state = get()
        if (direction !== 'TB' && direction !== 'LR') {
          return
        }
        if (state.document.meta.direction === direction) {
          return
        }
        const nextDocument = rebuildDocumentEdges(
          state.document,
          {
            branches: state.branches,
            loops: state.loops,
            extraEdges: state.extraEdges,
          },
          direction,
        )
        commit(nextDocument)
        scheduleLayout()
      },

      setTheme: (themeId) => {
        const resolvedThemeId = resolveThemeId(themeId)
        if (!resolvedThemeId) {
          return false
        }
        const state = get()
        if (state.document.meta.theme === resolvedThemeId) {
          return true
        }
        const nodes = state.document.nodes.map((node) => ({
          ...node,
          style: getNodeStyle(resolvedThemeId, node.type),
        }))
        commit({
          ...state.document,
          meta: { ...state.document.meta, theme: resolvedThemeId },
          nodes,
        })
        return true
      },

      setTitle: (title) => {
        const state = get()
        if (state.document.meta.title === title) {
          return
        }
        commit({
          ...state.document,
          meta: { ...state.document.meta, title },
        })
      },

      loadTemplate: () => {
        const document = fitDocumentNodesToLabels(createDemoTemplate())
        const structure = extractFlowStructure(document)
        commit(document, {
          branches: structure.branches,
          loops: structure.loops ?? {},
          extraEdges: structure.extraEdges,
          selectedNodeId: null,
        })
        scheduleLayout()
      },

      importJson: (rawJson) => {
        let parsed: unknown
        try {
          parsed = JSON.parse(rawJson)
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error)
          return { ok: false, errors: [`JSON inválido: ${detail}`] }
        }

        const validation = safeValidateDiagramDocument(parsed)
        if (!validation.success) {
          return { ok: false, errors: formatValidationIssues(validation.error) }
        }

        const imported = fitDocumentNodesToLabels(normalizeDocumentOrders(validation.data))
        const structure = extractFlowStructure(imported)
        commit(imported, {
          branches: structure.branches,
          loops: structure.loops ?? {},
          extraEdges: structure.extraEdges,
          selectedNodeId: null,
        })
        scheduleLayout()
        return { ok: true, errors: [] }
      },

      exportJson: (pretty = true) =>
        JSON.stringify(get().document, null, pretty ? 2 : 0),

      undo: () => {
        const state = get()
        const previous = state.past[state.past.length - 1]
        if (!previous) {
          return
        }
        const structure = extractFlowStructure(previous)
        const selectedNodeId =
          state.selectedNodeId &&
          previous.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null
        set({
          document: previous,
          branches: structure.branches,
          loops: structure.loops ?? {},
          extraEdges: structure.extraEdges,
          past: state.past.slice(0, -1),
          future: [state.document, ...state.future].slice(0, HISTORY_LIMIT),
          selectedNodeId,
        })
        scheduleLayout()
      },

      redo: () => {
        const state = get()
        const next = state.future[0]
        if (!next) {
          return
        }
        const structure = extractFlowStructure(next)
        const selectedNodeId =
          state.selectedNodeId && next.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null
        set({
          document: next,
          branches: structure.branches,
          loops: structure.loops ?? {},
          extraEdges: structure.extraEdges,
          past: [...state.past, state.document].slice(-HISTORY_LIMIT),
          future: state.future.slice(1),
          selectedNodeId,
        })
        scheduleLayout()
      },

      selectNode: (nodeId) => {
        const state = get()
        if (nodeId === null) {
          if (state.selectedNodeId !== null) {
            set({ selectedNodeId: null })
          }
          return
        }
        if (!state.document.nodes.some((node) => node.id === nodeId)) {
          return
        }
        if (state.selectedNodeId !== nodeId) {
          set({ selectedNodeId: nodeId })
        }
      },

      recalculateLayout: async () => {
        const requestId = ++layoutRequestId
        const document = get().document
        set({ layoutStatus: 'layouting', layoutError: null })

        try {
          const result = await engine.layout(document)
          if (requestId !== layoutRequestId) {
            return null
          }

          const positionsById = new Map(
            result.nodes.map((node) => [node.id, node]),
          )
          const currentDocument = get().document
          let positionsChanged = false
          const nodes = currentDocument.nodes.map((node) => {
            const positioned = positionsById.get(node.id)
            if (
              !positioned ||
              (node.x === positioned.x && node.y === positioned.y)
            ) {
              return node
            }
            positionsChanged = true
            return { ...node, x: positioned.x, y: positioned.y }
          })

          set({
            layout: result,
            layoutStatus: 'ready',
            layoutError: null,
            ...(positionsChanged
              ? { document: { ...currentDocument, nodes } }
              : {}),
          })
          return result
        } catch (error) {
          if (requestId !== layoutRequestId) {
            return null
          }
          set({
            layoutStatus: 'error',
            layoutError: error instanceof Error ? error.message : String(error),
          })
          return null
        }
      },
    }
  })

  if (storage) {
    store.subscribe((state, previous) => {
      if (state.document === previous.document) {
        return
      }
      try {
        storage.setItem(storageKey, JSON.stringify(state.document))
      } catch {
        // Cuota agotada o almacenamiento deshabilitado: se mantiene el estado en memoria.
      }
    })
  }

  if (autoLayout && initialDocument.nodes.length > 0) {
    void store.getState().recalculateLayout()
  }

  return store
}

/** Instancia global usada por la interfaz. */
export const useDiagramStore = createDiagramStore()

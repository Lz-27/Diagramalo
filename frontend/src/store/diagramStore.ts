import { create } from 'zustand'
import type { StoreApi, UseBoundStore } from 'zustand'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import {
  defaultSwitchOptions,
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
  type SwitchConnection,
  type SwitchConnectionMap,
  type SwitchOption,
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
import { SWITCH_DEFAULT_OPTION_COUNT } from '../domain/switchGeometry.ts'
import {
  DEFAULT_THEME_ID,
  THEME_IDS,
  getNodeStyle,
  type ThemeId,
} from '../domain/themes.ts'
import { elkLayoutEngine } from '../layout/elkLayout.ts'
import type { LayoutEngine, LayoutResult } from '../layout/layoutEngine.ts'
import {
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_NAME,
  SUBPROCESS_SHAPE_TYPE,
  createBlankDiagramDocument,
  createProjectsSnapshot,
  createWorkspaceProject,
  createWorkspaceSnapshot,
  isProjectsSnapshotPayload,
  isWorkspaceSnapshotPayload,
  replaceProjectContent,
  safeValidateProjectsSnapshot,
  safeValidateWorkspaceSnapshot,
  sanitizeSubprocessLinks,
  type ProjectsSnapshot,
  type WorkspaceDiagramEntry,
  type WorkspaceProject,
} from '../domain/workspace.ts'

/** Clave canónica del espacio con todos los proyectos. */
export const PROJECTS_STORAGE_KEY = 'diagramalo.projects.v1'
/**
 * Clave histórica del espacio de un solo proyecto. Se conserva como respaldo
 * del proyecto activo y se lee para migrar datos existentes.
 */
export const STORAGE_KEY = 'diagramalo.workspace.v1'
/** Clave histórica del formato de un solo diagrama; se lee para migrar. */
export const LEGACY_STORAGE_KEY = 'diagramalo.diagram.v1'
export const DEFAULT_WORKSPACE_DIAGRAM_ID = 'diagram_1'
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

export interface SwitchOptionPatch {
  readonly label?: string
  readonly target?: string | null
}

export interface CreateDiagramInput {
  readonly title?: string
  /** Por defecto el nuevo diagrama pasa a ser el activo. */
  readonly activate?: boolean
}

export interface DuplicateDiagramInput {
  readonly diagramId?: string
  readonly activate?: boolean
}

export interface CreateProjectInput {
  readonly name?: string
  readonly diagramTitle?: string
  /** Por defecto el proyecto nuevo pasa a ser el activo. */
  readonly activate?: boolean
}

export interface DiagramStoreState {
  document: DiagramDocument
  /** Todos los proyectos independientes con su espacio de trabajo. */
  projects: readonly WorkspaceProject[]
  activeProjectId: string
  /** Todos los diagramas del proyecto activo, incluido el activo. */
  diagrams: readonly WorkspaceDiagramEntry[]
  activeDiagramId: string
  branches: DecisionBranchMap
  loops: LoopConnectionMap
  switches: SwitchConnectionMap
  extraEdges: readonly DiagramEdge[]
  layout: LayoutResult | null
  layoutStatus: LayoutStatus
  layoutError: string | null
  selectedNodeId: string | null
  past: readonly DiagramDocument[]
  future: readonly DiagramDocument[]

  createProject(input?: CreateProjectInput): string
  selectProject(projectId: string): boolean
  renameProject(projectId: string, name: string): boolean
  deleteProject(projectId: string): boolean
  exportProjectsJson(pretty?: boolean): string

  createDiagram(input?: CreateDiagramInput): string
  selectDiagram(diagramId: string): boolean
  duplicateDiagram(input?: DuplicateDiagramInput): string | null
  deleteDiagram(diagramId: string): boolean
  linkSubprocess(nodeId: string, diagramId: string | null): boolean
  createSubprocessDiagram(nodeId: string): string | null
  openSubprocess(nodeId: string): boolean
  exportWorkspaceJson(pretty?: boolean): string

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
  setDecisionConnector(nodeId: string, connectorNodeId: string | null): boolean
  setLoopConnector(nodeId: string, connectorNodeId: string | null): boolean
  setSwitchConnector(nodeId: string, connectorNodeId: string | null): boolean
  setSwitchOption(nodeId: string, optionIndex: number, patch: SwitchOptionPatch): boolean
  addSwitchOption(nodeId: string): boolean
  removeSwitchOption(nodeId: string, optionIndex: number): boolean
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
  Pick<
    DiagramStoreState,
    'branches' | 'loops' | 'switches' | 'extraEdges' | 'selectedNodeId'
  >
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

function withoutBranchKey(
  branches: DecisionBranchMap,
  nodeId: string,
): DecisionBranchMap {
  return branches[nodeId] ? withoutKey(branches, nodeId) : branches
}

/** Elimina las referencias a un nodo en ramas, destinos y conectores de decisión. */
function withoutBranchNode(
  branches: DecisionBranchMap,
  nodeId: string,
): DecisionBranchMap {
  let changed = false
  const next: Record<string, DecisionBranches> = {}
  for (const [sourceId, entry] of Object.entries(branches)) {
    if (sourceId === nodeId) {
      changed = true
      continue
    }
    const yes = entry.yes === nodeId ? undefined : entry.yes
    const no = entry.no === nodeId ? undefined : entry.no
    const connector = entry.connector === nodeId ? undefined : entry.connector
    if (yes !== entry.yes || no !== entry.no || connector !== entry.connector) {
      changed = true
    }
    if (yes === undefined && no === undefined && connector === undefined) {
      if (entry.yes !== undefined || entry.no !== undefined || entry.connector !== undefined) {
        changed = true
      }
      continue
    }
    if (yes === entry.yes && no === entry.no && connector === entry.connector) {
      next[sourceId] = entry
    } else {
      next[sourceId] = {
        ...(yes !== undefined ? { yes } : {}),
        ...(no !== undefined ? { no } : {}),
        ...(connector !== undefined ? { connector } : {}),
      }
    }
  }
  return changed ? next : branches
}

function withoutBranchConnectorReferences(
  branches: DecisionBranchMap,
  nodeId: string,
): DecisionBranchMap {
  let changed = false
  const next: Record<string, DecisionBranches> = {}
  for (const [sourceId, entry] of Object.entries(branches)) {
    if (entry.connector !== nodeId) {
      next[sourceId] = entry
      continue
    }
    changed = true
    if (entry.yes !== undefined || entry.no !== undefined) {
      next[sourceId] = {
        ...(entry.yes !== undefined ? { yes: entry.yes } : {}),
        ...(entry.no !== undefined ? { no: entry.no } : {}),
      }
    }
  }
  return changed ? next : branches
}

function withoutSwitchKey(
  switches: SwitchConnectionMap,
  nodeId: string,
): SwitchConnectionMap {
  return switches[nodeId] ? withoutKey(switches, nodeId) : switches
}

/** Elimina un nodo de las opciones y conectores de cada estructura SEGÚN. */
function withoutSwitchNode(
  switches: SwitchConnectionMap,
  nodeId: string,
): SwitchConnectionMap {
  let changed = false
  const next: Record<string, SwitchConnection> = {}
  for (const [sourceId, entry] of Object.entries(switches)) {
    if (sourceId === nodeId) {
      changed = true
      continue
    }
    const options = entry.options.map((option) =>
      option.target === nodeId ? { label: option.label } : option,
    )
    const optionsChanged = options.some((option, index) => option !== entry.options[index])
    const connector = entry.connector === nodeId ? undefined : entry.connector
    if (optionsChanged || connector !== entry.connector) {
      changed = true
    }
    if (optionsChanged || connector !== entry.connector) {
      next[sourceId] = {
        options,
        ...(connector !== undefined ? { connector } : {}),
      }
    } else {
      next[sourceId] = entry
    }
  }
  return changed ? next : switches
}

function withoutSwitchConnectorReferences(
  switches: SwitchConnectionMap,
  nodeId: string,
): SwitchConnectionMap {
  let changed = false
  const next: Record<string, SwitchConnection> = {}
  for (const [sourceId, entry] of Object.entries(switches)) {
    if (entry.connector !== nodeId) {
      next[sourceId] = entry
      continue
    }
    changed = true
    next[sourceId] = { options: entry.options }
  }
  return changed ? next : switches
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

function switchOptionCounts(switches: SwitchConnectionMap): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const [nodeId, connection] of Object.entries(switches)) {
    counts[nodeId] = connection.options.length
  }
  return counts
}

function switchOptionCountFor(switches: SwitchConnectionMap, nodeId: string): number {
  return switches[nodeId]?.options.length ?? SWITCH_DEFAULT_OPTION_COUNT
}

function resizeSwitchNode(
  nodes: readonly DiagramNode[],
  nodeId: string,
  optionCount: number,
): DiagramNode[] {
  return nodes.map((node) =>
    node.id === nodeId && node.type === 'switch'
      ? fitNodeToLabel(node, optionCount)
      : node,
  )
}

function createConnectorNode(id: string, themeId: ThemeId): DiagramNode {
  const shape = getShapeDefinition('connector')
  return fitNodeToLabel({
    id,
    order: 0,
    type: 'connector',
    label: '',
    x: 0,
    y: 0,
    width: shape.defaultWidth,
    height: shape.defaultHeight,
    style: getNodeStyle(themeId, 'connector'),
  })
}

/**
 * Mantiene el conector del SEGÚN al cierre de sus ramas. Si un destino
 * explícito queda por debajo del conector, lo reubica justo después del último
 * destino para que el bloque converja; con `fallbackAfterSwitch`, cuando no
 * quedan destinos explícitos lo devuelve justo debajo del SEGÚN.
 */
function placeSwitchConnector(
  nodes: readonly DiagramNode[],
  switchId: string,
  entry: SwitchConnection,
  fallbackAfterSwitch: boolean,
): DiagramNode[] {
  const connectorId = entry.connector
  if (!connectorId) {
    return [...nodes]
  }
  const ordered = sortNodesByOrder(nodes)
  const switchIndex = ordered.findIndex((node) => node.id === switchId)
  const connectorIndex = ordered.findIndex((node) => node.id === connectorId)
  if (switchIndex === -1 || connectorIndex === -1) {
    return [...nodes]
  }

  const targetIndices = entry.options
    .map((option) =>
      option.target ? ordered.findIndex((node) => node.id === option.target) : -1,
    )
    .filter((index) => index > switchIndex && index !== connectorIndex)

  let insertAfterId: string
  if (targetIndices.length === 0) {
    if (!fallbackAfterSwitch || connectorIndex === switchIndex + 1) {
      return [...nodes]
    }
    insertAfterId = switchId
  } else {
    const maxTargetIndex = Math.max(...targetIndices)
    if (connectorIndex > maxTargetIndex) {
      return [...nodes]
    }
    insertAfterId = ordered[maxTargetIndex].id
  }

  const connectorNode = ordered[connectorIndex]
  const withoutConnector = ordered.filter((node) => node.id !== connectorId)
  const insertAt = withoutConnector.findIndex((node) => node.id === insertAfterId) + 1
  return withNormalizedOrders([
    ...withoutConnector.slice(0, insertAt),
    connectorNode,
    ...withoutConnector.slice(insertAt),
  ])
}

/**
 * Repara documentos antiguos con SEGÚN cuyas opciones ya tienen destinos pero
 * aún no cuentan con conector de convergencia: inserta un conector al cierre de
 * las ramas y reconstruye las aristas para que todas converjan en él.
 */
function repairSwitchConvergence(document: DiagramDocument): {
  document: DiagramDocument
  structure: ReturnType<typeof extractFlowStructure>
} {
  const structure = extractFlowStructure(document)
  const switches = structure.switches ?? {}
  const entries = Object.entries(switches)
  if (entries.length === 0) {
    return { document, structure }
  }

  const themeId = resolveThemeId(document.meta.theme) ?? DEFAULT_THEME_ID
  let nodes = document.nodes
  const nextSwitches: Record<string, SwitchConnection> = { ...switches }
  let changed = false

  for (const [switchId, entry] of entries) {
    if (entry.options.length === 0) {
      continue
    }
    const ordered = sortNodesByOrder(nodes)
    const switchNode = ordered.find((node) => node.id === switchId && node.type === 'switch')
    if (!switchNode) {
      continue
    }
    const existingConnector = entry.connector
      ? ordered.find((node) => node.id === entry.connector)
      : undefined
    if (
      existingConnector &&
      existingConnector.type === 'connector' &&
      existingConnector.order > switchNode.order
    ) {
      continue
    }

    const orderedWithConnector = sortNodesByOrder(nodes)
    const switchIndex = orderedWithConnector.findIndex((node) => node.id === switchId)
    const connectorId = nextNodeId(orderedWithConnector)
    const connectorNode = createConnectorNode(connectorId, themeId)
    const inserted = withNormalizedOrders([
      ...orderedWithConnector.slice(0, switchIndex + 1),
      connectorNode,
      ...orderedWithConnector.slice(switchIndex + 1),
    ])
    const nextEntry: SwitchConnection = {
      options: entry.options,
      connector: connectorId,
    }
    nodes = placeSwitchConnector(inserted, switchId, nextEntry, true)
    nextSwitches[switchId] = nextEntry
    changed = true
  }

  if (!changed) {
    return { document, structure }
  }

  const rebuilt = rebuildDocumentEdges(
    { ...document, nodes },
    {
      branches: structure.branches,
      loops: structure.loops ?? {},
      switches: nextSwitches,
      extraEdges: structure.extraEdges,
    },
  )
  return { document: rebuilt, structure: extractFlowStructure(rebuilt) }
}

function nextStepLabel(nodes: readonly DiagramNode[]): string {
  const stepNumbers = nodes
    .map((node) => /^Paso (\d+)$/.exec(node.label))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]))
  const nextNumber = stepNumbers.length > 0 ? Math.max(...stepNumbers) + 1 : nodes.length + 1
  return `Paso ${nextNumber}`
}

function withoutSubprocessId(node: DiagramNode): DiagramNode {
  if (node.subprocessId === undefined) {
    return node
  }
  const { subprocessId: _removed, ...rest } = node
  void _removed
  return rest
}

function cloneDocument(document: DiagramDocument): DiagramDocument {
  return JSON.parse(JSON.stringify(document)) as DiagramDocument
}

interface PreparedDocument {
  readonly document: DiagramDocument
  readonly structure: ReturnType<typeof extractFlowStructure>
}

function prepareLoadedDocument(document: DiagramDocument): PreparedDocument {
  const repaired = repairSwitchConvergence(normalizeDocumentOrders(document))
  const fitted = fitDocumentNodesToLabels(
    repaired.document,
    switchOptionCounts(repaired.structure.switches ?? {}),
  )
  return { document: fitted, structure: repaired.structure }
}

interface PreparedWorkspaceProject {
  readonly project: WorkspaceProject
  readonly activeEntry: WorkspaceDiagramEntry
  readonly structure: ReturnType<typeof extractFlowStructure>
}

/** Prepara y sanea todos los diagramas de un proyecto sin cruzar enlaces entre proyectos. */
function prepareWorkspaceProject(project: WorkspaceProject): PreparedWorkspaceProject {
  const validIds = new Set(project.diagrams.map((entry) => entry.id))
  const preparedEntries = project.diagrams.map((entry) => {
    const prepared = prepareLoadedDocument(entry.document)
    const sanitized = sanitizeSubprocessLinks(prepared.document, validIds, entry.id)
    return {
      entry: { id: entry.id, document: sanitized },
      structure: prepared.structure,
    }
  })
  const active =
    preparedEntries.find(({ entry }) => entry.id === project.activeDiagramId) ??
    preparedEntries[0]
  return {
    project: {
      ...project,
      activeDiagramId: active.entry.id,
      diagrams: preparedEntries.map(({ entry }) => entry),
    },
    activeEntry: active.entry,
    structure: active.structure,
  }
}

interface LoadedProjects {
  readonly projects: WorkspaceProject[]
  readonly activeProjectId: string
  readonly activeProject: PreparedWorkspaceProject
  readonly migratedFromLegacy: boolean
}

function prepareProjectsSnapshot(snapshot: ProjectsSnapshot): LoadedProjects {
  const prepared = snapshot.projects.map(prepareWorkspaceProject)
  const active =
    prepared.find(({ project }) => project.id === snapshot.activeProjectId) ??
    prepared[0]
  return {
    projects: prepared.map(({ project }) => project),
    activeProjectId: active.project.id,
    activeProject: active,
    migratedFromLegacy: false,
  }
}

function defaultProjectForDocument(document: DiagramDocument): WorkspaceProject {
  return createWorkspaceProject(
    DEFAULT_PROJECT_ID,
    DEFAULT_PROJECT_NAME,
    [{ id: DEFAULT_WORKSPACE_DIAGRAM_ID, document }],
    DEFAULT_WORKSPACE_DIAGRAM_ID,
  )
}

function createFallbackProjects(): LoadedProjects {
  return prepareProjectsSnapshot(
    createProjectsSnapshot(
      [defaultProjectForDocument(createDemoTemplate())],
      DEFAULT_PROJECT_ID,
    ),
  )
}

function parseStoredProjects(raw: string): ProjectsSnapshot | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isProjectsSnapshotPayload(parsed)) {
    return null
  }
  const validation = safeValidateProjectsSnapshot(parsed)
  return validation.success ? validation.data : null
}

/** Lee un espacio de un solo proyecto o un documento único y lo envuelve como proyecto inicial. */
function parseLegacyWorkspaceProject(raw: string): ProjectsSnapshot | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (isWorkspaceSnapshotPayload(parsed)) {
    const validation = safeValidateWorkspaceSnapshot(parsed)
    if (!validation.success) {
      return null
    }
    const project = createWorkspaceProject(
      DEFAULT_PROJECT_ID,
      DEFAULT_PROJECT_NAME,
      validation.data.diagrams,
      validation.data.activeDiagramId,
    )
    return createProjectsSnapshot([project], DEFAULT_PROJECT_ID)
  }
  const validation = safeValidateDiagramDocument(parsed)
  if (!validation.success) {
    return null
  }
  return createProjectsSnapshot(
    [defaultProjectForDocument(validation.data)],
    DEFAULT_PROJECT_ID,
  )
}

function loadInitialProjects(
  options: DiagramStoreOptions,
  storage: StorageLike | null,
  storageKey: string,
  legacyKeysEnabled: boolean,
): LoadedProjects {
  if (options.initialDocument) {
    return prepareProjectsSnapshot(
      createProjectsSnapshot(
        [defaultProjectForDocument(options.initialDocument)],
        DEFAULT_PROJECT_ID,
      ),
    )
  }

  if (storage) {
    try {
      const raw = storage.getItem(storageKey)
      if (raw) {
        const projects = parseStoredProjects(raw)
        if (projects) {
          return prepareProjectsSnapshot(projects)
        }
        // Claves personalizadas de versiones previas podrían guardar un espacio único.
        const legacy = parseLegacyWorkspaceProject(raw)
        if (legacy) {
          return { ...prepareProjectsSnapshot(legacy), migratedFromLegacy: true }
        }
      }
    } catch {
      // Almacenamiento inaccesible: se intenta la migración o la plantilla demo.
    }

    if (legacyKeysEnabled) {
      for (const legacyKey of [STORAGE_KEY, LEGACY_STORAGE_KEY]) {
        try {
          const legacyRaw = storage.getItem(legacyKey)
          if (!legacyRaw) {
            continue
          }
          const legacy = parseLegacyWorkspaceProject(legacyRaw)
          if (legacy) {
            return { ...prepareProjectsSnapshot(legacy), migratedFromLegacy: true }
          }
        } catch {
          // Documento histórico corrupto: se ignora y se cae a la plantilla demo.
        }
      }
    }
  }

  return createFallbackProjects()
}

function nextDiagramId(diagrams: readonly WorkspaceDiagramEntry[]): string {
  const usedIds = new Set(diagrams.map((entry) => entry.id))
  let candidate = diagrams.length + 1
  while (usedIds.has(`diagram_${candidate}`)) {
    candidate += 1
  }
  return `diagram_${candidate}`
}

function nextProjectId(projects: readonly WorkspaceProject[]): string {
  const usedIds = new Set(projects.map((project) => project.id))
  let candidate = projects.length + 1
  while (usedIds.has(`project_${candidate}`)) {
    candidate += 1
  }
  return `project_${candidate}`
}

function nextProjectName(projects: readonly WorkspaceProject[]): string {
  const usedNames = new Set(
    projects.map((project) => project.name.trim().toLowerCase()),
  )
  let candidate = projects.length + 1
  while (usedNames.has(`proyecto ${candidate}`)) {
    candidate += 1
  }
  return `Proyecto ${candidate}`
}

function uniqueProjectName(
  projects: readonly WorkspaceProject[],
  baseName: string,
): string {
  const normalizedBase = baseName.trim() || DEFAULT_PROJECT_NAME
  const usedNames = new Set(
    projects.map((project) => project.name.trim().toLowerCase()),
  )
  if (!usedNames.has(normalizedBase.toLowerCase())) {
    return normalizedBase
  }
  let suffix = 2
  while (usedNames.has(`${normalizedBase} (${suffix})`.toLowerCase())) {
    suffix += 1
  }
  return `${normalizedBase} (${suffix})`
}

function uniqueDiagramTitle(
  diagrams: readonly WorkspaceDiagramEntry[],
  baseTitle: string,
): string {
  const normalizedBase = baseTitle.trim() || 'Sin título'
  const usedTitles = new Set(
    diagrams.map((entry) => entry.document.meta.title.trim().toLowerCase()),
  )
  if (!usedTitles.has(normalizedBase.toLowerCase())) {
    return normalizedBase
  }
  let suffix = 2
  while (usedTitles.has(`${normalizedBase} (${suffix})`.toLowerCase())) {
    suffix += 1
  }
  return `${normalizedBase} (${suffix})`
}

function nextDiagramTitle(diagrams: readonly WorkspaceDiagramEntry[]): string {
  let candidate = diagrams.length + 1
  let title = `Diagrama ${candidate}`
  const usedTitles = new Set(
    diagrams.map((entry) => entry.document.meta.title.trim().toLowerCase()),
  )
  while (usedTitles.has(title.toLowerCase())) {
    candidate += 1
    title = `Diagrama ${candidate}`
  }
  return title
}

function nextCopyTitle(
  diagrams: readonly WorkspaceDiagramEntry[],
  sourceTitle: string,
): string {
  const base = sourceTitle.trim() || 'Diagrama'
  return uniqueDiagramTitle(diagrams, `${base} (copia)`)
}

function replaceDiagramDocument(
  diagrams: readonly WorkspaceDiagramEntry[],
  diagramId: string,
  document: DiagramDocument,
): WorkspaceDiagramEntry[] {
  let changed = false
  const next = diagrams.map((entry) => {
    if (entry.id !== diagramId || entry.document === document) {
      return entry
    }
    changed = true
    return { ...entry, document }
  })
  return changed ? next : [...diagrams]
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
  const storageKey = options.storageKey ?? PROJECTS_STORAGE_KEY
  const legacyKeysEnabled = options.storageKey === undefined
  let layoutRequestId = 0

  const loaded = loadInitialProjects(
    options,
    storage,
    storageKey,
    legacyKeysEnabled,
  )
  const initialProjects = loaded.projects
  const initialActiveProjectId = loaded.activeProjectId
  const initialActiveProject = loaded.activeProject
  const initialStructure = initialActiveProject.structure
  const initialDocument = initialActiveProject.activeEntry.document
  const initialDiagrams = initialActiveProject.project.diagrams
  const initialActiveDiagramId = initialActiveProject.activeEntry.id

  const store = create<DiagramStoreState>((set, get) => {
    const histories = new Map<
      string,
      Map<string, { past: DiagramDocument[]; future: DiagramDocument[] }>
    >()

    const saveHistory = (
      projectId: string,
      diagramId: string,
      past: readonly DiagramDocument[],
      future: readonly DiagramDocument[],
    ): void => {
      let projectHistories = histories.get(projectId)
      if (!projectHistories) {
        projectHistories = new Map()
        histories.set(projectId, projectHistories)
      }
      projectHistories.set(diagramId, {
        past: [...past],
        future: [...future],
      })
    }

    const readHistory = (
      projectId: string,
      diagramId: string,
    ): { past: DiagramDocument[]; future: DiagramDocument[] } =>
      histories.get(projectId)?.get(diagramId) ?? { past: [], future: [] }

    const commit = (nextDocument: DiagramDocument, overrides: CommitOverrides = {}): void => {
      const previous = get()
      const diagrams = replaceDiagramDocument(
        previous.diagrams,
        previous.activeDiagramId,
        nextDocument,
      )
      set({
        document: nextDocument,
        diagrams,
        projects: replaceProjectContent(
          previous.projects,
          previous.activeProjectId,
          diagrams,
          previous.activeDiagramId,
        ),
        branches: overrides.branches ?? previous.branches,
        loops: overrides.loops ?? previous.loops,
        switches: overrides.switches ?? previous.switches,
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

    const applyActiveDiagram = (
      entry: WorkspaceDiagramEntry,
      allDiagrams: readonly WorkspaceDiagramEntry[],
      options: { saveCurrent?: boolean } = {},
    ): void => {
      const state = get()
      if (options.saveCurrent !== false) {
        saveHistory(
          state.activeProjectId,
          state.activeDiagramId,
          state.past,
          state.future,
        )
      }
      const prepared = prepareLoadedDocument(entry.document)
      const diagrams = replaceDiagramDocument(
        allDiagrams,
        entry.id,
        prepared.document,
      )
      const history = readHistory(state.activeProjectId, entry.id)
      const structure = prepared.structure
      layoutRequestId += 1
      set({
        projects: replaceProjectContent(
          state.projects,
          state.activeProjectId,
          diagrams,
          entry.id,
        ),
        diagrams,
        activeDiagramId: entry.id,
        document: prepared.document,
        branches: structure.branches,
        loops: structure.loops ?? {},
        switches: structure.switches ?? {},
        extraEdges: structure.extraEdges,
        layout: null,
        layoutStatus: 'idle',
        layoutError: null,
        selectedNodeId: null,
        past: history.past,
        future: history.future,
      })
      if (autoLayout && prepared.document.nodes.length > 0) {
        void get().recalculateLayout()
      }
    }

    const switchToProject = (
      project: WorkspaceProject,
      options: {
        saveCurrent?: boolean
        projects?: readonly WorkspaceProject[]
      } = {},
    ): void => {
      const state = get()
      if (options.saveCurrent !== false) {
        saveHistory(
          state.activeProjectId,
          state.activeDiagramId,
          state.past,
          state.future,
        )
      }
      const prepared = prepareWorkspaceProject(project)
      const baseProjects = options.projects ?? state.projects
      const projects = baseProjects.map((candidate) =>
        candidate.id === prepared.project.id ? prepared.project : candidate,
      )
      const activeEntry = prepared.activeEntry
      const history = readHistory(prepared.project.id, activeEntry.id)
      layoutRequestId += 1
      set({
        projects,
        activeProjectId: prepared.project.id,
        diagrams: prepared.project.diagrams,
        activeDiagramId: activeEntry.id,
        document: activeEntry.document,
        branches: prepared.structure.branches,
        loops: prepared.structure.loops ?? {},
        switches: prepared.structure.switches ?? {},
        extraEdges: prepared.structure.extraEdges,
        layout: null,
        layoutStatus: 'idle',
        layoutError: null,
        selectedNodeId: null,
        past: history.past,
        future: history.future,
      })
      if (autoLayout && activeEntry.document.nodes.length > 0) {
        void get().recalculateLayout()
      }
    }

    return {
      document: initialDocument,
      projects: initialProjects,
      activeProjectId: initialActiveProjectId,
      diagrams: initialDiagrams,
      activeDiagramId: initialActiveDiagramId,
      branches: initialStructure.branches,
      loops: initialStructure.loops ?? {},
      switches: initialStructure.switches ?? {},
      extraEdges: initialStructure.extraEdges,
      layout: null,
      layoutStatus: 'idle',
      layoutError: null,
      selectedNodeId: null,
      past: [],
      future: [],

      createProject: (input = {}) => {
        const state = get()
        const id = nextProjectId(state.projects)
        const requestedName = input.name?.trim()
        const name = requestedName
          ? uniqueProjectName(state.projects, requestedName)
          : nextProjectName(state.projects)
        const diagramId = nextDiagramId([])
        const requestedDiagramTitle = input.diagramTitle?.trim()
        const diagramTitle = requestedDiagramTitle || nextDiagramTitle([])
        const project: WorkspaceProject = {
          id,
          name,
          activeDiagramId: diagramId,
          diagrams: [
            {
              id: diagramId,
              document: createBlankDiagramDocument(diagramTitle),
            },
          ],
        }
        if (input.activate === false) {
          set({ projects: [...state.projects, project] })
        } else {
          switchToProject(project, {
            projects: [...state.projects, project],
          })
        }
        return id
      },

      selectProject: (projectId) => {
        const state = get()
        if (projectId === state.activeProjectId) {
          return state.projects.some((project) => project.id === projectId)
        }
        const project = state.projects.find(
          (candidate) => candidate.id === projectId,
        )
        if (!project) {
          return false
        }
        switchToProject(project)
        return true
      },

      renameProject: (projectId, name) => {
        const state = get()
        const nextName = name.trim()
        if (nextName.length === 0) {
          return false
        }
        const project = state.projects.find(
          (candidate) => candidate.id === projectId,
        )
        if (!project) {
          return false
        }
        if (project.name === nextName) {
          return true
        }
        set({
          projects: state.projects.map((candidate) =>
            candidate.id === projectId
              ? { ...candidate, name: nextName }
              : candidate,
          ),
        })
        return true
      },

      deleteProject: (projectId) => {
        const state = get()
        if (state.projects.length <= 1) {
          return false
        }
        const index = state.projects.findIndex(
          (project) => project.id === projectId,
        )
        if (index === -1) {
          return false
        }
        const remaining = state.projects.filter(
          (project) => project.id !== projectId,
        )
        histories.delete(projectId)
        if (projectId === state.activeProjectId) {
          const nextProject = remaining[Math.min(index, remaining.length - 1)]
          switchToProject(nextProject, {
            saveCurrent: false,
            projects: remaining,
          })
          return true
        }
        set({ projects: remaining })
        return true
      },

      exportProjectsJson: (pretty = true) => {
        const state = get()
        const diagrams = replaceDiagramDocument(
          state.diagrams,
          state.activeDiagramId,
          state.document,
        )
        const projects = replaceProjectContent(
          state.projects,
          state.activeProjectId,
          diagrams,
          state.activeDiagramId,
        )
        const snapshot = createProjectsSnapshot(projects, state.activeProjectId)
        return JSON.stringify(snapshot, null, pretty ? 2 : 0)
      },

      createDiagram: (input = {}) => {
        const state = get()
        const id = nextDiagramId(state.diagrams)
        const requestedTitle = input.title?.trim()
        const title = requestedTitle
          ? uniqueDiagramTitle(state.diagrams, requestedTitle)
          : nextDiagramTitle(state.diagrams)
        const direction = state.document.meta.direction
        const theme = resolveThemeId(state.document.meta.theme) ?? DEFAULT_THEME_ID
        const entry: WorkspaceDiagramEntry = {
          id,
          document: createBlankDiagramDocument(title, direction, theme),
        }
        const diagrams = [...state.diagrams, entry]
        if (input.activate === false) {
          set({
            diagrams,
            projects: replaceProjectContent(
              state.projects,
              state.activeProjectId,
              diagrams,
              state.activeDiagramId,
            ),
          })
        } else {
          applyActiveDiagram(entry, diagrams)
        }
        return id
      },

      selectDiagram: (diagramId) => {
        const state = get()
        if (diagramId === state.activeDiagramId) {
          return state.diagrams.some((entry) => entry.id === diagramId)
        }
        const entry = state.diagrams.find((candidate) => candidate.id === diagramId)
        if (!entry) {
          return false
        }
        applyActiveDiagram(entry, state.diagrams)
        return true
      },

      duplicateDiagram: (input = {}) => {
        const state = get()
        const sourceId = input.diagramId ?? state.activeDiagramId
        const source = state.diagrams.find((entry) => entry.id === sourceId)
        if (!source) {
          return null
        }
        const sourceDocument =
          sourceId === state.activeDiagramId ? state.document : source.document
        const id = nextDiagramId(state.diagrams)
        const title = nextCopyTitle(state.diagrams, sourceDocument.meta.title)
        const entry: WorkspaceDiagramEntry = {
          id,
          document: cloneDocument({
            ...sourceDocument,
            meta: { ...sourceDocument.meta, title },
          }),
        }
        const diagrams = [...state.diagrams, entry]
        if (input.activate === false) {
          set({
            diagrams,
            projects: replaceProjectContent(
              state.projects,
              state.activeProjectId,
              diagrams,
              state.activeDiagramId,
            ),
          })
        } else {
          applyActiveDiagram(entry, diagrams)
        }
        return id
      },

      deleteDiagram: (diagramId) => {
        const state = get()
        if (state.diagrams.length <= 1) {
          return false
        }
        const index = state.diagrams.findIndex((entry) => entry.id === diagramId)
        if (index === -1) {
          return false
        }
        const projectId = state.activeProjectId
        const remainingRaw = state.diagrams.filter((entry) => entry.id !== diagramId)
        const validIds = new Set(remainingRaw.map((entry) => entry.id))
        const remaining = remainingRaw.map((entry) => {
          const sanitized = sanitizeSubprocessLinks(entry.document, validIds, entry.id)
          return sanitized === entry.document ? entry : { ...entry, document: sanitized }
        })
        const sanitizeHistory = (
          documents: readonly DiagramDocument[],
          selfId: string,
        ): DiagramDocument[] =>
          documents.map((document) => sanitizeSubprocessLinks(document, validIds, selfId))
        const projectHistories = histories.get(projectId) ?? new Map<
          string,
          { past: DiagramDocument[]; future: DiagramDocument[] }
        >()
        for (const [entryId, history] of projectHistories) {
          if (entryId === diagramId) {
            continue
          }
          projectHistories.set(entryId, {
            past: sanitizeHistory(history.past, entryId),
            future: sanitizeHistory(history.future, entryId),
          })
        }
        projectHistories.delete(diagramId)
        if (projectHistories.size > 0) {
          histories.set(projectId, projectHistories)
        }

        if (diagramId === state.activeDiagramId) {
          const nextEntry = remaining[Math.min(index, remaining.length - 1)]
          applyActiveDiagram(nextEntry, remaining, { saveCurrent: false })
          return true
        }

        const activeEntry = remaining.find(
          (entry) => entry.id === state.activeDiagramId,
        )!
        const sanitizedPast = sanitizeHistory(state.past, state.activeDiagramId)
        const sanitizedFuture = sanitizeHistory(state.future, state.activeDiagramId)
        saveHistory(
          projectId,
          state.activeDiagramId,
          sanitizedPast,
          sanitizedFuture,
        )
        const projects = replaceProjectContent(
          state.projects,
          projectId,
          remaining,
          state.activeDiagramId,
        )
        if (activeEntry.document !== state.document) {
          const structure = extractFlowStructure(activeEntry.document)
          set({
            diagrams: remaining,
            projects,
            document: activeEntry.document,
            branches: structure.branches,
            loops: structure.loops ?? {},
            switches: structure.switches ?? {},
            extraEdges: structure.extraEdges,
            past: sanitizedPast,
            future: sanitizedFuture,
          })
        } else {
          set({
            diagrams: remaining,
            projects,
            past: sanitizedPast,
            future: sanitizedFuture,
          })
        }
        return true
      },

      linkSubprocess: (nodeId, diagramId) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== SUBPROCESS_SHAPE_TYPE) {
          return false
        }
        if (diagramId === null) {
          if (node.subprocessId === undefined) {
            return true
          }
          commit({
            ...state.document,
            nodes: state.document.nodes.map((candidate) =>
              candidate.id === nodeId ? withoutSubprocessId(candidate) : candidate,
            ),
          })
          return true
        }
        if (
          diagramId === state.activeDiagramId ||
          !state.diagrams.some((entry) => entry.id === diagramId)
        ) {
          return false
        }
        if (node.subprocessId === diagramId) {
          return true
        }
        commit({
          ...state.document,
          nodes: state.document.nodes.map((candidate) =>
            candidate.id === nodeId
              ? { ...candidate, subprocessId: diagramId }
              : candidate,
          ),
        })
        return true
      },

      createSubprocessDiagram: (nodeId) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== SUBPROCESS_SHAPE_TYPE) {
          return null
        }
        if (
          node.subprocessId &&
          node.subprocessId !== state.activeDiagramId &&
          state.diagrams.some((entry) => entry.id === node.subprocessId)
        ) {
          return node.subprocessId
        }
        const requestedTitle = node.label.replace(/\s+/g, ' ').trim() || 'Subproceso'
        const title = uniqueDiagramTitle(state.diagrams, requestedTitle)
        const direction = state.document.meta.direction
        const theme = resolveThemeId(state.document.meta.theme) ?? DEFAULT_THEME_ID
        const id = nextDiagramId(state.diagrams)
        const entry: WorkspaceDiagramEntry = {
          id,
          document: createBlankDiagramDocument(title, direction, theme),
        }
        const nextDocument: DiagramDocument = {
          ...state.document,
          nodes: state.document.nodes.map((candidate) =>
            candidate.id === nodeId
              ? { ...candidate, subprocessId: id }
              : candidate,
          ),
        }
        const diagrams = replaceDiagramDocument(
          [...state.diagrams, entry],
          state.activeDiagramId,
          nextDocument,
        )
        set({
          diagrams,
          projects: replaceProjectContent(
            state.projects,
            state.activeProjectId,
            diagrams,
            state.activeDiagramId,
          ),
          document: nextDocument,
          past: [...state.past, state.document].slice(-HISTORY_LIMIT),
          future: [],
        })
        return id
      },

      openSubprocess: (nodeId) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (
          !node ||
          node.type !== SUBPROCESS_SHAPE_TYPE ||
          !node.subprocessId ||
          node.subprocessId === state.activeDiagramId
        ) {
          return false
        }
        return get().selectDiagram(node.subprocessId)
      },

      exportWorkspaceJson: (pretty = true) => {
        const state = get()
        const diagrams = replaceDiagramDocument(
          state.diagrams,
          state.activeDiagramId,
          state.document,
        )
        const snapshot = createWorkspaceSnapshot(diagrams, state.activeDiagramId)
        return JSON.stringify(snapshot, null, pretty ? 2 : 0)
      },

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
            : type === 'switch'
              ? 'Opción =='
              : type === 'for_loop'
                ? 'Item = Valor_Inicial, Valor_Final, ++'
                : type === 'while_loop' || type === 'do_while_loop'
                  ? 'Condición'
                  : nextStepLabel(state.document.nodes))
        const node = fitNodeToLabel(
          {
            id,
            order: insertAt,
            type,
            label,
            x: 0,
            y: 0,
            width: shape.defaultWidth,
            height: shape.defaultHeight,
            style: getNodeStyle(themeId, type),
          },
          type === 'switch' ? SWITCH_DEFAULT_OPTION_COUNT : undefined,
        )
        let nodes: DiagramNode[]
        let switches: SwitchConnectionMap = state.switches
        if (type === 'switch') {
          // Un SEGÚN nace con su conector de convergencia justo debajo para que
          // todas las opciones tengan un destino obligatorio desde el inicio.
          const connectorId = nextNodeId([...ordered, node])
          const connectorNode = createConnectorNode(connectorId, themeId)
          nodes = withNormalizedOrders([
            ...ordered.slice(0, insertAt),
            node,
            connectorNode,
            ...ordered.slice(insertAt),
          ])
          const previousEntry = state.switches[id]
          switches = {
            ...state.switches,
            [id]: {
              options: previousEntry?.options ?? defaultSwitchOptions(),
              connector: connectorId,
            },
          }
        } else {
          nodes = withNormalizedOrders([
            ...ordered.slice(0, insertAt),
            node,
            ...ordered.slice(insertAt),
          ])
        }
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          {
            branches: state.branches,
            loops: state.loops,
            switches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, { switches, selectedNodeId: id })
        scheduleLayout()
        return id
      },

      updateStepLabel: (nodeId, label) => {
        const state = get()
        const node = state.document.nodes.find((candidate) => candidate.id === nodeId)
        if (!node || node.label === label) {
          return
        }
        const resized = fitNodeToLabel(
          { ...node, label },
          node.type === 'switch'
            ? switchOptionCountFor(state.switches, nodeId)
            : undefined,
        )
        const nextDocument: DiagramDocument = {
          ...state.document,
          nodes: state.document.nodes.map((candidate) =>
            candidate.id === nodeId ? resized : candidate,
          ),
        }
        commit(nextDocument)
        if (resized.height !== node.height || resized.width !== node.width) {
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
        let nodes = state.document.nodes.map((candidate) =>
          candidate.id === nodeId
            ? fitNodeToLabel(
                {
                  ...(type === SUBPROCESS_SHAPE_TYPE
                    ? candidate
                    : withoutSubprocessId(candidate)),
                  type,
                  width: shape.defaultWidth,
                  height: shape.defaultHeight,
                  style: getNodeStyle(themeId, type),
                },
                type === 'switch' ? SWITCH_DEFAULT_OPTION_COUNT : undefined,
              )
            : candidate,
        )

        // Al convertir un paso en SEGÚN se garantiza su conector de convergencia
        // inmediatamente debajo, igual que al crearlo desde el compositor.
        let preparedSwitches = state.switches
        if (type === 'switch') {
          const currentEntry = state.switches[nodeId]
          const hasConnector =
            currentEntry?.connector !== undefined &&
            state.document.nodes.some(
              (candidate) =>
                candidate.id === currentEntry.connector &&
                candidate.id !== nodeId &&
                candidate.type === 'connector',
            )
          if (!hasConnector) {
            const orderedNodes = sortNodesByOrder(nodes)
            const anchorIndex = orderedNodes.findIndex((candidate) => candidate.id === nodeId)
            const connectorId = nextNodeId(orderedNodes)
            const connectorNode = createConnectorNode(connectorId, themeId)
            nodes = withNormalizedOrders([
              ...orderedNodes.slice(0, anchorIndex + 1),
              connectorNode,
              ...orderedNodes.slice(anchorIndex + 1),
            ])
            preparedSwitches = {
              ...state.switches,
              [nodeId]: {
                options: currentEntry?.options ?? defaultSwitchOptions(),
                connector: connectorId,
              },
            }
          }
        }

        // Si el nodo deja de ser una decisión o un SEGÚN, su configuración deja
        // de aplicar; si pasa a serlo, hereda la estructura por defecto.
        let branches =
          type === 'decision'
            ? state.branches
            : withoutBranchKey(state.branches, nodeId)
        let switches =
          type === 'switch'
            ? {
                ...preparedSwitches,
                [nodeId]: preparedSwitches[nodeId] ?? { options: defaultSwitchOptions() },
              }
            : withoutSwitchKey(state.switches, nodeId)
        // Los controles repetitivos solo conservan su conector si siguen siendo
        // un ciclo; un conector convertido en otra figura libera sus ciclos.
        let loops = isLoopControlType(type)
          ? state.loops
          : withoutLoopKey(state.loops, nodeId)
        if (type !== 'connector') {
          loops = withoutConnectorReferences(loops, nodeId)
          branches = withoutBranchConnectorReferences(branches, nodeId)
          switches = withoutSwitchConnectorReferences(switches, nodeId)
        }
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches, loops, switches, extraEdges: state.extraEdges },
        )

        commit(nextDocument, { branches, loops, switches })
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
        const sourceOptionCount =
          source.type === 'switch'
            ? switchOptionCountFor(state.switches, nodeId)
            : undefined
        const copy = fitNodeToLabel(
          {
            ...source,
            id,
            label: source.label.length > 0 ? `${source.label} (copia)` : 'Copia',
            style: source.style ? { ...source.style } : source.style,
          },
          sourceOptionCount,
        )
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

        // La copia de un SEGÚN conserva sus opciones y conector asociado.
        const sourceSwitch = state.switches[nodeId]
        const switches =
          source.type === 'switch'
            ? {
                ...state.switches,
                [id]: sourceSwitch
                  ? {
                      ...sourceSwitch,
                      options: sourceSwitch.options.map((option) => ({ ...option })),
                    }
                  : { options: defaultSwitchOptions() },
              }
            : state.switches

        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          { branches, loops, switches, extraEdges: state.extraEdges },
        )

        commit(nextDocument, { branches, loops, switches, selectedNodeId: id })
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
        const nextBranches = withoutBranchNode(state.branches, nodeId)
        const nextLoops = withoutLoopNode(state.loops, nodeId)
        const nextSwitches = withoutSwitchNode(state.switches, nodeId)
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes: remaining },
          {
            branches: nextBranches,
            loops: nextLoops,
            switches: nextSwitches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, {
          branches: nextBranches,
          loops: nextLoops,
          switches: nextSwitches,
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
          {
            branches: state.branches,
            loops: state.loops,
            switches: state.switches,
            extraEdges: state.extraEdges,
          },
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

        const nextEntry: { yes?: string; no?: string; connector?: string } = {
          ...currentEntry,
        }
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
        if (
          nextEntry.yes === undefined &&
          nextEntry.no === undefined &&
          nextEntry.connector === undefined
        ) {
          delete nextBranches[nodeId]
        } else {
          nextBranches[nodeId] = nextEntry
        }

        const nextDocument = rebuildDocumentEdges(state.document, {
          branches: nextBranches,
          loops: state.loops,
          switches: state.switches,
          extraEdges: state.extraEdges,
        })

        commit(nextDocument, { branches: nextBranches })
        scheduleLayout()
        return true
      },

      setDecisionConnector: (nodeId, connectorNodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== 'decision') {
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

        const currentEntry = state.branches[nodeId] ?? {}
        const currentConnector = currentEntry.connector ?? null
        if (currentConnector === connectorNodeId) {
          return true
        }

        const nextEntry: { yes?: string; no?: string; connector?: string } = {
          ...currentEntry,
        }
        if (connectorNodeId === null) {
          delete nextEntry.connector
        } else {
          nextEntry.connector = connectorNodeId
        }

        const nextBranches: Record<string, DecisionBranches> = { ...state.branches }
        if (
          nextEntry.yes === undefined &&
          nextEntry.no === undefined &&
          nextEntry.connector === undefined
        ) {
          delete nextBranches[nodeId]
        } else {
          nextBranches[nodeId] = nextEntry
        }

        const nextDocument = rebuildDocumentEdges(state.document, {
          branches: nextBranches,
          loops: state.loops,
          switches: state.switches,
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
          switches: state.switches,
          extraEdges: state.extraEdges,
        })

        commit(nextDocument, { loops: nextLoops })
        scheduleLayout()
        return true
      },

      setSwitchConnector: (nodeId, connectorNodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== 'switch') {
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

        const currentEntry: SwitchConnection = state.switches[nodeId] ?? {
          options: defaultSwitchOptions(),
        }
        const currentConnector = currentEntry.connector ?? null
        if (currentConnector === connectorNodeId) {
          return true
        }

        const nextSwitches: Record<string, SwitchConnection> = { ...state.switches }
        if (connectorNodeId === null && currentEntry.options.length === 0) {
          delete nextSwitches[nodeId]
        } else if (connectorNodeId === null) {
          nextSwitches[nodeId] = { options: currentEntry.options }
        } else {
          nextSwitches[nodeId] = {
            options: currentEntry.options,
            connector: connectorNodeId,
          }
        }

        const nodes = resizeSwitchNode(
          state.document.nodes,
          nodeId,
          switchOptionCountFor(nextSwitches, nodeId),
        )
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          {
            branches: state.branches,
            loops: state.loops,
            switches: nextSwitches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, { switches: nextSwitches })
        scheduleLayout()
        return true
      },

      setSwitchOption: (nodeId, optionIndex, patch) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== 'switch') {
          return false
        }
        const currentEntry: SwitchConnection = state.switches[nodeId] ?? {
          options: defaultSwitchOptions(),
        }
        const currentOption = currentEntry.options[optionIndex]
        if (!Number.isInteger(optionIndex) || !currentOption) {
          return false
        }

        let nextTarget = currentOption.target
        if ('target' in patch) {
          const target = patch.target
          if (target === null || target === undefined || target === '') {
            nextTarget = undefined
          } else {
            if (target === nodeId) {
              return false
            }
            if (!ordered.some((candidate) => candidate.id === target)) {
              return false
            }
            nextTarget = target
          }
        }
        // Conserva el texto tal cual se escribe para permitir espacios al editar;
        // las aristas y la vista normalizan vacíos y extremos al dibujar.
        const nextLabel =
          patch.label !== undefined ? patch.label : currentOption.label
        if (
          nextTarget === currentOption.target &&
          nextLabel === currentOption.label
        ) {
          return true
        }

        const nextOption: SwitchOption = {
          label: nextLabel,
          ...(nextTarget !== undefined ? { target: nextTarget } : {}),
        }
        const options = currentEntry.options.map((option, index) =>
          index === optionIndex ? nextOption : option,
        )
        const themeId = resolveThemeId(state.document.meta.theme) ?? DEFAULT_THEME_ID
        let nodes = resizeSwitchNode(
          state.document.nodes,
          nodeId,
          options.length,
        )
        let nextEntry: SwitchConnection = {
          ...(currentEntry.connector !== undefined
            ? { connector: currentEntry.connector }
            : {}),
          options,
        }
        const targetChanged = nextTarget !== currentOption.target
        if (targetChanged) {
          const hasValidConnector =
            nextEntry.connector !== undefined &&
            nodes.some(
              (candidate) =>
                candidate.id === nextEntry.connector &&
                candidate.type === 'connector' &&
                candidate.id !== nodeId,
            )
          if (nextTarget !== undefined && !hasValidConnector) {
            const ordered = sortNodesByOrder(nodes)
            const connectorId = nextNodeId(ordered)
            const connectorNode = createConnectorNode(connectorId, themeId)
            const switchIndex = ordered.findIndex((candidate) => candidate.id === nodeId)
            nodes = withNormalizedOrders([
              ...ordered.slice(0, switchIndex + 1),
              connectorNode,
              ...ordered.slice(switchIndex + 1),
            ])
            nextEntry = { options, connector: connectorId }
          }
          nodes = placeSwitchConnector(
            nodes,
            nodeId,
            nextEntry,
            nextTarget === undefined,
          )
        }
        const nextSwitches: Record<string, SwitchConnection> = {
          ...state.switches,
          [nodeId]: nextEntry,
        }
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          {
            branches: state.branches,
            loops: state.loops,
            switches: nextSwitches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, { switches: nextSwitches })
        scheduleLayout()
        return true
      },

      addSwitchOption: (nodeId) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== 'switch') {
          return false
        }
        const currentEntry: SwitchConnection = state.switches[nodeId] ?? {
          options: defaultSwitchOptions(),
        }
        const options: SwitchOption[] = [
          ...currentEntry.options,
          { label: `Opción ${currentEntry.options.length + 1}` },
        ]
        const nextSwitches: Record<string, SwitchConnection> = {
          ...state.switches,
          [nodeId]: {
            ...(currentEntry.connector !== undefined
              ? { connector: currentEntry.connector }
              : {}),
            options,
          },
        }
        const nodes = resizeSwitchNode(state.document.nodes, nodeId, options.length)
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          {
            branches: state.branches,
            loops: state.loops,
            switches: nextSwitches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, { switches: nextSwitches })
        scheduleLayout()
        return true
      },

      removeSwitchOption: (nodeId, optionIndex) => {
        const state = get()
        const ordered = sortNodesByOrder(state.document.nodes)
        const node = ordered.find((candidate) => candidate.id === nodeId)
        if (!node || node.type !== 'switch') {
          return false
        }
        const currentEntry: SwitchConnection = state.switches[nodeId] ?? {
          options: defaultSwitchOptions(),
        }
        if (
          !Number.isInteger(optionIndex) ||
          optionIndex < 0 ||
          optionIndex >= currentEntry.options.length ||
          currentEntry.options.length <= 1
        ) {
          return false
        }
        const options = currentEntry.options.filter((_, index) => index !== optionIndex)
        const nextSwitches: Record<string, SwitchConnection> = {
          ...state.switches,
          [nodeId]: {
            ...(currentEntry.connector !== undefined
              ? { connector: currentEntry.connector }
              : {}),
            options,
          },
        }
        const nodes = resizeSwitchNode(state.document.nodes, nodeId, options.length)
        const nextDocument = rebuildDocumentEdges(
          { ...state.document, nodes },
          {
            branches: state.branches,
            loops: state.loops,
            switches: nextSwitches,
            extraEdges: state.extraEdges,
          },
        )

        commit(nextDocument, { switches: nextSwitches })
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
            switches: state.switches,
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
        const baseDocument = fitDocumentNodesToLabels(createDemoTemplate())
        const structure = extractFlowStructure(baseDocument)
        const document = fitDocumentNodesToLabels(
          baseDocument,
          switchOptionCounts(structure.switches ?? {}),
        )
        commit(document, {
          branches: structure.branches,
          loops: structure.loops ?? {},
          switches: structure.switches ?? {},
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

        if (isProjectsSnapshotPayload(parsed)) {
          const projectsValidation = safeValidateProjectsSnapshot(parsed)
          if (!projectsValidation.success) {
            return {
              ok: false,
              errors: formatValidationIssues(projectsValidation.error),
            }
          }
          const importedProjects = prepareProjectsSnapshot(projectsValidation.data)
          histories.clear()
          layoutRequestId += 1
          set({
            projects: importedProjects.projects,
            activeProjectId: importedProjects.activeProjectId,
            diagrams: importedProjects.activeProject.project.diagrams,
            activeDiagramId: importedProjects.activeProject.activeEntry.id,
            document: importedProjects.activeProject.activeEntry.document,
            branches: importedProjects.activeProject.structure.branches,
            loops: importedProjects.activeProject.structure.loops ?? {},
            switches: importedProjects.activeProject.structure.switches ?? {},
            extraEdges: importedProjects.activeProject.structure.extraEdges,
            selectedNodeId: null,
            layout: null,
            layoutStatus: 'idle',
            layoutError: null,
            past: [],
            future: [],
          })
          if (
            autoLayout &&
            importedProjects.activeProject.activeEntry.document.nodes.length > 0
          ) {
            void get().recalculateLayout()
          }
          return { ok: true, errors: [] }
        }

        if (isWorkspaceSnapshotPayload(parsed)) {
          const workspaceValidation = safeValidateWorkspaceSnapshot(parsed)
          if (!workspaceValidation.success) {
            return {
              ok: false,
              errors: formatValidationIssues(workspaceValidation.error),
            }
          }
          const state = get()
          const activeProject = state.projects.find(
            (project) => project.id === state.activeProjectId,
          )
          const prepared = prepareWorkspaceProject(
            createWorkspaceProject(
              state.activeProjectId,
              activeProject?.name ?? DEFAULT_PROJECT_NAME,
              workspaceValidation.data.diagrams,
              workspaceValidation.data.activeDiagramId,
            ),
          )
          histories.delete(state.activeProjectId)
          layoutRequestId += 1
          set({
            projects: state.projects.map((project) =>
              project.id === state.activeProjectId
                ? prepared.project
                : project,
            ),
            diagrams: prepared.project.diagrams,
            activeDiagramId: prepared.activeEntry.id,
            document: prepared.activeEntry.document,
            branches: prepared.structure.branches,
            loops: prepared.structure.loops ?? {},
            switches: prepared.structure.switches ?? {},
            extraEdges: prepared.structure.extraEdges,
            selectedNodeId: null,
            layout: null,
            layoutStatus: 'idle',
            layoutError: null,
            past: [],
            future: [],
          })
          if (autoLayout && prepared.activeEntry.document.nodes.length > 0) {
            void get().recalculateLayout()
          }
          return { ok: true, errors: [] }
        }

        const validation = safeValidateDiagramDocument(parsed)
        if (!validation.success) {
          return { ok: false, errors: formatValidationIssues(validation.error) }
        }

        const baseDocument = fitDocumentNodesToLabels(normalizeDocumentOrders(validation.data))
        const repaired = repairSwitchConvergence(baseDocument)
        const state = get()
        const validIds = new Set(state.diagrams.map((entry) => entry.id))
        const sanitized = sanitizeSubprocessLinks(
          repaired.document,
          validIds,
          state.activeDiagramId,
        )
        const structure =
          sanitized === repaired.document
            ? repaired.structure
            : extractFlowStructure(sanitized)
        const imported = fitDocumentNodesToLabels(
          sanitized,
          switchOptionCounts(structure.switches ?? {}),
        )
        commit(imported, {
          branches: structure.branches,
          loops: structure.loops ?? {},
          switches: structure.switches ?? {},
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
        const candidate = state.past[state.past.length - 1]
        if (!candidate) {
          return
        }
        const validIds = new Set(state.diagrams.map((entry) => entry.id))
        const previous = sanitizeSubprocessLinks(
          candidate,
          validIds,
          state.activeDiagramId,
        )
        const structure = extractFlowStructure(previous)
        const selectedNodeId =
          state.selectedNodeId &&
          previous.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null
        const diagrams = replaceDiagramDocument(
          state.diagrams,
          state.activeDiagramId,
          previous,
        )
        set({
          document: previous,
          diagrams,
          projects: replaceProjectContent(
            state.projects,
            state.activeProjectId,
            diagrams,
            state.activeDiagramId,
          ),
          branches: structure.branches,
          loops: structure.loops ?? {},
          switches: structure.switches ?? {},
          extraEdges: structure.extraEdges,
          past: state.past.slice(0, -1),
          future: [state.document, ...state.future].slice(0, HISTORY_LIMIT),
          selectedNodeId,
        })
        scheduleLayout()
      },

      redo: () => {
        const state = get()
        const candidate = state.future[0]
        if (!candidate) {
          return
        }
        const validIds = new Set(state.diagrams.map((entry) => entry.id))
        const next = sanitizeSubprocessLinks(
          candidate,
          validIds,
          state.activeDiagramId,
        )
        const structure = extractFlowStructure(next)
        const selectedNodeId =
          state.selectedNodeId && next.nodes.some((node) => node.id === state.selectedNodeId)
            ? state.selectedNodeId
            : null
        const diagrams = replaceDiagramDocument(
          state.diagrams,
          state.activeDiagramId,
          next,
        )
        set({
          document: next,
          diagrams,
          projects: replaceProjectContent(
            state.projects,
            state.activeProjectId,
            diagrams,
            state.activeDiagramId,
          ),
          branches: structure.branches,
          loops: structure.loops ?? {},
          switches: structure.switches ?? {},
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
        const activeDiagramId = get().activeDiagramId
        const document = get().document
        set({ layoutStatus: 'layouting', layoutError: null })

        try {
          const result = await engine.layout(document)
          if (
            requestId !== layoutRequestId ||
            get().activeDiagramId !== activeDiagramId
          ) {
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
              (node.x === positioned.x &&
                node.y === positioned.y &&
                node.width === positioned.width &&
                node.height === positioned.height)
            ) {
              return node
            }
            positionsChanged = true
            return {
              ...node,
              x: positioned.x,
              y: positioned.y,
              width: positioned.width,
              height: positioned.height,
            }
          })

          const nextDocument = positionsChanged
            ? { ...currentDocument, nodes }
            : currentDocument
          const currentState = get()
          const diagrams = positionsChanged
            ? replaceDiagramDocument(
                currentState.diagrams,
                activeDiagramId,
                nextDocument,
              )
            : currentState.diagrams
          set({
            layout: result,
            layoutStatus: 'ready',
            layoutError: null,
            ...(positionsChanged
              ? {
                  document: nextDocument,
                  diagrams,
                  projects: replaceProjectContent(
                    currentState.projects,
                    currentState.activeProjectId,
                    diagrams,
                    activeDiagramId,
                  ),
                }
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
    const persistState = (state: DiagramStoreState): void => {
      const diagrams = replaceDiagramDocument(
        state.diagrams,
        state.activeDiagramId,
        state.document,
      )
      const projects = replaceProjectContent(
        state.projects,
        state.activeProjectId,
        diagrams,
        state.activeDiagramId,
      )
      const projectsSnapshot = createProjectsSnapshot(
        projects,
        state.activeProjectId,
      )
      storage.setItem(storageKey, JSON.stringify(projectsSnapshot))
      if (legacyKeysEnabled) {
        // Respaldo legible por versiones anteriores con el proyecto activo.
        const workspaceSnapshot = createWorkspaceSnapshot(
          diagrams,
          state.activeDiagramId,
        )
        storage.setItem(STORAGE_KEY, JSON.stringify(workspaceSnapshot))
      }
    }

    store.subscribe((state, previous) => {
      if (
        state.document === previous.document &&
        state.diagrams === previous.diagrams &&
        state.activeDiagramId === previous.activeDiagramId &&
        state.projects === previous.projects &&
        state.activeProjectId === previous.activeProjectId
      ) {
        return
      }
      try {
        persistState(state)
      } catch {
        // Cuota agotada o almacenamiento deshabilitado: se mantiene el estado en memoria.
      }
    })

    if (loaded.migratedFromLegacy) {
      try {
        persistState(store.getState())
      } catch {
        // Sin cuota para migrar: el estado migrado sigue disponible en memoria.
      }
    }
  }

  if (autoLayout && initialDocument.nodes.length > 0) {
    void store.getState().recalculateLayout()
  }

  return store
}

/** Instancia global usada por la interfaz. */
export const useDiagramStore = createDiagramStore()

import { z } from 'zod'
import {
  DEFAULT_DIAGRAM_KIND,
  diagramDocumentSchema,
  type DiagramDocument,
  type DiagramNode,
  type Direction,
} from './ir.ts'

/**
 * Modelo del espacio de trabajo: un proyecto contiene uno o varios diagramas y
 * los pasos `predefined_process` pueden enlazar a otro diagrama como
 * subproceso (subalgoritmo). El snapshot es también el formato persistido y el
 * del archivo de proyecto exportado.
 */

export const WORKSPACE_VERSION = 1 as const
export const PROJECTS_VERSION = 1 as const
export const DEFAULT_PROJECT_ID = 'project_1'
export const DEFAULT_PROJECT_NAME = 'Proyecto 1'
export const SUBPROCESS_SHAPE_TYPE = 'predefined_process' as const

export const workspaceDiagramSchema = z.object({
  id: z.string().min(1),
  document: diagramDocumentSchema,
})

const projectContentShape = {
  activeDiagramId: z.string().min(1),
  diagrams: z.array(workspaceDiagramSchema).min(1),
}

interface ProjectContentLike {
  readonly activeDiagramId: string
  readonly diagrams: ReadonlyArray<{ readonly id: string }>
}

function collectProjectContentIssues(snapshot: ProjectContentLike) {
  const issues: Array<{ path: Array<string | number>; message: string }> = []
  const ids = new Set<string>()
  snapshot.diagrams.forEach((entry, index) => {
    if (ids.has(entry.id)) {
      issues.push({
        path: ['diagrams', index, 'id'],
        message: `ID de diagrama duplicado: '${entry.id}'`,
      })
    }
    ids.add(entry.id)
  })
  if (!ids.has(snapshot.activeDiagramId)) {
    issues.push({
      path: ['activeDiagramId'],
      message: `El diagrama activo '${snapshot.activeDiagramId}' no existe en el proyecto`,
    })
  }
  return issues
}

export const workspaceSnapshotSchema = z
  .object({
    version: z.literal(WORKSPACE_VERSION).default(WORKSPACE_VERSION),
    ...projectContentShape,
  })
  .superRefine((snapshot, context) => {
    for (const issue of collectProjectContentIssues(snapshot)) {
      context.addIssue({ code: 'custom', ...issue })
    }
  })

export const workspaceProjectSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    ...projectContentShape,
  })
  .superRefine((project, context) => {
    for (const issue of collectProjectContentIssues(project)) {
      context.addIssue({ code: 'custom', ...issue })
    }
  })

export const projectsSnapshotSchema = z
  .object({
    version: z.literal(PROJECTS_VERSION).default(PROJECTS_VERSION),
    activeProjectId: z.string().min(1),
    projects: z.array(workspaceProjectSchema).min(1),
  })
  .superRefine((snapshot, context) => {
    const ids = new Set<string>()
    snapshot.projects.forEach((project, index) => {
      if (ids.has(project.id)) {
        context.addIssue({
          code: 'custom',
          path: ['projects', index, 'id'],
          message: `ID de proyecto duplicado: '${project.id}'`,
        })
      }
      ids.add(project.id)
    })
    if (!ids.has(snapshot.activeProjectId)) {
      context.addIssue({
        code: 'custom',
        path: ['activeProjectId'],
        message: `El proyecto activo '${snapshot.activeProjectId}' no existe`,
      })
    }
  })

export type WorkspaceDiagramEntry = z.infer<typeof workspaceDiagramSchema>
export type WorkspaceSnapshot = z.infer<typeof workspaceSnapshotSchema>
export type WorkspaceProject = z.infer<typeof workspaceProjectSchema>
export type ProjectsSnapshot = z.infer<typeof projectsSnapshotSchema>

export interface SubprocessParentReference {
  readonly parentId: string
  readonly parentTitle: string
  readonly nodeIds: readonly string[]
}

export function isWorkspaceSnapshotPayload(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { diagrams?: unknown }).diagrams)
  )
}

export function safeValidateWorkspaceSnapshot(input: unknown) {
  return workspaceSnapshotSchema.safeParse(input)
}

export function createWorkspaceSnapshot(
  diagrams: readonly WorkspaceDiagramEntry[],
  activeDiagramId: string,
): WorkspaceSnapshot {
  return { version: WORKSPACE_VERSION, activeDiagramId, diagrams: [...diagrams] }
}

export function createWorkspaceProject(
  id: string,
  name: string,
  diagrams: readonly WorkspaceDiagramEntry[],
  activeDiagramId: string,
): WorkspaceProject {
  return { id, name, activeDiagramId, diagrams: [...diagrams] }
}

export function createProjectsSnapshot(
  projects: readonly WorkspaceProject[],
  activeProjectId: string,
): ProjectsSnapshot {
  return { version: PROJECTS_VERSION, activeProjectId, projects: [...projects] }
}

export function isProjectsSnapshotPayload(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { projects?: unknown }).projects)
  )
}

export function safeValidateProjectsSnapshot(input: unknown) {
  return projectsSnapshotSchema.safeParse(input)
}

/** Actualiza el contenido del proyecto indicado sin tocar los demás proyectos. */
export function replaceProjectContent(
  projects: readonly WorkspaceProject[],
  projectId: string,
  diagrams: readonly WorkspaceDiagramEntry[],
  activeDiagramId: string,
): WorkspaceProject[] {
  let changed = false
  const next = projects.map((project) => {
    if (
      project.id !== projectId ||
      (project.diagrams === diagrams && project.activeDiagramId === activeDiagramId)
    ) {
      return project
    }
    changed = true
    return { ...project, diagrams: [...diagrams], activeDiagramId }
  })
  return changed ? next : [...projects]
}

/** Crea un documento vacío con la orientación y el tema indicados. */
export function createBlankDiagramDocument(
  title: string,
  direction: Direction = 'TB',
  theme = 'corporate-blue',
): DiagramDocument {
  return {
    meta: {
      title,
      kind: DEFAULT_DIAGRAM_KIND,
      direction,
      theme,
      version: '1.0',
    },
    nodes: [],
    edges: [],
  }
}

function withSubprocessLink(
  node: DiagramNode,
  subprocessId: string | undefined,
): DiagramNode {
  if (node.subprocessId === subprocessId) {
    return node
  }
  if (subprocessId === undefined) {
    const { subprocessId: _removed, ...rest } = node
    void _removed
    return rest
  }
  return { ...node, subprocessId }
}

/**
 * Elimina enlaces de subproceso inválidos: destinos inexistentes, referencias
 * al propio diagrama o nodos que ya no tienen la figura de proceso predefinido.
 */
export function sanitizeSubprocessLinks(
  document: DiagramDocument,
  validDiagramIds: ReadonlySet<string>,
  selfDiagramId?: string,
): DiagramDocument {
  let changed = false
  const nodes = document.nodes.map((node) => {
    if (node.subprocessId === undefined) {
      return node
    }
    const isValid =
      node.type === SUBPROCESS_SHAPE_TYPE &&
      validDiagramIds.has(node.subprocessId) &&
      node.subprocessId !== selfDiagramId
    if (isValid) {
      return node
    }
    changed = true
    return withSubprocessLink(node, undefined)
  })
  return changed ? { ...document, nodes } : document
}

/** IDs de diagramas que son invocados como subproceso por algún paso. */
export function collectSubprocessTargetIds(
  diagrams: readonly WorkspaceDiagramEntry[],
): Set<string> {
  const knownIds = new Set(diagrams.map((entry) => entry.id))
  const targets = new Set<string>()
  for (const entry of diagrams) {
    for (const node of entry.document.nodes) {
      if (
        node.type === SUBPROCESS_SHAPE_TYPE &&
        node.subprocessId &&
        node.subprocessId !== entry.id &&
        knownIds.has(node.subprocessId)
      ) {
        targets.add(node.subprocessId)
      }
    }
  }
  return targets
}

/** Diagramas que llaman al diagrama indicado mediante uno o más pasos. */
export function collectSubprocessParents(
  diagrams: readonly WorkspaceDiagramEntry[],
  diagramId: string,
): SubprocessParentReference[] {
  const parents: SubprocessParentReference[] = []
  for (const entry of diagrams) {
    if (entry.id === diagramId) {
      continue
    }
    const nodeIds = entry.document.nodes
      .filter(
        (node) =>
          node.type === SUBPROCESS_SHAPE_TYPE && node.subprocessId === diagramId,
      )
      .map((node) => node.id)
    if (nodeIds.length > 0) {
      parents.push({
        parentId: entry.id,
        parentTitle: entry.document.meta.title,
        nodeIds,
      })
    }
  }
  return parents
}

export interface WorkspaceTrailNode {
  readonly id: string
  readonly title: string
}

/**
 * Ruta de llamadas desde el diagrama raíz hasta el diagrama indicado. Si hay
 * varios padres posibles se sigue el primero; el conjunto `visited` evita
 * bucles si el proyecto contiene enlaces circulares.
 */
export function buildSubprocessTrail(
  diagrams: readonly WorkspaceDiagramEntry[],
  diagramId: string,
): WorkspaceTrailNode[] {
  const byId = new Map(diagrams.map((entry) => [entry.id, entry]))
  if (!byId.has(diagramId)) {
    return []
  }
  const trail: WorkspaceTrailNode[] = []
  const visited = new Set<string>()
  let currentId: string | undefined = diagramId
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId)
    const entry = byId.get(currentId)
    if (!entry) {
      break
    }
    trail.unshift({ id: entry.id, title: entry.document.meta.title })
    currentId = collectSubprocessParents(diagrams, currentId)[0]?.parentId
  }
  return trail
}

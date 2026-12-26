import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import type { DiagramDocument } from '../domain/ir.ts'
import {
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_NAME,
  PROJECTS_VERSION,
  WORKSPACE_VERSION,
  createBlankDiagramDocument,
  createProjectsSnapshot,
  createWorkspaceProject,
  createWorkspaceSnapshot,
  safeValidateProjectsSnapshot,
} from '../domain/workspace.ts'
import {
  DEFAULT_WORKSPACE_DIAGRAM_ID,
  LEGACY_STORAGE_KEY,
  PROJECTS_STORAGE_KEY,
  STORAGE_KEY,
  createDiagramStore,
  type DiagramStore,
  type StorageLike,
} from './diagramStore.ts'

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

function createTestStore(
  options: { storage?: StorageLike | null; storageKey?: string } = {},
): DiagramStore {
  return createDiagramStore({
    storage: options.storage === undefined ? null : options.storage,
    autoLayout: false,
    storageKey: options.storageKey,
  })
}

describe('createDiagramStore · proyectos independientes', () => {
  it('crea proyectos con su propio diagrama inicial y conserva cada espacio', () => {
    const store = createTestStore()
    expect(store.getState().projects).toMatchObject([
      {
        id: DEFAULT_PROJECT_ID,
        name: DEFAULT_PROJECT_NAME,
        activeDiagramId: DEFAULT_WORKSPACE_DIAGRAM_ID,
      },
    ])

    store.getState().setTitle('Proyecto A')
    store.getState().setDirection('LR')
    store.getState().setTheme('minimal-gray')
    const subA = store.getState().createDiagram({ title: 'Subproceso A' })
    expect(subA).toBe('diagram_2')
    store.getState().addStep({ label: 'Paso A' })

    const projectB = store.getState().createProject()
    expect(projectB).toBe('project_2')
    let state = store.getState()
    expect(state.activeProjectId).toBe(projectB)
    expect(state.projects).toHaveLength(2)
    expect(state.projects.find((project) => project.id === projectB)?.name).toBe(
      'Proyecto 2',
    )
    expect(state.projects.find((project) => project.id === DEFAULT_PROJECT_ID)?.diagrams).toHaveLength(
      2,
    )
    expect(state.diagrams).toHaveLength(1)
    expect(state.activeDiagramId).toBe('diagram_1')
    expect(state.document).toMatchObject({
      meta: {
        title: 'Diagrama 1',
        direction: 'TB',
        theme: 'corporate-blue',
      },
      nodes: [],
      edges: [],
    })
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])
    expect(state.branches).toEqual({})
    expect(state.selectedNodeId).toBeNull()

    const detailB = store.getState().createDiagram({ title: 'Detalle B' })
    expect(detailB).toBe('diagram_2')
    store.getState().addStep({ label: 'Paso B' })
    expect(store.getState().diagrams).toHaveLength(2)
    expect(store.getState().activeDiagramId).toBe(detailB)

    expect(store.getState().selectProject(DEFAULT_PROJECT_ID)).toBe(true)
    state = store.getState()
    expect(state.activeProjectId).toBe(DEFAULT_PROJECT_ID)
    expect(state.activeDiagramId).toBe(subA)
    expect(state.diagrams).toHaveLength(2)
    expect(state.document.meta.title).toBe('Subproceso A')
    expect(state.document.nodes.some((node) => node.label === 'Paso A')).toBe(true)

    expect(store.getState().selectProject(projectB)).toBe(true)
    state = store.getState()
    expect(state.activeProjectId).toBe(projectB)
    expect(state.activeDiagramId).toBe(detailB)
    expect(state.document.meta.title).toBe('Detalle B')
    expect(state.document.nodes.some((node) => node.label === 'Paso B')).toBe(true)
    expect(store.getState().selectProject('inexistente')).toBe(false)
    expect(store.getState().selectProject(projectB)).toBe(true)
  })

  it('aisla el historial de deshacer entre diagramas homónimos de proyectos distintos', () => {
    const store = createTestStore()
    const p1Sub = store.getState().createDiagram({ title: 'Sub' })
    expect(p1Sub).toBe('diagram_2')
    store.getState().addStep({ label: 'Solo P1' })
    expect(store.getState().past).toHaveLength(1)

    const p2 = store.getState().createProject()
    const p2Sub = store.getState().createDiagram({ title: 'Sub' })
    expect(p2Sub).toBe('diagram_2')
    store.getState().addStep({ label: 'Solo P2' })
    expect(store.getState().past).toHaveLength(1)

    store.getState().undo()
    expect(store.getState().document.nodes.some((node) => node.label === 'Solo P2')).toBe(
      false,
    )
    expect(store.getState().future).toHaveLength(1)

    expect(store.getState().selectProject(DEFAULT_PROJECT_ID)).toBe(true)
    expect(store.getState().activeDiagramId).toBe(p1Sub)
    expect(store.getState().document.nodes.some((node) => node.label === 'Solo P1')).toBe(
      true,
    )
    expect(store.getState().past).toHaveLength(1)

    store.getState().undo()
    expect(store.getState().document.nodes.some((node) => node.label === 'Solo P1')).toBe(
      false,
    )

    expect(store.getState().selectProject(p2)).toBe(true)
    expect(store.getState().activeDiagramId).toBe(p2Sub)
    expect(store.getState().document.nodes.some((node) => node.label === 'Solo P2')).toBe(
      false,
    )
    expect(store.getState().future).toHaveLength(1)
    store.getState().redo()
    expect(store.getState().document.nodes.some((node) => node.label === 'Solo P2')).toBe(
      true,
    )
  })

  it('enlaza y abre subprocesos solo dentro del proyecto activo', () => {
    const store = createTestStore()
    const nodeA = store.getState().addStep({
      type: 'predefined_process',
      label: 'Validar',
    })
    const subA = store.getState().createSubprocessDiagram(nodeA)
    expect(subA).toBe('diagram_2')
    expect(store.getState().activeDiagramId).toBe('diagram_1')

    const projectB = store.getState().createProject()
    const nodeB = store.getState().addStep({
      type: 'predefined_process',
      label: 'Validar B',
    })
    // `diagram_2` existe en el proyecto A, pero el proyecto B todavía no lo tiene.
    expect(store.getState().linkSubprocess(nodeB, subA!)).toBe(false)
    expect(store.getState().linkSubprocess(nodeB, 'diagram_1')).toBe(false)

    const subB = store.getState().createSubprocessDiagram(nodeB)
    expect(subB).toBe('diagram_2')
    expect(store.getState().diagrams.map((entry) => entry.id)).toEqual([
      'diagram_1',
      'diagram_2',
    ])
    expect(
      store.getState().document.nodes.find((node) => node.id === nodeB)?.subprocessId,
    ).toBe(subB)

    expect(store.getState().selectProject(DEFAULT_PROJECT_ID)).toBe(true)
    expect(
      store.getState().document.nodes.find((node) => node.id === nodeA)?.subprocessId,
    ).toBe(subA)
    expect(store.getState().diagrams).toHaveLength(2)

    expect(store.getState().selectProject(projectB)).toBe(true)
    expect(store.getState().openSubprocess(nodeB)).toBe(true)
    expect(store.getState().activeProjectId).toBe(projectB)
    expect(store.getState().activeDiagramId).toBe(subB)
    expect(store.getState().document.meta.title).toBe('Validar B')
  })

  it('persiste todos los proyectos y restaura el proyecto activo al recrear el store', () => {
    const storage = new MemoryStorage()
    const store = createTestStore({ storage })
    store.getState().setTitle('Principal P1')
    const p1Sub = store.getState().createDiagram({ title: 'Sub P1' })
    store.getState().addStep({ label: 'Paso P1' })

    const projectB = store.getState().createProject()
    store.getState().renameProject(projectB, 'Facturación')
    const p2Sub = store.getState().createDiagram({ title: 'Detalle factura' })
    store.getState().addStep({ label: 'Paso P2' })
    const projectC = store.getState().createProject({
      name: 'Soporte',
      activate: false,
    })
    expect(store.getState().activeProjectId).toBe(projectB)

    const rawProjects = JSON.parse(
      storage.getItem(PROJECTS_STORAGE_KEY)!,
    ) as {
      version: number
      activeProjectId: string
      projects: Array<{
        id: string
        name: string
        activeDiagramId: string
        diagrams: unknown[]
      }>
    }
    expect(rawProjects.version).toBe(PROJECTS_VERSION)
    expect(rawProjects.activeProjectId).toBe(projectB)
    expect(rawProjects.projects.map((project) => project.name)).toEqual([
      DEFAULT_PROJECT_NAME,
      'Facturación',
      'Soporte',
    ])
    expect(rawProjects.projects[0].diagrams).toHaveLength(2)
    expect(rawProjects.projects[1].diagrams).toHaveLength(2)
    expect(rawProjects.projects[2].diagrams).toHaveLength(1)
    expect(rawProjects.projects.find((project) => project.id === projectC)?.id).toBe(
      'project_3',
    )

    const mirror = JSON.parse(storage.getItem(STORAGE_KEY)!) as {
      version: number
      activeDiagramId: string
      diagrams: Array<{ id: string }>
    }
    expect(mirror.version).toBe(WORKSPACE_VERSION)
    expect(mirror.activeDiagramId).toBe(p2Sub)
    expect(mirror.diagrams.map((entry) => entry.id)).toEqual(['diagram_1', 'diagram_2'])

    const reloaded = createTestStore({ storage })
    let state = reloaded.getState()
    expect(state.projects).toHaveLength(3)
    expect(state.activeProjectId).toBe(projectB)
    expect(state.activeDiagramId).toBe(p2Sub)
    expect(state.document.meta.title).toBe('Detalle factura')
    expect(state.document.nodes.map((node) => node.label)).toContain('Paso P2')
    expect(
      state.projects.find((project) => project.id === DEFAULT_PROJECT_ID)?.diagrams,
    ).toHaveLength(2)

    expect(reloaded.getState().selectProject(DEFAULT_PROJECT_ID)).toBe(true)
    state = reloaded.getState()
    expect(state.activeDiagramId).toBe(p1Sub)
    expect(state.document.nodes.map((node) => node.label)).toContain('Paso P1')
    expect(safeValidateProjectsSnapshot(rawProjects).success).toBe(true)
  })

  it('migra el espacio de un solo proyecto al proyecto por defecto sin perder diagramas', () => {
    const main = createDemoTemplate()
    main.meta.title = 'Principal heredado'
    main.nodes[4].type = 'predefined_process'
    main.nodes[4].subprocessId = 'diagram_2'
    const sub = createBlankDiagramDocument('Sub heredado')
    const legacyWorkspace = createWorkspaceSnapshot(
      [
        { id: 'diagram_1', document: main },
        { id: 'diagram_2', document: sub },
      ],
      'diagram_2',
    )
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(legacyWorkspace))

    const store = createTestStore({ storage })
    let state = store.getState()
    expect(state.projects).toHaveLength(1)
    expect(state.activeProjectId).toBe(DEFAULT_PROJECT_ID)
    expect(state.projects[0]).toMatchObject({
      id: DEFAULT_PROJECT_ID,
      name: DEFAULT_PROJECT_NAME,
      activeDiagramId: 'diagram_2',
    })
    expect(state.activeDiagramId).toBe('diagram_2')
    expect(state.diagrams).toHaveLength(2)
    expect(state.document.meta.title).toBe('Sub heredado')

    expect(store.getState().selectDiagram('diagram_1')).toBe(true)
    state = store.getState()
    expect(state.document.meta.title).toBe('Principal heredado')
    expect(
      state.document.nodes.find((node) => node.id === main.nodes[4].id)?.subprocessId,
    ).toBe('diagram_2')

    const migrated = JSON.parse(storage.getItem(PROJECTS_STORAGE_KEY)!) as {
      version: number
      activeProjectId: string
      projects: Array<{ id: string; name: string; diagrams: unknown[] }>
    }
    expect(migrated.version).toBe(PROJECTS_VERSION)
    expect(migrated.activeProjectId).toBe(DEFAULT_PROJECT_ID)
    expect(migrated.projects[0]).toMatchObject({
      id: DEFAULT_PROJECT_ID,
      name: DEFAULT_PROJECT_NAME,
    })
    expect(migrated.projects[0].diagrams).toHaveLength(2)
  })

  it('migra el documento único histórico dentro del proyecto por defecto', () => {
    const legacy = createDemoTemplate()
    legacy.meta.title = 'Documento heredado'
    const storage = new MemoryStorage()
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy))

    const store = createTestStore({ storage })
    const state = store.getState()
    expect(state.projects).toHaveLength(1)
    expect(state.activeProjectId).toBe(DEFAULT_PROJECT_ID)
    expect(state.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(state.document.meta.title).toBe('Documento heredado')
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(storage.getItem(PROJECTS_STORAGE_KEY)).not.toBeNull()
  })

  it('renombra, elimina proyectos y protege el último', () => {
    const store = createTestStore()
    expect(store.getState().renameProject(DEFAULT_PROJECT_ID, '   ')).toBe(false)
    expect(store.getState().renameProject('inexistente', 'X')).toBe(false)

    const projectB = store.getState().createProject({ name: 'Facturación' })
    expect(store.getState().projects.map((project) => project.name)).toEqual([
      DEFAULT_PROJECT_NAME,
      'Facturación',
    ])
    expect(store.getState().renameProject(projectB, '  Facturas  ')).toBe(true)
    expect(
      store.getState().projects.find((project) => project.id === projectB)?.name,
    ).toBe('Facturas')

    const projectC = store.getState().createProject({ name: 'Facturas' })
    expect(projectC).toBe('project_3')
    expect(
      store.getState().projects.find((project) => project.id === projectC)?.name,
    ).toBe('Facturas (2)')
    store.getState().addStep({ label: 'Solo P3' })

    expect(store.getState().deleteProject(projectB)).toBe(true)
    expect(store.getState().activeProjectId).toBe(projectC)
    expect(store.getState().document.nodes.map((node) => node.label)).toContain(
      'Solo P3',
    )
    expect(store.getState().projects.map((project) => project.id)).toEqual([
      DEFAULT_PROJECT_ID,
      projectC,
    ])

    expect(store.getState().deleteProject(projectC)).toBe(true)
    let state = store.getState()
    expect(state.activeProjectId).toBe(DEFAULT_PROJECT_ID)
    expect(state.diagrams).toHaveLength(1)
    expect(state.document.meta.title).toBe('Flujo de referencia')
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])
    expect(state.deleteProject(DEFAULT_PROJECT_ID)).toBe(false)
  })

  it('importa y exporta todos los proyectos, y aplica espacios al proyecto activo', () => {
    const source = createTestStore()
    source.getState().setTitle('Principal P1')
    const node = source.getState().addStep({
      type: 'predefined_process',
      label: 'Validar',
    })
    const p1Sub = source.getState().createSubprocessDiagram(node)!
    expect(p1Sub).toBe('diagram_2')

    const projectB = source.getState().createProject({ name: 'Facturación' })
    source.getState().addStep({ label: 'Paso factura' })
    const projectsJson = source.getState().exportProjectsJson()
    const exported = JSON.parse(projectsJson) as {
      version: number
      activeProjectId: string
      projects: unknown[]
    }
    expect(exported.version).toBe(PROJECTS_VERSION)
    expect(exported.activeProjectId).toBe(projectB)
    expect(exported.projects).toHaveLength(2)

    const target = createTestStore()
    expect(target.getState().importJson(projectsJson)).toEqual({
      ok: true,
      errors: [],
    })
    let state = target.getState()
    expect(state.projects).toHaveLength(2)
    expect(state.activeProjectId).toBe(projectB)
    expect(state.document.nodes.map((item) => item.label)).toContain('Paso factura')
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])

    expect(state.selectProject(DEFAULT_PROJECT_ID)).toBe(true)
    state = target.getState()
    expect(state.diagrams).toHaveLength(2)
    expect(state.document.meta.title).toBe('Principal P1')
    expect(
      state.document.nodes.find((item) => item.id === node)?.subprocessId,
    ).toBe(p1Sub)

    const workspaceJson = target.getState().exportWorkspaceJson()
    const exportedWorkspace = JSON.parse(workspaceJson) as {
      version: number
      activeDiagramId: string
      diagrams: unknown[]
    }
    expect(exportedWorkspace.version).toBe(WORKSPACE_VERSION)
    expect(exportedWorkspace.diagrams).toHaveLength(2)

    const receiver = createTestStore()
    const receiverProject = receiver.getState().createProject({
      name: 'Otro proyecto',
    })
    expect(receiver.getState().importJson(workspaceJson)).toEqual({
      ok: true,
      errors: [],
    })
    state = receiver.getState()
    expect(state.activeProjectId).toBe(receiverProject)
    expect(
      state.projects.find((project) => project.id === receiverProject)?.name,
    ).toBe('Otro proyecto')
    expect(state.diagrams).toHaveLength(2)
    expect(state.document.meta.title).toBe('Principal P1')
    expect(
      state.projects.find((project) => project.id === DEFAULT_PROJECT_ID)?.diagrams,
    ).toHaveLength(1)
    expect(state.past).toEqual([])

    const beforeInvalid = receiver.getState().projects
    const invalid = receiver.getState().importJson(
      JSON.stringify({ version: PROJECTS_VERSION, activeProjectId: 'x', projects: [] }),
    )
    expect(invalid.ok).toBe(false)
    expect(invalid.errors.length).toBeGreaterThan(0)
    expect(receiver.getState().projects).toBe(beforeInvalid)
  })

  it('sanea los enlaces de subproceso de cada proyecto al importar el conjunto', () => {
    const makeMain = (title: string): DiagramDocument => {
      const document = createDemoTemplate()
      document.meta.title = title
      document.nodes[4].type = 'predefined_process'
      document.nodes[4].subprocessId = 'diagram_2'
      return document
    }
    const validProject = createWorkspaceProject(
      'project_1',
      'Con subproceso',
      [
        { id: 'diagram_1', document: makeMain('Con destino') },
        { id: 'diagram_2', document: createBlankDiagramDocument('Destino') },
      ],
      'diagram_1',
    )
    const brokenProject = createWorkspaceProject(
      'project_2',
      'Sin destino',
      [{ id: 'diagram_1', document: makeMain('Enlace cruzado') }],
      'diagram_1',
    )
    const snapshot = createProjectsSnapshot(
      [validProject, brokenProject],
      'project_2',
    )

    const store = createTestStore()
    expect(
      store.getState().importJson(JSON.stringify(snapshot)),
    ).toEqual({ ok: true, errors: [] })
    expect(
      store.getState().document.nodes[4].subprocessId,
    ).toBeUndefined()
    expect('subprocessId' in store.getState().document.nodes[4]).toBe(false)

    expect(store.getState().selectProject('project_1')).toBe(true)
    expect(store.getState().document.nodes[4].subprocessId).toBe('diagram_2')
  })
})

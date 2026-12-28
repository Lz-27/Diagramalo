import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from './demoTemplate.ts'
import { diagramDocumentSchema, type DiagramDocument, type DiagramNode } from './ir.ts'
import {
  PROJECTS_VERSION,
  buildSubprocessTrail,
  collectSubprocessParents,
  collectSubprocessTargetIds,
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
  type WorkspaceDiagramEntry,
} from './workspace.ts'

function makeNode(overrides: Partial<DiagramNode>): DiagramNode {
  return {
    id: 'node_1',
    order: 0,
    type: 'predefined_process',
    label: 'Validar',
    x: 0,
    y: 0,
    width: 180,
    height: 64,
    ...overrides,
  }
}

function makeDocument(nodes: DiagramNode[], title = 'Diagrama'): DiagramDocument {
  return {
    meta: {
      title,
      kind: 'flowchart',
      direction: 'TB',
      theme: 'corporate-blue',
      version: '1.0',
    },
    nodes,
    edges: [],
  }
}

describe('workspace.ts', () => {
  it('crea un documento vacío válido con orientación y tema', () => {
    const document = createBlankDiagramDocument('Subproceso', 'LR', 'emerald-ops')

    expect(document).toEqual({
      meta: {
        title: 'Subproceso',
        kind: 'flowchart',
        direction: 'LR',
        theme: 'emerald-ops',
        version: '1.0',
      },
      nodes: [],
      edges: [],
    })
    expect(diagramDocumentSchema.safeParse(document).success).toBe(true)
  })

  it('valida snapshots del proyecto y detecta ids duplicados o activo inexistente', () => {
    const demo = createDemoTemplate()
    const snapshot = createWorkspaceSnapshot(
      [
        { id: 'diagram_1', document: demo },
        { id: 'diagram_2', document: createBlankDiagramDocument('Subproceso') },
      ],
      'diagram_2',
    )

    expect(snapshot.version).toBe(1)
    expect(isWorkspaceSnapshotPayload(snapshot)).toBe(true)
    expect(isWorkspaceSnapshotPayload(demo)).toBe(false)
    expect(safeValidateWorkspaceSnapshot(snapshot).success).toBe(true)

    const duplicate = {
      ...snapshot,
      diagrams: [
        { id: 'diagram_1', document: demo },
        { id: 'diagram_1', document: createBlankDiagramDocument('Otro') },
      ],
    }
    const duplicateResult = safeValidateWorkspaceSnapshot(duplicate)
    expect(duplicateResult.success).toBe(false)
    if (!duplicateResult.success) {
      expect(duplicateResult.error.issues.map((issue) => issue.message).join(' ')).toContain(
        'duplicado',
      )
    }

    const missingActive = safeValidateWorkspaceSnapshot({
      ...snapshot,
      activeDiagramId: 'diagram_9',
    })
    expect(missingActive.success).toBe(false)

    expect(safeValidateWorkspaceSnapshot({ ...snapshot, diagrams: [] }).success).toBe(false)
  })

  it('valida snapshots de varios proyectos y detecta ids duplicados o activos inexistentes', () => {
    const demo = createDemoTemplate()
    const projectA = createWorkspaceProject(
      'project_1',
      'Proyecto 1',
      [
        { id: 'diagram_1', document: demo },
        { id: 'diagram_2', document: createBlankDiagramDocument('Subproceso') },
      ],
      'diagram_2',
    )
    const projectB = createWorkspaceProject(
      'project_2',
      'Proyecto 2',
      [{ id: 'diagram_1', document: createBlankDiagramDocument('Diagrama 1') }],
      'diagram_1',
    )
    const snapshot = createProjectsSnapshot([projectA, projectB], 'project_2')

    expect(snapshot.version).toBe(PROJECTS_VERSION)
    expect(isProjectsSnapshotPayload(snapshot)).toBe(true)
    expect(isProjectsSnapshotPayload(demo)).toBe(false)
    expect(isProjectsSnapshotPayload(createWorkspaceSnapshot([], 'diagram_1'))).toBe(false)
    expect(safeValidateProjectsSnapshot(snapshot).success).toBe(true)
    expect(safeValidateProjectsSnapshot(createWorkspaceSnapshot(
      [{ id: 'diagram_1', document: demo }],
      'diagram_1',
    )).success).toBe(false)

    const duplicateProjects = {
      ...snapshot,
      projects: [projectA, { ...projectB, id: 'project_1' }],
    }
    const duplicateResult = safeValidateProjectsSnapshot(duplicateProjects)
    expect(duplicateResult.success).toBe(false)
    if (!duplicateResult.success) {
      expect(duplicateResult.error.issues.map((issue) => issue.message).join(' ')).toContain(
        'duplicado',
      )
    }

    const missingActiveProject = safeValidateProjectsSnapshot({
      ...snapshot,
      activeProjectId: 'project_9',
    })
    expect(missingActiveProject.success).toBe(false)
    expect(safeValidateProjectsSnapshot({ ...snapshot, projects: [] }).success).toBe(false)

    const duplicateDiagrams = safeValidateProjectsSnapshot({
      ...snapshot,
      projects: [
        {
          ...projectA,
          diagrams: [
            { id: 'diagram_1', document: demo },
            { id: 'diagram_1', document: createBlankDiagramDocument('Otro') },
          ],
        },
      ],
      activeProjectId: 'project_1',
    })
    expect(duplicateDiagrams.success).toBe(false)
    if (!duplicateDiagrams.success) {
      expect(duplicateDiagrams.error.issues[0]?.path).toEqual([
        'projects',
        0,
        'diagrams',
        1,
        'id',
      ])
    }

    const missingActiveDiagram = safeValidateProjectsSnapshot({
      ...snapshot,
      projects: [{ ...projectA, activeDiagramId: 'diagram_9' }],
      activeProjectId: 'project_1',
    })
    expect(missingActiveDiagram.success).toBe(false)
    expect(
      safeValidateProjectsSnapshot({
        ...snapshot,
        projects: [{ ...projectA, name: '   ' }],
      }).success,
    ).toBe(false)
  })

  it('reemplaza solo el contenido del proyecto indicado', () => {
    const projectA = createWorkspaceProject(
      'project_1',
      'Proyecto 1',
      [{ id: 'diagram_1', document: createBlankDiagramDocument('A') }],
      'diagram_1',
    )
    const projectB = createWorkspaceProject(
      'project_2',
      'Proyecto 2',
      [{ id: 'diagram_1', document: createBlankDiagramDocument('B') }],
      'diagram_1',
    )
    const diagrams = [
      ...projectA.diagrams,
      { id: 'diagram_2', document: createBlankDiagramDocument('A2') },
    ]

    const updated = replaceProjectContent([projectA, projectB], 'project_1', diagrams, 'diagram_2')

    expect(updated[0]).toMatchObject({ id: 'project_1', activeDiagramId: 'diagram_2' })
    expect(updated[0].diagrams).toEqual(diagrams)
    expect(updated[1]).toBe(projectB)
    expect(replaceProjectContent(updated, 'project_1', diagrams, 'diagram_2')).toEqual(updated)
    expect(replaceProjectContent(updated, 'inexistente', diagrams, 'diagram_2')).toEqual(updated)
  })

  it('sanea enlaces de subproceso inexistentes, propios o en figuras incorrectas', () => {
    const validIds = new Set(['diagram_1', 'diagram_2'])
    const document = makeDocument([
      makeNode({ id: 'node_1', subprocessId: 'diagram_2' }),
      makeNode({ id: 'node_2', subprocessId: 'diagram_9' }),
      makeNode({ id: 'node_3', subprocessId: 'diagram_1' }),
      makeNode({ id: 'node_4', type: 'process', subprocessId: 'diagram_2' }),
      makeNode({ id: 'node_5', type: 'process' }),
    ])

    const sanitized = sanitizeSubprocessLinks(document, validIds, 'diagram_1')

    expect(sanitized.nodes.map((node) => node.subprocessId)).toEqual([
      'diagram_2',
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect('subprocessId' in sanitized.nodes[1]).toBe(false)
    expect(diagramDocumentSchema.safeParse(sanitized).success).toBe(true)

    const unchanged = makeDocument([makeNode({ id: 'node_6', subprocessId: 'diagram_2' })])
    expect(sanitizeSubprocessLinks(unchanged, validIds, 'diagram_1')).toBe(unchanged)
  })

  it('calcula destinos y padres de subprocesos entre los diagramas del proyecto', () => {
    const diagrams: WorkspaceDiagramEntry[] = [
      {
        id: 'main',
        document: makeDocument(
          [
            makeNode({ id: 'node_1', subprocessId: 'validate' }),
            makeNode({ id: 'node_2', subprocessId: 'validate' }),
            makeNode({ id: 'node_3', type: 'process', subprocessId: 'missing' }),
          ],
          'Principal',
        ),
      },
      {
        id: 'validate',
        document: makeDocument(
          [makeNode({ id: 'node_1', subprocessId: 'normalize' })],
          'Validar datos',
        ),
      },
      {
        id: 'normalize',
        document: makeDocument([], 'Normalizar'),
      },
      {
        id: 'orphan',
        document: makeDocument([makeNode({ id: 'node_1', subprocessId: 'normalize' })], 'Otro'),
      },
    ]

    expect([...collectSubprocessTargetIds(diagrams)].sort()).toEqual(['normalize', 'validate'])
    expect(collectSubprocessParents(diagrams, 'validate')).toEqual([
      {
        parentId: 'main',
        parentTitle: 'Principal',
        nodeIds: ['node_1', 'node_2'],
      },
    ])
    expect(collectSubprocessParents(diagrams, 'normalize')).toHaveLength(2)
    expect(collectSubprocessParents(diagrams, 'main')).toEqual([])
  })

  it('construye la ruta de subprocesos desde la raíz y corta ciclos', () => {
    const diagrams: WorkspaceDiagramEntry[] = [
      {
        id: 'root',
        document: makeDocument(
          [makeNode({ id: 'node_1', subprocessId: 'middle' })],
          'Principal',
        ),
      },
      {
        id: 'middle',
        document: makeDocument(
          [makeNode({ id: 'node_1', subprocessId: 'leaf' })],
          'Validar',
        ),
      },
      {
        id: 'leaf',
        document: makeDocument([], 'Comprobar'),
      },
      {
        id: 'cyclic_a',
        document: makeDocument(
          [makeNode({ id: 'node_1', subprocessId: 'cyclic_b' })],
          'Ciclo A',
        ),
      },
      {
        id: 'cyclic_b',
        document: makeDocument(
          [makeNode({ id: 'node_1', subprocessId: 'cyclic_a' })],
          'Ciclo B',
        ),
      },
    ]

    expect(buildSubprocessTrail(diagrams, 'leaf')).toEqual([
      { id: 'root', title: 'Principal' },
      { id: 'middle', title: 'Validar' },
      { id: 'leaf', title: 'Comprobar' },
    ])
    expect(buildSubprocessTrail(diagrams, 'root')).toEqual([
      { id: 'root', title: 'Principal' },
    ])
    expect(
      buildSubprocessTrail(diagrams, 'cyclic_a').map((entry) => entry.id),
    ).toEqual(['cyclic_b', 'cyclic_a'])
    expect(buildSubprocessTrail(diagrams, 'missing')).toEqual([])
  })
})

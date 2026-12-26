import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import type { DiagramDocument } from '../domain/ir.ts'
import { safeValidateDiagramDocument } from '../domain/ir.ts'
import { WORKSPACE_VERSION } from '../domain/workspace.ts'
import {
  DEFAULT_WORKSPACE_DIAGRAM_ID,
  LEGACY_STORAGE_KEY,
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

function createTestStore(options: {
  storage?: StorageLike | null
  storageKey?: string
} = {}): DiagramStore {
  return createDiagramStore({
    storage: options.storage === undefined ? null : options.storage,
    autoLayout: false,
    storageKey: options.storageKey,
  })
}

function addLinkedSubprocessStep(store: DiagramStore, label = 'Validar'): string {
  const nodeId = store.getState().addStep({ type: 'predefined_process', label })
  return nodeId
}

describe('createDiagramStore · espacio de trabajo multidiagrama', () => {
  it('crea diagramas en blanco con título único y hereda orientación y tema', () => {
    const store = createTestStore()
    store.getState().setTitle('Principal')
    store.getState().setTheme('minimal-gray')
    store.getState().setDirection('LR')

    const firstId = store.getState().createDiagram()
    let state = store.getState()
    expect(firstId).toBe('diagram_2')
    expect(state.activeDiagramId).toBe(firstId)
    expect(state.diagrams).toHaveLength(2)
    expect(state.document).toMatchObject({
      meta: { title: 'Diagrama 2', direction: 'LR', theme: 'minimal-gray' },
      nodes: [],
      edges: [],
    })
    expect(state.past).toEqual([])
    expect(state.selectedNodeId).toBeNull()

    const secondId = store.getState().createDiagram({ title: 'Diagrama 2' })
    state = store.getState()
    expect(secondId).toBe('diagram_3')
    expect(state.document.meta.title).toBe('Diagrama 2 (2)')

    const inactiveId = store.getState().createDiagram({
      title: 'Subproceso',
      activate: false,
    })
    state = store.getState()
    expect(inactiveId).toBe('diagram_4')
    expect(state.activeDiagramId).toBe(secondId)
    expect(state.diagrams.find((entry) => entry.id === inactiveId)?.document.meta.title).toBe(
      'Subproceso',
    )
    expect(state.document.meta.title).toBe('Diagrama 2 (2)')
  })

  it('cambia de diagrama conservando documento, estructura e historial propios', () => {
    const store = createTestStore()
    store.getState().setTitle('Principal')
    store.getState().addStep({ label: 'Paso principal' })
    expect(store.getState().document.nodes).toHaveLength(6)

    const subId = store.getState().createDiagram({ title: 'Subproceso' })
    store.getState().addStep({
      type: 'decision',
      label: '¿Válido?',
    })
    expect(store.getState().document.nodes).toHaveLength(1)
    expect(store.getState().past).toHaveLength(1)

    expect(store.getState().selectDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)).toBe(true)
    let state = store.getState()
    expect(state.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(state.document.meta.title).toBe('Principal')
    expect(state.document.nodes).toHaveLength(6)
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(state.past).toHaveLength(2)

    state.undo()
    expect(store.getState().document.nodes).toHaveLength(5)
    expect(store.getState().branches).toEqual({ node_3: { no: 'node_2' } })

    expect(store.getState().selectDiagram(subId)).toBe(true)
    state = store.getState()
    expect(state.document.meta.title).toBe('Subproceso')
    expect(state.document.nodes).toHaveLength(1)
    expect(state.document.nodes[0].type).toBe('decision')
    expect(state.branches).toEqual({})
    expect(state.past).toHaveLength(1)
    expect(store.getState().selectDiagram('inexistente')).toBe(false)
  })

  it('duplica un diagrama con título propio y documento independiente', () => {
    const store = createTestStore()
    store.getState().setTitle('Flujo')
    const subId = store.getState().createDiagram({ title: 'Validar' })
    store.getState().addStep({ label: 'Interno' })

    store.getState().selectDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)
    const linkNodeId = addLinkedSubprocessStep(store, 'Validar datos')
    expect(store.getState().linkSubprocess(linkNodeId, subId)).toBe(true)

    const copyId = store.getState().duplicateDiagram()
    expect(copyId).toBe('diagram_3')
    let state = store.getState()
    expect(state.activeDiagramId).toBe(copyId)
    expect(state.document.meta.title).toBe('Flujo (copia)')
    expect(state.document.nodes.find((node) => node.id === linkNodeId)?.subprocessId).toBe(
      subId,
    )

    store.getState().addStep({ label: 'Solo en copia' })
    expect(store.getState().document.nodes).toHaveLength(7)
    store.getState().selectDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)
    state = store.getState()
    expect(state.document.nodes).toHaveLength(6)
    expect(state.document.nodes.some((node) => node.label === 'Solo en copia')).toBe(false)

    const inactiveCopyId = store.getState().duplicateDiagram({
      diagramId: subId,
      activate: false,
    })
    expect(inactiveCopyId).toBe('diagram_4')
    expect(store.getState().activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(
      store.getState().diagrams.find((entry) => entry.id === inactiveCopyId)?.document.meta
        .title,
    ).toBe('Validar (copia)')
    expect(store.getState().duplicateDiagram({ diagramId: 'inexistente' })).toBeNull()
  })

  it('elimina diagramas protegiendo el último y limpiando enlaces huérfanos', () => {
    const store = createTestStore()
    store.getState().setTitle('Principal')
    const linkNodeId = addLinkedSubprocessStep(store, 'Validar')
    const subId = store.getState().createSubprocessDiagram(linkNodeId)!
    expect(subId).toBe('diagram_2')
    expect(store.getState().document.nodes.find((node) => node.id === linkNodeId)?.subprocessId).toBe(
      subId,
    )

    // El historial también guardaba el enlace al subproceso eliminado.
    expect(store.getState().deleteDiagram(subId)).toBe(true)
    let state = store.getState()
    expect(state.diagrams).toHaveLength(1)
    expect(state.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(state.document.nodes.find((node) => node.id === linkNodeId)?.subprocessId).toBeUndefined()
    state.undo()
    expect(store.getState().document.nodes.find((node) => node.id === linkNodeId)?.subprocessId).toBeUndefined()
    expect(store.getState().deleteDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)).toBe(false)

    const anotherSubId = store.getState().createSubprocessDiagram(linkNodeId)!
    store.getState().selectDiagram(anotherSubId)
    expect(store.getState().deleteDiagram(anotherSubId)).toBe(true)
    state = store.getState()
    expect(state.diagrams).toHaveLength(1)
    expect(state.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(state.document.meta.title).toBe('Principal')
    expect(store.getState().deleteDiagram('inexistente')).toBe(false)
  })

  it('enlaza subprocesos solo desde procesos predefinidos y conserva el enlace en copias', () => {
    const store = createTestStore()
    const subId = store.getState().createDiagram({ title: 'Validar', activate: false })
    const nodeId = addLinkedSubprocessStep(store, 'Validar datos')

    expect(store.getState().linkSubprocess('node_1', subId)).toBe(false)
    expect(store.getState().linkSubprocess(nodeId, 'inexistente')).toBe(false)
    expect(store.getState().linkSubprocess(nodeId, DEFAULT_WORKSPACE_DIAGRAM_ID)).toBe(false)
    expect(store.getState().linkSubprocess(nodeId, subId)).toBe(true)
    expect(store.getState().linkSubprocess(nodeId, subId)).toBe(true)
    let node = store.getState().document.nodes.find((candidate) => candidate.id === nodeId)!
    expect(node.subprocessId).toBe(subId)
    expect(store.getState().past).toHaveLength(2)

    const copyId = store.getState().duplicateStep(nodeId)!
    node = store.getState().document.nodes.find((candidate) => candidate.id === copyId)!
    expect(node.subprocessId).toBe(subId)

    expect(store.getState().linkSubprocess(nodeId, null)).toBe(true)
    node = store.getState().document.nodes.find((candidate) => candidate.id === nodeId)!
    expect('subprocessId' in node).toBe(false)
    expect(store.getState().linkSubprocess(nodeId, null)).toBe(true)
    expect(store.getState().past).toHaveLength(4)

    expect(store.getState().linkSubprocess(nodeId, subId)).toBe(true)
    store.getState().updateStepType(nodeId, 'process')
    node = store.getState().document.nodes.find((candidate) => candidate.id === nodeId)!
    expect(node.type).toBe('process')
    expect('subprocessId' in node).toBe(false)
    expect(store.getState().linkSubprocess(nodeId, subId)).toBe(false)
  })

  it('crea y abre el diagrama de subproceso desde un paso en un solo movimiento', () => {
    const store = createTestStore()
    const nodeId = addLinkedSubprocessStep(store, 'Validar datos')
    const pastBefore = store.getState().past.length

    const subId = store.getState().createSubprocessDiagram(nodeId)
    expect(subId).toBe('diagram_2')
    expect(store.getState().past).toHaveLength(pastBefore + 1)
    expect(store.getState().activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(store.getState().document.nodes.find((node) => node.id === nodeId)?.subprocessId).toBe(
      subId,
    )
    const subEntry = store.getState().diagrams.find((entry) => entry.id === subId)!
    expect(subEntry.document).toMatchObject({
      meta: { title: 'Validar datos', direction: 'TB', theme: 'corporate-blue' },
      nodes: [],
      edges: [],
    })
    // Idempotente mientras el enlace siga siendo válido.
    expect(store.getState().createSubprocessDiagram(nodeId)).toBe(subId)
    expect(store.getState().diagrams).toHaveLength(2)

    store.getState().addStep({ type: 'process', label: 'No es subproceso' })
    expect(store.getState().createSubprocessDiagram('node_3')).toBeNull()
    expect(store.getState().createSubprocessDiagram('inexistente')).toBeNull()

    expect(store.getState().openSubprocess(nodeId)).toBe(true)
    expect(store.getState().activeDiagramId).toBe(subId)
    expect(store.getState().document.meta.title).toBe('Validar datos')
    expect(store.getState().openSubprocess(nodeId)).toBe(false)
  })

  it('persiste el espacio completo y restaura diagramas, activo y enlaces', () => {
    const storage = new MemoryStorage()
    const store = createTestStore({ storage })
    store.getState().setTitle('Principal')
    const nodeId = addLinkedSubprocessStep(store, 'Validar')
    const subId = store.getState().createSubprocessDiagram(nodeId)!
    store.getState().selectDiagram(subId)
    store.getState().addStep({ label: 'Paso interno' })

    expect(storage.values.has(STORAGE_KEY)).toBe(true)
    const raw = JSON.parse(storage.getItem(STORAGE_KEY)!) as {
      version: number
      activeDiagramId: string
      diagrams: unknown[]
    }
    expect(raw.version).toBe(WORKSPACE_VERSION)
    expect(raw.activeDiagramId).toBe(subId)
    expect(raw.diagrams).toHaveLength(2)

    const reloaded = createTestStore({ storage })
    let state = reloaded.getState()
    expect(state.activeDiagramId).toBe(subId)
    expect(state.document.meta.title).toBe('Validar')
    expect(state.document.nodes.map((node) => node.label)).toContain('Paso interno')
    expect(state.diagrams).toHaveLength(2)

    state.selectDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)
    state = reloaded.getState()
    expect(state.document.meta.title).toBe('Principal')
    expect(state.document.nodes.find((node) => node.id === nodeId)?.subprocessId).toBe(subId)
    expect(safeValidateDiagramDocument(state.document).success).toBe(true)
  })

  it('migra el documento único guardado con la clave histórica', () => {
    const legacy = createDemoTemplate()
    legacy.meta.title = 'Legado'
    const storage = new MemoryStorage()
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy))

    const store = createTestStore({ storage })
    const state = store.getState()
    expect(state.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(state.diagrams).toHaveLength(1)
    expect(state.document.meta.title).toBe('Legado')
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })

    const migratedRaw = storage.getItem(STORAGE_KEY)
    expect(migratedRaw).not.toBeNull()
    const migrated = JSON.parse(migratedRaw!) as {
      version: number
      activeDiagramId: string
      diagrams: Array<{ id: string; document: DiagramDocument }>
    }
    expect(migrated.version).toBe(WORKSPACE_VERSION)
    expect(migrated.activeDiagramId).toBe(DEFAULT_WORKSPACE_DIAGRAM_ID)
    expect(migrated.diagrams[0].document.meta.title).toBe('Legado')
  })

  it('importa y exporta el proyecto completo sin alterar compatibilidad de JSON simple', () => {
    const source = createTestStore()
    source.getState().setTitle('Principal')
    const nodeId = addLinkedSubprocessStep(source, 'Validar')
    const subId = source.getState().createSubprocessDiagram(nodeId)!
    source.getState().selectDiagram(subId)
    source.getState().addStep({ label: 'Paso interno' })

    const json = source.getState().exportWorkspaceJson()
    const exported = JSON.parse(json) as {
      version: number
      activeDiagramId: string
      diagrams: Array<{ id: string; document: DiagramDocument }>
    }
    expect(exported).toMatchObject({
      version: WORKSPACE_VERSION,
      activeDiagramId: subId,
    })
    expect(exported.diagrams).toHaveLength(2)

    const target = createTestStore()
    expect(target.getState().importJson(json)).toEqual({ ok: true, errors: [] })
    let state = target.getState()
    expect(state.activeDiagramId).toBe(subId)
    expect(state.diagrams).toHaveLength(2)
    expect(state.document.nodes.map((node) => node.label)).toContain('Paso interno')
    expect(state.past).toEqual([])

    state.selectDiagram(DEFAULT_WORKSPACE_DIAGRAM_ID)
    state = target.getState()
    expect(state.document.nodes.find((node) => node.id === nodeId)?.subprocessId).toBe(subId)
    expect(state.past).toEqual([])

    const beforeInvalid = target.getState().diagrams
    const invalid = target.getState().importJson(
      JSON.stringify({ version: WORKSPACE_VERSION, activeDiagramId: 'x', diagrams: [] }),
    )
    expect(invalid.ok).toBe(false)
    expect(invalid.errors.length).toBeGreaterThan(0)
    expect(target.getState().diagrams).toBe(beforeInvalid)

    // El JSON de un solo diagrama sigue importándose en el diagrama activo.
    const singleStore = createTestStore()
    const subIdSingle = singleStore.getState().createDiagram({
      title: 'Sub',
      activate: false,
    })
    const singleNodeId = addLinkedSubprocessStep(singleStore, 'Validar')
    const importedDocument: DiagramDocument = {
      ...singleStore.getState().document,
      nodes: singleStore.getState().document.nodes.map((node) =>
        node.id === singleNodeId
          ? { ...node, subprocessId: subIdSingle }
          : node,
      ),
    }
    expect(
      singleStore.getState().importJson(JSON.stringify(importedDocument)),
    ).toEqual({ ok: true, errors: [] })
    expect(
      singleStore.getState().document.nodes.find((node) => node.id === singleNodeId)
        ?.subprocessId,
    ).toBe(subIdSingle)

    const brokenDocument: DiagramDocument = {
      ...singleStore.getState().document,
      nodes: singleStore.getState().document.nodes.map((node) =>
        node.id === singleNodeId
          ? { ...node, subprocessId: 'inexistente' }
          : node,
      ),
    }
    expect(singleStore.getState().importJson(JSON.stringify(brokenDocument))).toEqual({
      ok: true,
      errors: [],
    })
    const brokenNode = singleStore
      .getState()
      .document.nodes.find((node) => node.id === singleNodeId)!
    expect('subprocessId' in brokenNode).toBe(false)
  })
})

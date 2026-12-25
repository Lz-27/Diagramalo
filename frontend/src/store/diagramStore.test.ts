import { describe, expect, it, vi } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import type { DiagramDocument } from '../domain/ir.ts'
import { safeValidateDiagramDocument } from '../domain/ir.ts'
import { computeNodeHeight, computeNodeWidth } from '../domain/nodeSizing.ts'
import { getShapeDefinition } from '../domain/shapeRegistry.ts'
import { THEMES } from '../domain/themes.ts'
import type { LayoutEngine, LayoutOptions, LayoutResult } from '../layout/layoutEngine.ts'
import {
  STORAGE_KEY,
  createDiagramStore,
  type DiagramStore,
  type StorageLike,
} from './diagramStore.ts'

class FakeLayoutEngine implements LayoutEngine {
  readonly id = 'fake-layout'
  readonly calls: DiagramDocument[] = []

  async layout(document: DiagramDocument, options?: LayoutOptions): Promise<LayoutResult> {
    this.calls.push(document)
    const direction = options?.direction ?? document.meta.direction
    const ordered = [...document.nodes].sort((a, b) => a.order - b.order)
    return {
      width: 400,
      height: 80 + ordered.length * 120,
      direction,
      nodes: ordered.map((node, index) => ({
        id: node.id,
        x: 100 + index * 10,
        y: 20 + index * 120,
        width: node.width,
        height: node.height,
      })),
      edgeRoutes: document.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle,
        targetHandle: edge.targetHandle,
        label: edge.label,
        type: edge.type,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 100 },
        ],
        labelPoint: { x: 0, y: 50 },
      })),
      durationMs: 1,
    }
  }
}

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
  engine?: LayoutEngine
  autoLayout?: boolean
  storage?: StorageLike | null
  initialDocument?: DiagramDocument
  storageKey?: string
} = {}): { store: DiagramStore; engine: FakeLayoutEngine } {
  const engine = (options.engine as FakeLayoutEngine | undefined) ?? new FakeLayoutEngine()
  const store = createDiagramStore({
    engine,
    storage: options.storage === undefined ? null : options.storage,
    autoLayout: options.autoLayout ?? false,
    initialDocument: options.initialDocument,
    storageKey: options.storageKey,
  })
  return { store, engine }
}

function expectValidDocument(document: DiagramDocument): void {
  const result = safeValidateDiagramDocument(document)
  expect(result.success).toBe(true)
}

async function flushAsync(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('createDiagramStore', () => {
  it('inicia con la plantilla demo y su estructura de ramas', () => {
    const { store } = createTestStore()
    const state = store.getState()

    expect(state.document).toEqual(createDemoTemplate())
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(state.extraEdges).toEqual([])
    expect(state.layout).toBeNull()
    expect(state.layoutStatus).toBe('idle')
    expect(state.selectedNodeId).toBeNull()
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])
  })

  it('acepta un documento inicial personalizado', () => {
    const custom = { ...createDemoTemplate(), meta: { ...createDemoTemplate().meta, title: 'Propio' } }
    const { store } = createTestStore({ initialDocument: custom })

    expect(store.getState().document.meta.title).toBe('Propio')
  })

  it('agrega pasos al final con el siguiente id secuencial y los conecta a la espina', () => {
    const { store } = createTestStore()
    const id = store.getState().addStep()

    expect(id).toBe('node_6')
    const state = store.getState()
    const added = state.document.nodes.find((node) => node.id === 'node_6')!
    expect(added).toMatchObject({
      order: 5,
      type: 'process',
      label: 'Paso 6',
      width: getShapeDefinition('process').defaultWidth,
      height: getShapeDefinition('process').defaultHeight,
      style: THEMES['corporate-blue'].node,
    })
    expect(state.selectedNodeId).toBe('node_6')
    expect(state.past).toEqual([createDemoTemplate()])
    expect(state.document.edges.find((edge) => edge.id === 'edge_5_6')).toMatchObject({
      source: 'node_5',
      target: 'node_6',
      sourceHandle: 'bottom',
      targetHandle: 'top',
      label: '',
    })
    expectValidDocument(state.document)
  })

  it('inserta pasos después de un nodo indicado y reapunta la secuencia', () => {
    const { store } = createTestStore()
    const id = store.getState().addStep({
      afterNodeId: 'node_1',
      type: 'display',
      label: 'Mostrar aviso',
    })

    const state = store.getState()
    expect(id).toBe('node_6')
    expect(state.document.nodes.map((node) => [node.id, node.order])).toEqual([
      ['node_1', 0],
      ['node_6', 1],
      ['node_2', 2],
      ['node_3', 3],
      ['node_4', 4],
      ['node_5', 5],
    ])
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.has('edge_1_2')).toBe(false)
    expect(edges.get('edge_1_6')).toMatchObject({ source: 'node_1', target: 'node_6', label: '' })
    expect(edges.get('edge_6_2')).toMatchObject({ source: 'node_6', target: 'node_2', label: '' })
    const added = state.document.nodes.find((node) => node.id === 'node_6')!
    expect(added.style).toEqual(THEMES['corporate-blue'].node)
  })

  it('insertar después de una decisión mueve su rama Sí por defecto al nuevo paso', () => {
    const { store } = createTestStore()
    const id = store.getState().addStep({ afterNodeId: 'node_3', label: 'Nuevo paso' })
    const edges = new Map(store.getState().document.edges.map((edge) => [edge.id, edge]))

    expect(id).toBe('node_6')
    expect(edges.has('edge_3_4')).toBe(false)
    expect(edges.get('edge_3_6')).toMatchObject({
      source: 'node_3',
      target: 'node_6',
      label: 'Sí',
    })
    expect(edges.get('edge_6_4')).toMatchObject({ source: 'node_6', target: 'node_4', label: '' })
    expect(edges.get('edge_3_2_no')).toMatchObject({ source: 'node_3', target: 'node_2', label: 'No' })
  })

  it('usa etiqueta por defecto de decisión y respeta id e inputs explícitos', () => {
    const { store } = createTestStore()

    const decisionId = store.getState().addStep({ type: 'decision' })
    expect(decisionId).toBe('node_6')
    expect(store.getState().document.nodes.find((node) => node.id === 'node_6')?.label).toBe(
      '¿Condición?',
    )

    const customId = store.getState().addStep({ id: 'revision', label: 'Revisión' })
    expect(customId).toBe('revision')
    expect(store.getState().document.nodes.find((node) => node.id === 'revision')?.label).toBe(
      'Revisión',
    )
  })

  it('rechaza ids duplicados y referencias afterNodeId inexistentes', () => {
    const { store } = createTestStore()
    const before = store.getState().document

    expect(() => store.getState().addStep({ id: 'node_1' })).toThrow(/Ya existe un nodo/)
    expect(() => store.getState().addStep({ afterNodeId: 'fantasma' })).toThrow(
      /No existe el nodo de referencia/,
    )
    expect(store.getState().document).toBe(before)
    expect(store.getState().past).toHaveLength(0)
  })

  it('actualiza la etiqueta de un paso y no registra cambios vacíos', () => {
    const { store } = createTestStore()

    store.getState().updateStepLabel('node_2', 'Capturar solicitud')
    expect(store.getState().document.nodes.find((node) => node.id === 'node_2')?.label).toBe(
      'Capturar solicitud',
    )
    expect(store.getState().past).toHaveLength(1)

    store.getState().updateStepLabel('node_2', 'Capturar solicitud')
    store.getState().updateStepLabel('no_existe', 'X')
    expect(store.getState().past).toHaveLength(1)
  })

  it('auto-ajusta ancho y alto al crear o editar pasos con etiquetas largas', () => {
    const { store } = createTestStore()
    const longLabel =
      'Validar la documentación completa de la solicitud y registrar todas las observaciones necesarias antes de continuar'

    const id = store.getState().addStep({ label: longLabel })
    const added = store.getState().document.nodes.find((node) => node.id === id)!
    expect(added.width).toBe(computeNodeWidth('process', longLabel))
    expect(added.width).toBeGreaterThan(getShapeDefinition('process').defaultWidth)
    expect(added.height).toBe(computeNodeHeight('process', longLabel, added.width))
    expect(added.height).toBeGreaterThan(getShapeDefinition('process').defaultHeight)

    store.getState().updateStepLabel(id, 'Etiqueta corta')
    const shortened = store.getState().document.nodes.find((node) => node.id === id)!
    expect(shortened.width).toBe(getShapeDefinition('process').defaultWidth)
    expect(shortened.height).toBe(getShapeDefinition('process').defaultHeight)

    store.getState().updateStepLabel(id, longLabel)
    const regrown = store.getState().document.nodes.find((node) => node.id === id)!
    expect(regrown.width).toBe(added.width)
    expect(regrown.height).toBe(added.height)
    expectValidDocument(store.getState().document)
  })

  it('recalcula el layout cuando una etiqueta larga cambia el alto del nodo', async () => {
    const { store, engine } = createTestStore({ autoLayout: true })
    await flushAsync()
    const initialCalls = engine.calls.length

    store.getState().updateStepLabel(
      'node_2',
      'Etiqueta mucho más larga que requiere varias líneas dentro del nodo para no recortar el texto',
    )
    await flushAsync()
    expect(engine.calls).toHaveLength(initialCalls + 1)
    const resized = store
      .getState()
      .document.nodes.find((node) => node.id === 'node_2')!
    expect(
      engine.calls[engine.calls.length - 1].nodes.find((node) => node.id === 'node_2')?.height,
    ).toBe(resized.height)

    store.getState().updateStepLabel('node_2', 'Ok')
    await flushAsync()
    expect(engine.calls).toHaveLength(initialCalls + 2)
    expect(
      store.getState().document.nodes.find((node) => node.id === 'node_2')?.height,
    ).toBe(getShapeDefinition('process').defaultHeight)
  })

  it('cambia el tipo de un paso, ajusta dimensiones y estilo, y regenera ramas', () => {
    const { store } = createTestStore()
    const decisionShape = getShapeDefinition('decision')

    store.getState().updateStepType('node_2', 'decision')
    let state = store.getState()
    let node2 = state.document.nodes.find((node) => node.id === 'node_2')!
    expect(node2.type).toBe('decision')
    expect(node2.width).toBe(computeNodeWidth('decision', node2.label))
    expect(node2.height).toBe(computeNodeHeight('decision', node2.label, node2.width))
    expect(node2.height).toBeGreaterThanOrEqual(decisionShape.defaultHeight)
    expect(node2.style).toEqual(THEMES['corporate-blue'].node)
    // Al convertirse en decisión, su arista de avance pasa a ser la rama Sí.
    expect(state.document.edges.find((edge) => edge.id === 'edge_2_3')).toMatchObject({
      source: 'node_2',
      target: 'node_3',
      label: 'Sí',
    })

    store.getState().updateStepType('node_3', 'alternate_process')
    state = store.getState()
    node2 = state.document.nodes.find((node) => node.id === 'node_2')!
    const node3 = state.document.nodes.find((node) => node.id === 'node_3')!
    expect(node3.type).toBe('alternate_process')
    expect(node3.width).toBe(computeNodeWidth('alternate_process', node3.label))
    expect(node3.style).toEqual(THEMES['corporate-blue'].node)
    // La decisión node_3 perdió sus ramas: ya no hay bucle No ni etiqueta Sí.
    expect(state.branches.node_3).toBeUndefined()
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.has('edge_3_2_no')).toBe(false)
    expect(edges.get('edge_3_4')).toMatchObject({ label: '' })

    // Un tipo acento recibe la paleta de acento.
    store.getState().updateStepType('node_2', 'terminator')
    expect(
      store.getState().document.nodes.find((node) => node.id === 'node_2')?.style,
    ).toEqual(THEMES['corporate-blue'].accent)
  })

  it('ignora cambios de tipo nulos o de nodos inexistentes', () => {
    const { store } = createTestStore()
    const before = store.getState().document
    store.getState().updateStepType('node_2', 'process')
    store.getState().updateStepType('fantasma', 'decision')
    expect(store.getState().document).toBe(before)
    expect(store.getState().past).toHaveLength(0)
  })

  it('duplica un paso justo después de sí mismo y lo inserta en la secuencia', () => {
    const { store } = createTestStore()
    const source = store.getState().document.nodes.find((node) => node.id === 'node_2')!

    const id = store.getState().duplicateStep('node_2')
    expect(id).toBe('node_6')

    const state = store.getState()
    expect(state.document.nodes.map((node) => [node.id, node.order])).toEqual([
      ['node_1', 0],
      ['node_2', 1],
      ['node_6', 2],
      ['node_3', 3],
      ['node_4', 4],
      ['node_5', 5],
    ])
    const copy = state.document.nodes.find((node) => node.id === 'node_6')!
    const copyLabel = `${source.label} (copia)`
    expect(copy).toMatchObject({
      type: source.type,
      label: copyLabel,
      width: computeNodeWidth('process', copyLabel),
      style: source.style,
    })
    expect(copy.height).toBe(computeNodeHeight('process', copyLabel, copy.width))
    expect(copy.width).toBeGreaterThan(source.width)
    expect(copy.height).toBeGreaterThanOrEqual(source.height)
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.get('edge_2_6')).toMatchObject({ source: 'node_2', target: 'node_6', label: '' })
    expect(edges.get('edge_6_3')).toMatchObject({ source: 'node_6', target: 'node_3', label: '' })
    expect(edges.has('edge_2_3')).toBe(false)
    expect(state.selectedNodeId).toBe('node_6')
    expect(state.past).toHaveLength(1)
    expectValidDocument(state.document)
  })

  it('duplica una decisión heredando sus ramas explícitas', () => {
    const { store } = createTestStore()
    const id = store.getState().duplicateStep('node_3')

    expect(id).toBe('node_6')
    const state = store.getState()
    expect(state.branches).toEqual({
      node_3: { no: 'node_2' },
      node_6: { no: 'node_2' },
    })
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.get('edge_3_6')).toMatchObject({
      source: 'node_3',
      target: 'node_6',
      label: 'Sí',
    })
    expect(edges.get('edge_6_4')).toMatchObject({
      source: 'node_6',
      target: 'node_4',
      label: 'Sí',
    })
    expect(edges.has('edge_6_2_no')).toBe(true)
    expect(edges.get('edge_3_4')).toBeUndefined()
  })

  it('no duplica nodos inexistentes ni registra historial', () => {
    const { store } = createTestStore()
    expect(store.getState().duplicateStep('fantasma')).toBeNull()
    expect(store.getState().past).toHaveLength(0)
  })

  it('elimina un paso, sus aristas y las ramas que lo referencian', () => {
    const { store } = createTestStore()
    store.getState().selectNode('node_2')

    store.getState().deleteStep('node_2')
    const state = store.getState()
    expect(state.document.nodes.map((node) => [node.id, node.order])).toEqual([
      ['node_1', 0],
      ['node_3', 1],
      ['node_4', 2],
      ['node_5', 3],
    ])
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.has('edge_1_2')).toBe(false)
    expect(edges.has('edge_2_3')).toBe(false)
    expect(edges.has('edge_3_2_no')).toBe(false)
    expect(state.branches).toEqual({})
    expect(edges.get('edge_1_3')).toMatchObject({ source: 'node_1', target: 'node_3', label: '' })
    expect(edges.get('edge_3_4')).toMatchObject({ source: 'node_3', target: 'node_4', label: 'Sí' })
    expect(state.selectedNodeId).toBeNull()
    expectValidDocument(state.document)
  })

  it('elimina una decisión y reconecta la secuencia entre sus vecinos', () => {
    const { store } = createTestStore()

    store.getState().deleteStep('node_3')
    const state = store.getState()
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(state.branches).toEqual({})
    expect(edges.has('edge_2_3')).toBe(false)
    expect(edges.has('edge_3_4')).toBe(false)
    expect(edges.get('edge_2_4')).toMatchObject({ source: 'node_2', target: 'node_4', label: '' })
    expect(edges.has('edge_1_2')).toBe(true)
    expect(edges.has('edge_4_5')).toBe(true)

    store.getState().deleteStep('fantasma')
    expect(store.getState().past).toHaveLength(1)
  })

  it('reordena pasos, renumera order y recompone las aristas secuenciales', () => {
    const { store } = createTestStore()

    const ok = store
      .getState()
      .reorderSteps(['node_1', 'node_2', 'node_3', 'node_5', 'node_4'])
    expect(ok).toBe(true)
    const state = store.getState()
    expect(state.document.nodes.map((node) => [node.id, node.order])).toEqual([
      ['node_1', 0],
      ['node_2', 1],
      ['node_3', 2],
      ['node_5', 3],
      ['node_4', 4],
    ])
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.has('edge_4_5')).toBe(false)
    expect(edges.get('edge_3_5')).toMatchObject({ source: 'node_3', target: 'node_5', label: 'Sí' })
    expect(edges.get('edge_5_4')).toMatchObject({ source: 'node_5', target: 'node_4', label: '' })
    expect(edges.get('edge_3_2_no')).toMatchObject({ source: 'node_3', target: 'node_2', label: 'No' })
    expectValidDocument(state.document)
  })

  it('rechaza reordenamientos inválidos sin tocar el documento ni el historial', () => {
    const { store } = createTestStore()
    const before = store.getState().document

    expect(store.getState().reorderSteps(['node_1', 'node_2'])).toBe(false)
    expect(
      store.getState().reorderSteps(['node_1', 'node_2', 'node_3', 'node_4', 'node_4']),
    ).toBe(false)
    expect(
      store.getState().reorderSteps(['node_1', 'node_2', 'node_3', 'node_4', 'fantasma']),
    ).toBe(false)
    expect(store.getState().document).toBe(before)
    expect(store.getState().past).toHaveLength(0)

    // Mismo orden: no-op exitoso.
    expect(
      store.getState().reorderSteps(['node_1', 'node_2', 'node_3', 'node_4', 'node_5']),
    ).toBe(true)
    expect(store.getState().past).toHaveLength(0)
  })

  it('configura las ramas Sí/No de una decisión, incluyendo bucles a pasos anteriores', () => {
    const { store } = createTestStore()
    const edges = () => new Map(store.getState().document.edges.map((edge) => [edge.id, edge]))

    expect(store.getState().setDecisionBranch('node_3', 'No', 'node_1')).toBe(true)
    expect(store.getState().branches.node_3).toEqual({ no: 'node_1' })
    expect(edges().has('edge_3_2_no')).toBe(false)
    expect(edges().get('edge_3_1_no')).toMatchObject({
      source: 'node_3',
      target: 'node_1',
      label: 'No',
      sourceHandle: 'right',
      targetHandle: 'right',
    })

    expect(store.getState().setDecisionBranch('node_3', 'Sí', 'node_5')).toBe(true)
    expect(store.getState().branches.node_3).toEqual({ yes: 'node_5', no: 'node_1' })
    expect(edges().has('edge_3_4')).toBe(false)
    expect(edges().get('edge_3_5_si')).toMatchObject({
      source: 'node_3',
      target: 'node_5',
      label: 'Sí',
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })

    // Volver al siguiente paso elimina el override Sí.
    expect(store.getState().setDecisionBranch('node_3', 'Sí', 'node_4')).toBe(true)
    expect(store.getState().branches.node_3).toEqual({ no: 'node_1' })
    expect(edges().get('edge_3_4')).toMatchObject({ label: 'Sí' })

    // null elimina la rama No.
    expect(store.getState().setDecisionBranch('node_3', 'No', null)).toBe(true)
    expect(store.getState().branches.node_3).toBeUndefined()
    expect([...edges().values()].some((edge) => edge.label === 'No')).toBe(false)
    expectValidDocument(store.getState().document)
  })

  it('valida los argumentos de setDecisionBranch', () => {
    const { store } = createTestStore()

    expect(store.getState().setDecisionBranch('node_2', 'Sí', 'node_4')).toBe(false)
    expect(store.getState().setDecisionBranch('node_3', 'No', 'node_3')).toBe(false)
    expect(store.getState().setDecisionBranch('node_3', 'No', 'fantasma')).toBe(false)
    expect(store.getState().setDecisionBranch('fantasma', 'No', 'node_1')).toBe(false)

    // Mismo destino efectivo: no-op exitoso sin historial.
    expect(store.getState().setDecisionBranch('node_3', 'Sí', 'node_4')).toBe(true)
    expect(store.getState().setDecisionBranch('node_3', 'No', 'node_2')).toBe(true)
    expect(store.getState().past).toHaveLength(0)
  })

  it('cambia la dirección del diagrama y rota los puertos de las aristas', () => {
    const { store } = createTestStore()

    store.getState().setDirection('LR')
    let state = store.getState()
    expect(state.document.meta.direction).toBe('LR')
    const edges = new Map(state.document.edges.map((edge) => [edge.id, edge]))
    expect(edges.get('edge_1_2')).toMatchObject({ sourceHandle: 'right', targetHandle: 'left' })
    expect(edges.get('edge_3_2_no')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'bottom',
    })

    store.getState().setDirection('LR')
    expect(store.getState().past).toHaveLength(1)

    store.getState().setDirection('TB')
    state = store.getState()
    expect(state.document.meta.direction).toBe('TB')
    expect(
      state.document.edges.find((edge) => edge.id === 'edge_1_2'),
    ).toMatchObject({ sourceHandle: 'bottom', targetHandle: 'top' })
  })

  it('aplica temas a los metadatos y a los estilos de todos los nodos', () => {
    const { store } = createTestStore()

    expect(store.getState().setTheme('emerald-ops')).toBe(true)
    let state = store.getState()
    expect(state.document.meta.theme).toBe('emerald-ops')
    expect(state.document.nodes.find((node) => node.id === 'node_1')?.style).toEqual(
      THEMES['emerald-ops'].accent,
    )
    expect(state.document.nodes.find((node) => node.id === 'node_2')?.style).toEqual(
      THEMES['emerald-ops'].node,
    )
    expect(state.past).toHaveLength(1)

    expect(store.getState().setTheme('tema-inexistente')).toBe(false)
    expect(store.getState().setTheme('emerald-ops')).toBe(true)
    expect(store.getState().document.meta.theme).toBe('emerald-ops')
    expect(store.getState().past).toHaveLength(1)
  })

  it('actualiza el título del diagrama', () => {
    const { store } = createTestStore()

    store.getState().setTitle('Proceso de ventas')
    expect(store.getState().document.meta.title).toBe('Proceso de ventas')
    store.getState().setTitle('Proceso de ventas')
    expect(store.getState().past).toHaveLength(1)
  })

  it('implementa deshacer y rehacer restaurando documento y ramas', () => {
    const { store } = createTestStore()
    const initial = store.getState().document

    store.getState().addStep({ label: 'Paso nuevo' })
    store.getState().updateStepLabel('node_6', 'Paso renombrado')
    store.getState().setDecisionBranch('node_3', 'No', 'node_1')
    expect(store.getState().past).toHaveLength(3)

    store.getState().undo()
    expect(store.getState().branches).toEqual({ node_3: { no: 'node_2' } })
    expect(
      store.getState().document.edges.find((edge) => edge.id === 'edge_3_2_no'),
    ).toBeDefined()

    store.getState().undo()
    expect(store.getState().document.nodes.find((node) => node.id === 'node_6')?.label).toBe(
      'Paso nuevo',
    )

    store.getState().undo()
    expect(store.getState().document).toEqual(initial)
    expect(store.getState().past).toHaveLength(0)

    // Sin historial, deshacer no hace nada.
    store.getState().undo()
    expect(store.getState().document).toEqual(initial)
    expect(store.getState().future).toHaveLength(3)

    store.getState().redo()
    expect(store.getState().document.nodes.some((node) => node.id === 'node_6')).toBe(true)
    store.getState().redo()
    expect(store.getState().document.nodes.find((node) => node.id === 'node_6')?.label).toBe(
      'Paso renombrado',
    )
    store.getState().redo()
    expect(store.getState().branches).toEqual({ node_3: { no: 'node_1' } })
    expect(store.getState().future).toHaveLength(0)

    store.getState().redo()
    expect(store.getState().branches).toEqual({ node_3: { no: 'node_1' } })
  })

  it('descarta el futuro cuando se realiza una nueva acción tras deshacer', () => {
    const { store } = createTestStore()

    store.getState().addStep({ label: 'Primero' })
    store.getState().undo()
    expect(store.getState().future).toHaveLength(1)

    store.getState().setTitle('Nuevo rumbo')
    expect(store.getState().future).toHaveLength(0)
    expect(store.getState().document.nodes).toHaveLength(5)
  })

  it('limita el historial a 50 entradas', () => {
    const { store } = createTestStore()

    for (let index = 0; index < 55; index += 1) {
      store.getState().setTitle(`Título ${index}`)
    }
    expect(store.getState().past).toHaveLength(50)

    for (let index = 0; index < 50; index += 1) {
      store.getState().undo()
    }
    expect(store.getState().past).toHaveLength(0)
    expect(store.getState().document.meta.title).toBe('Título 4')
  })

  it('gestiona la selección de nodos y la limpia si el nodo desaparece', () => {
    const { store } = createTestStore()

    store.getState().selectNode('node_2')
    expect(store.getState().selectedNodeId).toBe('node_2')
    store.getState().selectNode('fantasma')
    expect(store.getState().selectedNodeId).toBe('node_2')

    store.getState().deleteStep('node_2')
    expect(store.getState().selectedNodeId).toBeNull()

    store.getState().selectNode('node_3')
    store.getState().selectNode(null)
    expect(store.getState().selectedNodeId).toBeNull()
  })

  it('importa JSON válido conservando ramas y aristas extra', () => {
    const { store } = createTestStore()
    const imported = createDemoTemplate()
    imported.meta.title = 'Importado'
    imported.edges.push({
      id: 'edge_extra',
      source: 'node_5',
      target: 'node_1',
      sourceHandle: 'right',
      targetHandle: 'right',
      label: 'Reiniciar',
      type: 'orthogonal',
    })

    const result = store.getState().importJson(JSON.stringify(imported))
    expect(result).toEqual({ ok: true, errors: [] })
    let state = store.getState()
    expect(state.document.meta.title).toBe('Importado')
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(state.extraEdges).toHaveLength(1)
    expect(state.extraEdges[0].id).toBe('edge_extra')
    expect(state.selectedNodeId).toBeNull()
    expect(state.past).toHaveLength(1)

    // Las aristas extra se mantienen al regenerar la estructura.
    store.getState().addStep({ label: 'Paso extra' })
    expect(
      store.getState().document.edges.find((edge) => edge.id === 'edge_extra'),
    ).toMatchObject({ label: 'Reiniciar' })
    state = store.getState()
    expectValidDocument(state.document)
  })

  it('auto-ajusta las alturas al importar nodos con textos largos', () => {
    const { store } = createTestStore()
    const imported = createDemoTemplate()
    const longLabel =
      'Revisar la solicitud y validar cada uno de los requisitos documentales antes de emitir la respuesta final'
    imported.nodes[0].height = 70
    imported.nodes[1].label = longLabel
    imported.nodes[1].height = getShapeDefinition('process').defaultHeight

    const result = store.getState().importJson(JSON.stringify(imported))
    expect(result).toEqual({ ok: true, errors: [] })

    const nodes = store.getState().document.nodes
    expect(nodes[0].height).toBe(70)
    expect(nodes[1].height).toBe(
      computeNodeHeight('process', longLabel, nodes[1].width),
    )
    expect(nodes[1].height).toBeGreaterThan(getShapeDefinition('process').defaultHeight)
    expectValidDocument(store.getState().document)
  })

  it('rechaza JSON inválido o que no cumple el contrato IR sin modificar el estado', () => {
    const { store } = createTestStore()
    const before = store.getState().document

    const syntaxError = store.getState().importJson('{ no es json')
    expect(syntaxError.ok).toBe(false)
    expect(syntaxError.errors[0]).toMatch(/JSON inválido/)

    const invalidDoc = store.getState().importJson(
      JSON.stringify({
        meta: { title: 'x', direction: 'ZIGZAG', theme: 'tema', version: '1.0' },
        nodes: [],
        edges: [],
      }),
    )
    expect(invalidDoc.ok).toBe(false)
    expect(invalidDoc.errors.length).toBeGreaterThan(0)

    const orphanDoc = createDemoTemplate()
    orphanDoc.edges.push({
      id: 'edge_rota',
      source: 'node_1',
      target: 'node_99',
      sourceHandle: 'bottom',
      targetHandle: 'top',
      label: '',
      type: 'orthogonal',
    })
    const orphanError = store.getState().importJson(JSON.stringify(orphanDoc))
    expect(orphanError.ok).toBe(false)
    expect(orphanError.errors.join(' ')).toMatch(/node_99/)

    expect(store.getState().document).toBe(before)
    expect(store.getState().past).toHaveLength(0)
  })

  it('exporta el documento como JSON válido y reimportable', () => {
    const source = createTestStore().store
    source.getState().addStep({ label: 'Exportado' })
    source.getState().setDecisionBranch('node_3', 'No', 'node_1')

    const json = source.getState().exportJson()
    expect(() => JSON.parse(json)).not.toThrow()

    const target = createTestStore().store
    expect(target.getState().importJson(json)).toEqual({ ok: true, errors: [] })
    expect(target.getState().document).toEqual(source.getState().document)

    const compact = source.getState().exportJson(false)
    expect(compact).not.toContain('\n')
  })

  it('carga la plantilla demo como acción reversible', () => {
    const { store } = createTestStore()
    store.getState().addStep({ label: 'Temporal' })
    store.getState().setTheme('minimal-gray')
    store.getState().selectNode('node_6')

    store.getState().loadTemplate()
    const state = store.getState()
    expect(state.document).toEqual(createDemoTemplate())
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(state.extraEdges).toEqual([])
    expect(state.selectedNodeId).toBeNull()

    store.getState().undo()
    expect(store.getState().document.nodes).toHaveLength(6)
    expect(store.getState().document.meta.theme).toBe('minimal-gray')
  })

  it('persiste automáticamente en almacenamiento y restaura al recrear el store', () => {
    const storage = new MemoryStorage()
    const { store } = createTestStore({ storage })

    store.getState().addStep({ label: 'Persistido' })
    store.getState().setTitle('Guardado')
    expect(storage.values.has(STORAGE_KEY)).toBe(true)

    const reloaded = createTestStore({ storage }).store
    const state = reloaded.getState()
    expect(state.document.meta.title).toBe('Guardado')
    expect(state.document.nodes.find((node) => node.id === 'node_6')?.label).toBe('Persistido')
    expect(state.branches).toEqual({ node_3: { no: 'node_2' } })
  })

  it('tolera almacenamiento corrupto, esquema inválido o errores de escritura', () => {
    const corrupted = new MemoryStorage()
    corrupted.setItem(STORAGE_KEY, '{roto')
    expect(createTestStore({ storage: corrupted }).store.getState().document).toEqual(
      createDemoTemplate(),
    )

    const invalid = new MemoryStorage()
    invalid.setItem(
      STORAGE_KEY,
      JSON.stringify({
        meta: { title: 'x', direction: 'ZIGZAG', theme: 'tema', version: '1.0' },
        nodes: [],
        edges: [],
      }),
    )
    expect(createTestStore({ storage: invalid }).store.getState().document).toEqual(
      createDemoTemplate(),
    )

    const failingStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('cuota agotada')
      },
    }
    const { store } = createTestStore({ storage: failingStorage })
    expect(() => store.getState().addStep({ label: 'Sin cuota' })).not.toThrow()
    expect(store.getState().document.nodes).toHaveLength(6)
  })

  it('respeta una clave de almacenamiento personalizada', () => {
    const storage = new MemoryStorage()
    const { store } = createTestStore({ storage, storageKey: 'custom.key' })
    store.getState().setTitle('Clave propia')

    expect(storage.values.has('custom.key')).toBe(true)
    expect(storage.values.has(STORAGE_KEY)).toBe(false)
  })

  it('recalcula el layout automáticamente al iniciar y tras cada cambio estructural', async () => {
    const { store, engine } = createTestStore({ autoLayout: true })

    await flushAsync()
    expect(engine.calls).toHaveLength(1)
    expect(store.getState().layoutStatus).toBe('ready')
    expect(store.getState().layout?.nodes).toHaveLength(5)
    expect(store.getState().document.nodes.find((node) => node.id === 'node_1')).toMatchObject({
      x: 100,
      y: 20,
    })

    store.getState().addStep({ label: 'Con layout' })
    await flushAsync()
    expect(engine.calls).toHaveLength(2)
    expect(store.getState().layout?.nodes).toHaveLength(6)
    expect(store.getState().document.nodes.find((node) => node.id === 'node_6')).toMatchObject({
      x: 150,
      y: 620,
    })

    store.getState().setDirection('LR')
    await flushAsync()
    expect(engine.calls).toHaveLength(3)
    expect(store.getState().layout?.direction).toBe('LR')

    // Cambiar una etiqueta no dispara layout.
    store.getState().updateStepLabel('node_6', 'Solo texto')
    await flushAsync()
    expect(engine.calls).toHaveLength(3)
  })

  it('aplica al documento las dimensiones calculadas por el layout', async () => {
    const engine: LayoutEngine = {
      id: 'grow-layout',
      async layout(document) {
        return {
          width: 400,
          height: 600,
          direction: document.meta.direction,
          durationMs: 1,
          edgeRoutes: [],
          nodes: document.nodes.map((node, index) => ({
            id: node.id,
            x: index * 10,
            y: index * 20,
            width: node.width + 48,
            height: node.height + 12,
          })),
        }
      },
    }
    const { store } = createTestStore({ engine, autoLayout: true })

    await flushAsync()
    const layout = store.getState().layout!
    for (const positioned of layout.nodes) {
      const node = store.getState().document.nodes.find((candidate) => candidate.id === positioned.id)
      expect(node).toMatchObject({
        x: positioned.x,
        y: positioned.y,
        width: positioned.width,
        height: positioned.height,
      })
    }
    expect(store.getState().document.nodes[0].width).toBe(layout.nodes[0].width)
    expect(store.getState().document.nodes[0].height).toBe(layout.nodes[0].height)
  })

  it('registra el error de layout sin romper el estado del documento', async () => {
    const failingEngine: LayoutEngine = {
      id: 'failing',
      layout: async () => {
        throw new Error('ELK no disponible')
      },
    }
    const store = createDiagramStore({
      engine: failingEngine,
      storage: null,
      autoLayout: false,
    })

    store.getState().addStep({ label: 'Paso' })
    const before = store.getState().document
    const result = await store.getState().recalculateLayout()

    expect(result).toBeNull()
    expect(store.getState().layoutStatus).toBe('error')
    expect(store.getState().layoutError).toBe('ELK no disponible')
    expect(store.getState().document).toBe(before)
  })

  it('descarta resultados obsoletos cuando se solapan dos cálculos de layout', async () => {
    const pending: Array<{
      document: DiagramDocument
      resolve: (result: LayoutResult) => void
    }> = []
    const controlledEngine: LayoutEngine = {
      id: 'controlled',
      layout: (document) =>
        new Promise<LayoutResult>((resolve) => {
          pending.push({ document, resolve })
        }),
    }
    const store = createDiagramStore({
      engine: controlledEngine,
      storage: null,
      autoLayout: false,
    })

    const firstPromise = store.getState().recalculateLayout()
    store.getState().addStep({ label: 'Nuevo' })
    const secondPromise = store.getState().recalculateLayout()

    expect(pending).toHaveLength(2)
    expect(pending[0].document.nodes).toHaveLength(5)
    expect(pending[1].document.nodes).toHaveLength(6)

    const makeResult = (document: DiagramDocument, offset: number): LayoutResult => ({
      width: 300,
      height: 300,
      direction: 'TB',
      nodes: document.nodes.map((node, index) => ({
        id: node.id,
        x: offset + index,
        y: offset + index * 10,
        width: node.width,
        height: node.height,
      })),
      edgeRoutes: [],
      durationMs: 1,
    })

    // Llega primero el cálculo más reciente y después el obsoleto.
    pending[1].resolve(makeResult(pending[1].document, 500))
    await secondPromise
    pending[0].resolve(makeResult(pending[0].document, 10))
    const staleResult = await firstPromise

    expect(staleResult).toBeNull()
    expect(store.getState().layout?.nodes).toHaveLength(6)
    expect(store.getState().layout?.nodes[0]).toMatchObject({ x: 500, y: 500 })
    expect(store.getState().layoutStatus).toBe('ready')
  })

  it('mantiene el layout tras un recálculo manual con motor realista', async () => {
    const { store, engine } = createTestStore()
    const result = await store.getState().recalculateLayout()

    expect(result).not.toBeNull()
    expect(engine.calls).toHaveLength(1)
    expect(store.getState().layout).toBe(result)
    expect(store.getState().layoutStatus).toBe('ready')
    expect(store.getState().layoutError).toBeNull()

    await vi.waitFor(() => {
      expect(store.getState().document.nodes.every((node) => node.x >= 100 && node.y >= 20)).toBe(
        true,
      )
    })
  })
})

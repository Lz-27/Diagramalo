import { describe, expect, it } from 'vitest'
import { computeNodeHeight, computeNodeWidth } from '../domain/nodeSizing.ts'
import type { DiagramDocument, DiagramNode } from '../domain/ir.ts'
import { safeValidateDiagramDocument } from '../domain/ir.ts'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import { extractFlowStructure } from '../domain/flowStructure.ts'
import { createDiagramStore } from './diagramStore.ts'

function node(
  id: string,
  order: number,
  type: DiagramNode['type'],
  label: string,
): DiagramNode {
  return { id, order, type, label, x: 0, y: order * 120, width: 180, height: 80 }
}

function loopDocument(): DiagramDocument {
  return {
    meta: { title: 'Ciclos', kind: 'flowchart', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
    nodes: [
      node('node_1', 0, 'terminator', 'Inicio'),
      node('node_2', 1, 'while_loop', 'Mas_Dato == 1'),
      node('node_3', 2, 'process', 'Leer registro'),
      node('node_4', 3, 'connector', 'A'),
      node('node_5', 4, 'terminator', 'Fin'),
    ],
    edges: [],
  }
}

function makeStore(initialDocument: DiagramDocument = loopDocument()) {
  return createDiagramStore({ initialDocument, storage: null, autoLayout: false })
}

function edgesById(document: DiagramDocument) {
  return new Map(document.edges.map((edge) => [edge.id, edge]))
}

function expectValid(document: DiagramDocument): void {
  expect(safeValidateDiagramDocument(document).success).toBe(true)
}

describe('diagramStore · estructuras repetitivas', () => {
  it('asigna etiquetas y dimensiones por defecto a los controles repetitivos', () => {
    const store = createDiagramStore({ storage: null, autoLayout: false })

    const forId = store.getState().addStep({ type: 'for_loop' })
    const whileId = store.getState().addStep({ type: 'while_loop' })
    const doWhileId = store.getState().addStep({ type: 'do_while_loop' })

    const nodes = new Map(store.getState().document.nodes.map((entry) => [entry.id, entry]))
    const forLabel = 'Item = Valor_Inicial, Valor_Final, ++'
    const forWidth = computeNodeWidth('for_loop', forLabel)
    expect(forWidth).toBeGreaterThan(200)
    expect(nodes.get(forId)).toMatchObject({
      type: 'for_loop',
      label: forLabel,
      width: forWidth,
      height: computeNodeHeight('for_loop', forLabel, forWidth),
    })
    expect(nodes.get(whileId)).toMatchObject({
      type: 'while_loop',
      label: 'Condición',
      width: 180,
      height: 80,
    })
    expect(nodes.get(doWhileId)).toMatchObject({
      type: 'do_while_loop',
      label: 'Condición',
      width: 180,
      height: 80,
    })
    expect(extractFlowStructure(store.getState().document).extraEdges).toEqual([])
  })

  it('conecta un MIENTRAS con su conector y deriva retorno, Sí y No', () => {
    const store = makeStore()

    expect(store.getState().setLoopConnector('node_2', 'node_4')).toBe(true)
    const state = store.getState()
    expect(state.loops).toEqual({ node_2: { connector: 'node_4' } })

    const edges = edgesById(state.document)
    expect(edges.get('edge_2_3')).toMatchObject({ label: 'Sí' })
    expect(edges.get('edge_4_2_retorno')).toMatchObject({
      source: 'node_4',
      target: 'node_2',
      label: '',
      sourceHandle: 'left',
      targetHandle: 'left',
    })
    expect(edges.get('edge_4_5_no')).toMatchObject({ label: 'No' })
    expect(extractFlowStructure(state.document)).toMatchObject({
      loops: { node_2: { connector: 'node_4' } },
      extraEdges: [],
    })
    expectValid(state.document)

    expect(store.getState().setLoopConnector('node_2', null)).toBe(true)
    expect(store.getState().loops).toEqual({})
    expect(edgesById(store.getState().document).has('edge_4_2_retorno')).toBe(false)
    expect(edgesById(store.getState().document).has('edge_4_5_no')).toBe(false)
    expectValid(store.getState().document)
  })

  it('orienta el retorno horizontal en LR para los ciclos', () => {
    const store = makeStore()
    store.getState().setLoopConnector('node_2', 'node_4')

    store.getState().setDirection('LR')

    expect(edgesById(store.getState().document).get('edge_4_2_retorno')).toMatchObject({
      sourceHandle: 'top',
      targetHandle: 'top',
    })
    expect(edgesById(store.getState().document).get('edge_2_3')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'left',
      label: 'Sí',
    })
  })

  it('rechaza destinos que no sean conectores o controles repetitivos', () => {
    const store = makeStore()

    expect(store.getState().setLoopConnector('node_1', 'node_4')).toBe(false)
    expect(store.getState().setLoopConnector('node_2', 'node_3')).toBe(false)
    expect(store.getState().setLoopConnector('node_2', 'node_2')).toBe(false)
    expect(store.getState().setLoopConnector('node_2', 'fantasma')).toBe(false)
    expect(store.getState().setLoopConnector('node_2', 'node_4')).toBe(true)
    expect(store.getState().setLoopConnector('node_2', 'node_4')).toBe(true)
    expect(store.getState().loops).toEqual({ node_2: { connector: 'node_4' } })
  })

  it('limpia el ciclo si cambia el tipo del control o del conector o si se elimina', () => {
    const store = makeStore()
    store.getState().setLoopConnector('node_2', 'node_4')

    store.getState().updateStepType('node_4', 'process')
    expect(store.getState().loops).toEqual({})
    expect(edgesById(store.getState().document).has('edge_4_2_retorno')).toBe(false)
    expectValid(store.getState().document)

    store.getState().updateStepType('node_4', 'connector')
    store.getState().setLoopConnector('node_2', 'node_4')
    store.getState().updateStepType('node_2', 'process')
    expect(store.getState().loops).toEqual({})
    expectValid(store.getState().document)

    store.getState().updateStepType('node_2', 'do_while_loop')
    store.getState().setLoopConnector('node_2', 'node_4')
    store.getState().deleteStep('node_4')
    expect(store.getState().loops).toEqual({})
    expect(store.getState().document.edges.some((edge) => edge.id.endsWith('_retorno'))).toBe(
      false,
    )
    expectValid(store.getState().document)
  })

  it('conserva el conector del ciclo en duplicados, historial e importación JSON', () => {
    const store = makeStore()
    store.getState().setLoopConnector('node_2', 'node_4')

    store.getState().undo()
    expect(store.getState().loops).toEqual({})
    store.getState().redo()
    expect(store.getState().loops).toEqual({ node_2: { connector: 'node_4' } })

    const exported = store.getState().exportJson(false)
    const imported = makeStore(createDemoTemplate())
    const result = imported.getState().importJson(exported)
    expect(result).toEqual({ ok: true, errors: [] })
    expect(imported.getState().loops).toEqual({ node_2: { connector: 'node_4' } })

    const duplicateId = store.getState().duplicateStep('node_2')
    expect(duplicateId).not.toBeNull()
    expect(store.getState().loops[duplicateId ?? '']).toEqual({ connector: 'node_4' })
    expectValid(store.getState().document)
  })
})

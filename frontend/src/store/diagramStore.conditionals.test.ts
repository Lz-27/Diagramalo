import { describe, expect, it } from 'vitest'
import type { DiagramDocument, DiagramNode } from '../domain/ir.ts'
import { safeValidateDiagramDocument } from '../domain/ir.ts'
import { extractFlowStructure } from '../domain/flowStructure.ts'
import { createDiagramStore } from './diagramStore.ts'

function node(
  id: string,
  order: number,
  type: DiagramNode['type'],
  label: string,
): DiagramNode {
  return { id, order, type, label, x: 0, y: order * 140, width: 200, height: 80 }
}

function switchDocument(): DiagramDocument {
  return {
    meta: { title: 'SEGÚN', kind: 'flowchart', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
    nodes: [
      node('node_1', 0, 'terminator', 'Inicio'),
      node('node_2', 1, 'switch', 'Opción =='),
      node('node_3', 2, 'process', 'Modo = 1'),
      node('node_4', 3, 'process', 'Modo = 2'),
      node('node_5', 4, 'process', 'Modo = 3'),
      node('node_6', 5, 'connector', 'C'),
      node('node_7', 6, 'terminator', 'Fin'),
    ],
    edges: [],
  }
}

function decisionDocument(): DiagramDocument {
  return {
    meta: { title: 'Decisión', kind: 'flowchart', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
    nodes: [
      node('node_1', 0, 'terminator', 'Inicio'),
      node('node_2', 1, 'decision', '¿Cumple?'),
      node('node_3', 2, 'process', 'Cumple'),
      node('node_4', 3, 'process', 'No cumple'),
      node('node_5', 4, 'connector', 'C'),
      node('node_6', 5, 'terminator', 'Fin'),
    ],
    edges: [],
  }
}

function makeStore(initialDocument: DiagramDocument) {
  return createDiagramStore({ initialDocument, storage: null, autoLayout: false })
}

function edgesById(document: DiagramDocument) {
  return new Map(document.edges.map((edge) => [edge.id, edge]))
}

function expectValid(document: DiagramDocument): void {
  expect(safeValidateDiagramDocument(document).success).toBe(true)
}

describe('diagramStore · estructuras condicionales', () => {
  it('crea SEGÚN con etiqueta, tamaño y opciones por defecto', () => {
    const store = createDiagramStore({ storage: null, autoLayout: false })
    const id = store.getState().addStep({ type: 'switch' })
    const created = store.getState().document.nodes.find((entry) => entry.id === id)

    expect(created).toMatchObject({
      type: 'switch',
      label: 'Opción ==',
      width: 280,
      height: 140,
    })
    expect(store.getState().switches[id]?.options.map((option) => option.label)).toEqual([
      'Opción 1',
      'Opción 2',
      'Opción 3',
    ])
    const connectorId = store.getState().switches[id]?.connector
    const connector = store.getState().document.nodes.find((node) => node.id === connectorId)
    expect(connector).toMatchObject({
      id: connectorId,
      type: 'connector',
      label: '',
      width: 52,
      height: 52,
    })
    const switchEdges = store
      .getState()
      .document.edges.filter((edge) => edge.source === id)
    expect(switchEdges.map((edge) => edge.id)).toEqual([
      `edge_${id.slice(5)}_${connectorId?.slice(5)}_op1`,
      `edge_${id.slice(5)}_${connectorId?.slice(5)}_op2`,
      `edge_${id.slice(5)}_${connectorId?.slice(5)}_op3`,
    ])
    expect(switchEdges.every((edge) => edge.target === connectorId)).toBe(true)
    expect(switchEdges.map((edge) => edge.label)).toEqual([
      'Opción 1',
      'Opción 2',
      'Opción 3',
    ])
    expectValid(store.getState().document)
  })

  it('inserta conector de convergencia inmediatamente después de un SEGÚN intermedio', () => {
    const store = createDiagramStore({ storage: null, autoLayout: false })
    const id = store.getState().addStep({ type: 'switch', afterNodeId: 'node_2' })
    const ordered = [...store.getState().document.nodes].sort((a, b) => a.order - b.order)
    expect(ordered.map((node) => node.id)).toEqual([
      'node_1',
      'node_2',
      id,
      store.getState().switches[id]?.connector,
      'node_3',
      'node_4',
      'node_5',
    ])
    const connectorNode = ordered.find(
      (node) => node.id === store.getState().switches[id]?.connector,
    )!
    expect(connectorNode.type).toBe('connector')
    expect(connectorNode.order).toBe(ordered.find((node) => node.id === id)!.order + 1)
    // El conector hereda la continuidad del paso que estaba debajo del SEGÚN.
    expect(
      store.getState().document.edges.find(
        (edge) => edge.source === connectorNode.id && edge.target === 'node_3',
      ),
    ).toMatchObject({ label: '' })
    expectValid(store.getState().document)

    const converted = createDiagramStore({ storage: null, autoLayout: false })
    converted.getState().updateStepType('node_3', 'switch')
    const convertedOrder = [...converted.getState().document.nodes]
      .sort((a, b) => a.order - b.order)
      .map((node) => node.id)
    const convertedConnector = converted.getState().switches.node_3?.connector
    expect(convertedOrder).toEqual([
      'node_1',
      'node_2',
      'node_3',
      convertedConnector,
      'node_4',
      'node_5',
    ])
    expect(
      converted.getState().document.nodes.find((node) => node.id === convertedConnector),
    ).toMatchObject({ type: 'connector', label: '', width: 52, height: 52 })
    expectValid(converted.getState().document)
  })

  it('modela SEGÚN con opciones destino y convergencia obligatoria al conector', () => {
    const store = makeStore(switchDocument())

    expect(store.getState().setSwitchConnector('node_2', 'node_6')).toBe(true)
    expect(store.getState().setSwitchOption('node_2', 0, { label: '"1"', target: 'node_3' })).toBe(
      true,
    )
    expect(store.getState().setSwitchOption('node_2', 1, { label: '"2"', target: 'node_4' })).toBe(
      true,
    )
    expect(store.getState().setSwitchOption('node_2', 2, { label: '"3"', target: 'node_5' })).toBe(
      true,
    )
    expect(store.getState().switches).toEqual({
      node_2: {
        connector: 'node_6',
        options: [
          { label: '"1"', target: 'node_3' },
          { label: '"2"', target: 'node_4' },
          { label: '"3"', target: 'node_5' },
        ],
      },
    })

    const edges = edgesById(store.getState().document)
    expect(edges.get('edge_2_3_op1')).toMatchObject({
      source: 'node_2',
      target: 'node_3',
      label: '"1"',
    })
    expect(edges.get('edge_2_4_op2')).toMatchObject({ label: '"2"' })
    expect(edges.get('edge_2_5_op3')).toMatchObject({ label: '"3"' })
    expect(edges.get('edge_3_6')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'left',
    })
    expect(edges.get('edge_4_6')).toMatchObject({ targetHandle: 'top' })
    expect(edges.get('edge_5_6')).toMatchObject({ targetHandle: 'right' })
    expect(edges.get('edge_6_7')).toMatchObject({
      source: 'node_6',
      target: 'node_7',
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })
    expect(extractFlowStructure(store.getState().document)).toMatchObject({
      branches: {},
      switches: {
        node_2: {
          connector: 'node_6',
          options: [
            { label: '"1"', target: 'node_3' },
            { label: '"2"', target: 'node_4' },
            { label: '"3"', target: 'node_5' },
          ],
        },
      },
      extraEdges: [],
    })
    expectValid(store.getState().document)
  })

  it('agrega y quita opciones de SEGÚN conservando el conector', () => {
    const store = makeStore(switchDocument())
    store.getState().setSwitchConnector('node_2', 'node_6')

    expect(store.getState().addSwitchOption('node_2')).toBe(true)
    expect(store.getState().switches.node_2?.options).toHaveLength(4)
    expect(store.getState().switches.node_2?.options[3]).toEqual({ label: 'Opción 4' })
    expect(
      store.getState().document.nodes.find((node) => node.id === 'node_2')?.width,
    ).toBe(336)

    expect(store.getState().removeSwitchOption('node_2', 3)).toBe(true)
    expect(store.getState().switches.node_2?.options).toHaveLength(3)
    expect(store.getState().switches.node_2?.connector).toBe('node_6')
    expect(
      store.getState().document.nodes.find((node) => node.id === 'node_2')?.width,
    ).toBe(280)

    expect(store.getState().removeSwitchOption('node_2', 0)).toBe(true)
    expect(store.getState().removeSwitchOption('node_2', 0)).toBe(true)
    expect(store.getState().removeSwitchOption('node_2', 0)).toBe(false)
    expect(store.getState().switches.node_2?.options).toHaveLength(1)
  })

  it('valida conectores, opciones y nodos de SEGÚN', () => {
    const store = makeStore(switchDocument())

    expect(store.getState().setSwitchConnector('node_3', 'node_6')).toBe(false)
    expect(store.getState().setSwitchConnector('node_2', 'node_3')).toBe(false)
    expect(store.getState().setSwitchConnector('node_2', 'node_2')).toBe(false)
    expect(store.getState().setSwitchConnector('node_2', 'fantasma')).toBe(false)
    expect(store.getState().setSwitchOption('node_2', 9, { label: 'x' })).toBe(false)
    expect(store.getState().setSwitchOption('node_2', 0, { target: 'node_2' })).toBe(false)
    expect(store.getState().setSwitchOption('node_2', 0, { target: 'fantasma' })).toBe(false)
    expect(store.getState().setSwitchOption('node_3', 0, { label: 'x' })).toBe(false)
    expect(store.getState().addSwitchOption('node_3')).toBe(false)
    expect(store.getState().removeSwitchOption('node_2', -1)).toBe(false)

    // La edición conserva espacios mientras se escribe, pero la arista usa la etiqueta recortada.
    expect(store.getState().setSwitchOption('node_2', 0, { label: 'Caso uno ' })).toBe(true)
    expect(store.getState().switches.node_2?.options[0].label).toBe('Caso uno ')
    expect(store.getState().setSwitchConnector('node_2', 'node_6')).toBe(true)
    expect(store.getState().setSwitchOption('node_2', 0, { target: 'node_3' })).toBe(true)
    expect(
      store.getState().document.edges.find((edge) => edge.id === 'edge_2_3_op1')?.label,
    ).toBe('Caso uno')
    expect(
      store.getState().document.edges.find((edge) => edge.id === 'edge_2_6_op2')?.label,
    ).toBe('Opción 2')
  })

  it('modela una decisión con ramas Sí/No y conector de convergencia', () => {
    const store = makeStore(decisionDocument())

    expect(store.getState().setDecisionConnector('node_2', 'node_5')).toBe(true)
    expect(store.getState().setDecisionBranch('node_2', 'Sí', 'node_4')).toBe(true)
    expect(store.getState().setDecisionBranch('node_2', 'No', 'node_3')).toBe(true)
    expect(store.getState().branches).toEqual({
      node_2: { connector: 'node_5', yes: 'node_4', no: 'node_3' },
    })

    const edges = edgesById(store.getState().document)
    expect(edges.get('edge_2_4_si')).toMatchObject({
      label: 'Sí',
      sourceHandle: 'left',
      targetHandle: 'top',
    })
    expect(edges.get('edge_2_3_no')).toMatchObject({
      label: 'No',
      sourceHandle: 'right',
      targetHandle: 'top',
    })
    expect(edges.get('edge_4_5')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'left',
    })
    expect(edges.get('edge_3_5')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'right',
    })
    expect(edges.get('edge_5_6')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })
    expect(extractFlowStructure(store.getState().document).branches).toEqual({
      node_2: { connector: 'node_5', yes: 'node_4', no: 'node_3' },
    })
    expectValid(store.getState().document)

    // Cambiar un destino conserva el conector de convergencia.
    expect(store.getState().setDecisionBranch('node_2', 'No', 'node_4')).toBe(true)
    expect(store.getState().branches).toEqual({
      node_2: { connector: 'node_5', yes: 'node_4', no: 'node_4' },
    })
    expect(store.getState().setDecisionConnector('node_2', null)).toBe(true)
    expect(store.getState().branches).toEqual({
      node_2: { yes: 'node_4', no: 'node_4' },
    })
    expect(store.getState().setDecisionConnector('node_3', 'node_5')).toBe(false)
    expect(store.getState().setDecisionConnector('node_2', 'node_4')).toBe(false)
  })

  it('limpia conectores y referencias al eliminar nodos o cambiar su tipo', () => {
    const store = makeStore(decisionDocument())
    store.getState().setDecisionConnector('node_2', 'node_5')
    store.getState().setDecisionBranch('node_2', 'Sí', 'node_4')
    store.getState().setDecisionBranch('node_2', 'No', 'node_3')

    store.getState().deleteStep('node_5')
    expect(store.getState().branches).toEqual({
      node_2: { yes: 'node_4', no: 'node_3' },
    })
    expectValid(store.getState().document)

    store.getState().deleteStep('node_3')
    expect(store.getState().branches).toEqual({ node_2: { yes: 'node_4' } })
    expectValid(store.getState().document)

    const switchStore = makeStore(switchDocument())
    switchStore.getState().setSwitchConnector('node_2', 'node_6')
    switchStore.getState().setSwitchOption('node_2', 0, { target: 'node_3' })
    switchStore.getState().deleteStep('node_3')
    expect(switchStore.getState().switches).toEqual({
      node_2: {
        connector: 'node_6',
        options: [
          { label: 'Opción 1' },
          { label: 'Opción 2' },
          { label: 'Opción 3' },
        ],
      },
    })
    switchStore.getState().updateStepType('node_6', 'process')
    expect(switchStore.getState().switches).toEqual({
      node_2: {
        options: [
          { label: 'Opción 1' },
          { label: 'Opción 2' },
          { label: 'Opción 3' },
        ],
      },
    })
  })

  it('conserva opciones de SEGÚN en duplicados, historial e importación JSON', () => {
    const store = makeStore(switchDocument())
    store.getState().setSwitchConnector('node_2', 'node_6')
    store.getState().setSwitchOption('node_2', 0, { label: '1', target: 'node_3' })

    const duplicateId = store.getState().duplicateStep('node_2')
    expect(duplicateId).not.toBeNull()
    expect(store.getState().switches[duplicateId ?? '']).toEqual({
      connector: 'node_6',
      options: [
        { label: '1', target: 'node_3' },
        { label: 'Opción 2' },
        { label: 'Opción 3' },
      ],
    })

    // Se restaura un documento limpio para probar historial e importación.
    const origin = makeStore(switchDocument())
    origin.getState().setSwitchConnector('node_2', 'node_6')
    origin.getState().setSwitchOption('node_2', 0, { label: '1', target: 'node_3' })
    origin.getState().undo()
    expect(origin.getState().switches).toEqual({
      node_2: {
        connector: 'node_6',
        options: [
          { label: 'Opción 1' },
          { label: 'Opción 2' },
          { label: 'Opción 3' },
        ],
      },
    })
    origin.getState().redo()
    expect(origin.getState().switches).toEqual({
      node_2: {
        connector: 'node_6',
        options: [
          { label: '1', target: 'node_3' },
          { label: 'Opción 2' },
          { label: 'Opción 3' },
        ],
      },
    })

    const exported = origin.getState().exportJson(false)
    const imported = makeStore(switchDocument())
    expect(imported.getState().importJson(exported)).toEqual({ ok: true, errors: [] })
    expect(imported.getState().switches).toEqual(origin.getState().switches)
    expectValid(imported.getState().document)
  })

  it('repara un SEGÚN antiguo sin conector insertando la convergencia tras sus ramas', () => {
    const legacy: DiagramDocument = {
      meta: { title: 'Legacy', kind: 'flowchart', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
      nodes: [
        node('node_1', 0, 'terminator', 'Inicio'),
        node('node_2', 1, 'switch', 'Grupo =='),
        node('node_3', 2, 'process', 'Paso 6'),
        node('node_4', 3, 'process', 'Paso 7'),
        node('node_5', 4, 'process', 'Paso 8'),
        node('node_6', 5, 'terminator', 'Fin'),
      ],
      edges: [
        { id: 'edge_1_2', source: 'node_1', target: 'node_2', sourceHandle: 'bottom', targetHandle: 'top', label: '', type: 'orthogonal' },
        { id: 'edge_2_3_op1', source: 'node_2', target: 'node_3', sourceHandle: 'bottom', targetHandle: 'top', label: 'A', type: 'orthogonal' },
        { id: 'edge_2_4_op2', source: 'node_2', target: 'node_4', sourceHandle: 'bottom', targetHandle: 'top', label: 'B', type: 'orthogonal' },
        { id: 'edge_2_5_op3', source: 'node_2', target: 'node_5', sourceHandle: 'bottom', targetHandle: 'top', label: 'C', type: 'orthogonal' },
        { id: 'edge_3_4', source: 'node_3', target: 'node_4', sourceHandle: 'bottom', targetHandle: 'top', label: '', type: 'orthogonal' },
        { id: 'edge_4_5', source: 'node_4', target: 'node_5', sourceHandle: 'bottom', targetHandle: 'top', label: '', type: 'orthogonal' },
        { id: 'edge_5_6', source: 'node_5', target: 'node_6', sourceHandle: 'bottom', targetHandle: 'top', label: '', type: 'orthogonal' },
      ],
    }

    const store = makeStore(legacy)
    const connectorId = store.getState().switches.node_2?.connector
    expect(connectorId).toBe('node_7')
    const orderedIds = [...store.getState().document.nodes]
      .sort((a, b) => a.order - b.order)
      .map((candidate) => candidate.id)
    expect(orderedIds).toEqual([
      'node_1',
      'node_2',
      'node_3',
      'node_4',
      'node_5',
      'node_7',
      'node_6',
    ])
    const repairedEdges = edgesById(store.getState().document)
    expect(repairedEdges.get('edge_3_7')).toMatchObject({ source: 'node_3', target: 'node_7' })
    expect(repairedEdges.get('edge_4_7')).toMatchObject({ source: 'node_4', target: 'node_7' })
    expect(repairedEdges.get('edge_5_7')).toMatchObject({ source: 'node_5', target: 'node_7' })
    expect(repairedEdges.get('edge_7_6')).toMatchObject({ source: 'node_7', target: 'node_6' })
    expectValid(store.getState().document)

    const imported = createDiagramStore({ storage: null, autoLayout: false })
    expect(imported.getState().importJson(JSON.stringify(legacy))).toEqual({
      ok: true,
      errors: [],
    })
    expect(imported.getState().switches.node_2?.connector).toBe('node_7')
    expectValid(imported.getState().document)
  })

  it('reubica el conector automático al asignar o limpiar destinos de opciones', () => {
    const store = createDiagramStore({ storage: null, autoLayout: false })
    const switchId = store.getState().addStep({ type: 'switch' })
    const connectorId = store.getState().switches[switchId]?.connector
    const stepId = store.getState().addStep({ label: 'Paso rama' })
    expect(connectorId).toBeDefined()
    expect(connectorId).not.toBe(stepId)

    const orderedIds = () =>
      [...store.getState().document.nodes]
        .sort((a, b) => a.order - b.order)
        .map((candidate) => candidate.id)

    expect(orderedIds().indexOf(connectorId!)).toBeLessThan(orderedIds().indexOf(stepId))
    expect(store.getState().setSwitchOption(switchId, 0, { target: stepId })).toBe(true)
    expect(orderedIds().indexOf(connectorId!)).toBeGreaterThan(orderedIds().indexOf(stepId))

    const branchEdges = store.getState().document.edges
    expect(
      branchEdges.find(
        (edge) => edge.source === switchId && edge.target === stepId && edge.label === 'Opción 1',
      ),
    ).toBeDefined()
    expect(
      branchEdges.find((edge) => edge.source === stepId && edge.target === connectorId),
    ).toBeDefined()
    expect(extractFlowStructure(store.getState().document).switches?.[switchId]?.connector).toBe(
      connectorId,
    )
    expectValid(store.getState().document)

    expect(store.getState().setSwitchOption(switchId, 0, { target: null })).toBe(true)
    expect(orderedIds().indexOf(connectorId!)).toBe(orderedIds().indexOf(switchId) + 1)
    expect(extractFlowStructure(store.getState().document).switches?.[switchId]).toMatchObject({
      connector: connectorId,
    })
    expectValid(store.getState().document)
  })
})

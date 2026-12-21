import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from './demoTemplate.ts'
import {
  extractFlowStructure,
  normalizeDocumentOrders,
  regenerateEdges,
  rebuildDocumentEdges,
  sortNodesByOrder,
  withNormalizedOrders,
  type FlowStructure,
} from './flowStructure.ts'
import type { DiagramDocument, DiagramEdge } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'

function edgesById(edges: readonly DiagramEdge[]): Map<string, DiagramEdge> {
  return new Map(edges.map((edge) => [edge.id, edge]))
}

describe('flowStructure.ts', () => {
  it('extrae las ramas de decisión y la espina secuencial del flujo demo', () => {
    const structure = extractFlowStructure(createDemoTemplate())

    expect(structure.branches).toEqual({ node_3: { no: 'node_2' } })
    expect(structure.extraEdges).toEqual([])
  })

  it('regenera las mismas aristas que la plantilla demo', () => {
    const demo = createDemoTemplate()
    const structure = extractFlowStructure(demo)
    const rebuilt = rebuildDocumentEdges(demo, structure)

    expect(edgesById(rebuilt.edges)).toEqual(edgesById(demo.edges))
    expect(rebuilt).toEqual({
      ...demo,
      edges: rebuilt.edges,
    })
  })

  it('orienta los puertos según la dirección TB o LR y trata los retornos como bucles', () => {
    const demo = createDemoTemplate()
    const structure = extractFlowStructure(demo)

    const horizontal = rebuildDocumentEdges(demo, structure, 'LR')
    const horizontalEdges = edgesById(horizontal.edges)

    expect(horizontal.meta.direction).toBe('LR')
    expect(horizontalEdges.get('edge_1_2')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'left',
    })
    expect(horizontalEdges.get('edge_3_4')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'left',
    })
    expect(horizontalEdges.get('edge_3_2_no')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'bottom',
    })

    const vertical = rebuildDocumentEdges(horizontal, structure, 'TB')
    const verticalEdges = edgesById(vertical.edges)
    expect(verticalEdges.get('edge_1_2')).toMatchObject({
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })
    expect(verticalEdges.get('edge_3_2_no')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'right',
    })
  })

  it('redirige la rama Sí a otro paso y elimina la arista por defecto de la decisión', () => {
    const demo = createDemoTemplate()
    const structure: FlowStructure = {
      branches: { node_3: { yes: 'node_5', no: 'node_2' } },
      extraEdges: [],
    }

    const rebuilt = rebuildDocumentEdges(demo, structure)
    const routes = edgesById(rebuilt.edges)

    expect(routes.has('edge_3_4')).toBe(false)
    expect(routes.get('edge_3_5_si')).toMatchObject({
      source: 'node_3',
      target: 'node_5',
      label: 'Sí',
      sourceHandle: 'bottom',
      targetHandle: 'top',
    })
    // El resto de la espina secuencial se mantiene.
    expect(routes.has('edge_4_5')).toBe(true)
    expect(routes.get('edge_3_2_no')?.label).toBe('No')
  })

  it('trata como bucle una rama que apunta a un paso posterior cuando el destino es anterior', () => {
    const demo = createDemoTemplate()
    const structure: FlowStructure = {
      branches: { node_3: { no: 'node_1' } },
      extraEdges: [],
    }

    const rebuilt = rebuildDocumentEdges(demo, structure)
    const noEdge = edgesById(rebuilt.edges).get('edge_3_1_no')

    expect(noEdge).toMatchObject({
      source: 'node_3',
      target: 'node_1',
      label: 'No',
      sourceHandle: 'right',
      targetHandle: 'right',
    })
  })

  it('ignora ramas hacia nodos inexistentes o hacia la propia decisión', () => {
    const demo = createDemoTemplate()
    const structure: FlowStructure = {
      branches: { node_3: { yes: 'node_3', no: 'fantasma' } },
      extraEdges: [],
    }

    const rebuilt = rebuildDocumentEdges(demo, structure)
    const routes = edgesById(rebuilt.edges)

    expect(routes.get('edge_3_4')).toMatchObject({ label: 'Sí' })
    expect([...routes.values()].some((edge) => edge.label === 'No')).toBe(false)
  })

  it('genera la rama Sí por defecto hacia el siguiente paso en una decisión sin estructura previa', () => {
    const [startNode, decision, endNode] = sortNodesByOrder(createDemoTemplate().nodes).filter(
      (node) => node.id !== 'node_2' && node.id !== 'node_4',
    )
    const edges = regenerateEdges([startNode, decision, endNode], {}, [], 'TB')

    expect(edges).toHaveLength(2)
    const decisionEdge = edges.find((edge) => edge.source === decision.id)
    expect(decisionEdge).toMatchObject({
      id: 'edge_3_5',
      target: endNode.id,
      label: 'Sí',
    })
  })

  it('conserva aristas extra válidas y descarta las que tienen extremos inexistentes o duplicados', () => {
    const demo = createDemoTemplate()
    const extraEdge: DiagramEdge = {
      id: 'edge_vuelta',
      source: 'node_5',
      target: 'node_1',
      sourceHandle: 'right',
      targetHandle: 'right',
      label: 'Reiniciar',
      type: 'orthogonal',
    }
    const orphanEdge: DiagramEdge = {
      id: 'edge_huerfana',
      source: 'node_5',
      target: 'node_99',
      sourceHandle: 'bottom',
      targetHandle: 'top',
      label: '',
      type: 'orthogonal',
    }

    // Documento no validable por el esquema: sirve para comprobar la tolerancia del extractor.
    const document = {
      ...demo,
      edges: [...demo.edges, extraEdge, orphanEdge, { ...extraEdge, id: 'edge_vuelta_duplicada' }],
    } as DiagramDocument

    const structure = extractFlowStructure(document)
    expect(structure.extraEdges).toEqual([extraEdge])
    expect(structure.branches).toEqual({ node_3: { no: 'node_2' } })

    const rebuilt = rebuildDocumentEdges(document, structure)
    const routes = edgesById(rebuilt.edges)
    expect(routes.get('edge_vuelta')).toMatchObject({
      source: 'node_5',
      target: 'node_1',
      label: 'Reiniciar',
      sourceHandle: 'right',
      targetHandle: 'right',
    })
    expect(routes.has('edge_huerfana')).toBe(false)
    expect(routes.has('edge_vuelta_duplicada')).toBe(false)
  })

  it('descarta aristas extra cuyo extremo desaparece y resuelve colisiones de id', () => {
    const demo = createDemoTemplate()
    const structure: FlowStructure = {
      branches: {},
      extraEdges: [
        {
          id: 'edge_1_2',
          source: 'node_1',
          target: 'node_2',
          sourceHandle: 'bottom',
          targetHandle: 'top',
          label: 'Atajo',
          type: 'orthogonal',
        },
        {
          id: 'edge_5_1',
          source: 'node_5',
          target: 'node_1',
          sourceHandle: 'bottom',
          targetHandle: 'top',
          label: 'Volver',
          type: 'orthogonal',
        },
      ],
    }

    const rebuilt = rebuildDocumentEdges(demo, structure)
    const routes = edgesById(rebuilt.edges)
    expect(routes.get('edge_1_2')?.label).toBe('')
    expect(routes.get('edge_1_2-2')?.label).toBe('Atajo')
    expect(routes.has('edge_5_1')).toBe(true)

    // Al eliminar node_5, la arista extra asociada deja de generarse.
    const withoutNode5 = {
      ...demo,
      nodes: demo.nodes.filter((node) => node.id !== 'node_5'),
    }
    const rebuiltWithoutNode5 = rebuildDocumentEdges(withoutNode5, structure)
    expect(rebuiltWithoutNode5.edges.some((edge) => edge.id === 'edge_5_1')).toBe(false)
  })

  it('normaliza el orden de los nodos de forma secuencial y estable', () => {
    const demo = createDemoTemplate()
    const shuffled = [...demo.nodes].reverse()
    const sorted = sortNodesByOrder(shuffled)

    expect(sorted.map((node) => node.id)).toEqual([
      'node_1',
      'node_2',
      'node_3',
      'node_4',
      'node_5',
    ])

    const normalized = withNormalizedOrders(sorted.map((node, index) => ({ ...node, order: index + 4 })))
    expect(normalized.map((node) => node.order)).toEqual([0, 1, 2, 3, 4])

    const messy = diagramDocumentSchema.parse({ ...demo, nodes: shuffled })
    const normalizedDocument = normalizeDocumentOrders(messy)
    expect(normalizedDocument.nodes.map((node) => [node.id, node.order])).toEqual([
      ['node_1', 0],
      ['node_2', 1],
      ['node_3', 2],
      ['node_4', 3],
      ['node_5', 4],
    ])

    // Un documento ya normalizado se devuelve sin crear una copia nueva.
    expect(normalizeDocumentOrders(demo)).toBe(demo)
  })
})

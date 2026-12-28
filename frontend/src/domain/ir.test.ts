import { describe, expect, it } from 'vitest'
import {
  formatValidationIssues,
  safeValidateDiagramDocument,
  validateDiagramDocument,
} from './ir.ts'
import { SHAPE_TYPES } from './shapeRegistry.ts'

function validPayload() {
  return {
    meta: {
      title: 'Flujo de prueba',
      direction: 'TB',
      theme: 'corporate-blue',
      version: '1.0',
    },
    nodes: [
      {
        id: 'node_1',
        order: 0,
        type: 'terminator',
        label: 'Inicio',
        x: 200,
        y: 40,
        width: 160,
        height: 56,
        style: {
          fill: '#4472C4',
          stroke: '#2F5597',
          textColor: '#FFFFFF',
        },
      },
      {
        id: 'node_2',
        order: 1,
        type: 'process',
        label: 'Procesar',
        x: 190,
        y: 136,
        width: 180,
        height: 64,
      },
    ],
    edges: [
      {
        id: 'edge_1_2',
        source: 'node_1',
        target: 'node_2',
        sourceHandle: 'bottom',
        targetHandle: 'top',
        label: '',
        type: 'orthogonal',
      },
    ],
  }
}

describe('ir.ts', () => {
  it('valida un documento correcto y conserva el contrato camelCase', () => {
    const document = validateDiagramDocument(validPayload())

    expect(document.nodes[0].style?.textColor).toBe('#FFFFFF')
    expect(document.edges[0].sourceHandle).toBe('bottom')
    expect(document.nodes).toHaveLength(2)
  })

  it('incorpora kind flowchart por defecto y rechaza tipos desconocidos', () => {
    const legacy = validateDiagramDocument(validPayload())
    expect(legacy.meta.kind).toBe('flowchart')

    const explicit = validateDiagramDocument({
      ...validPayload(),
      meta: { ...validPayload().meta, kind: 'flowchart' },
    })
    expect(explicit.meta.kind).toBe('flowchart')

    const invalid = safeValidateDiagramDocument({
      ...validPayload(),
      meta: { ...validPayload().meta, kind: 'uml-class' },
    })
    expect(invalid.success).toBe(false)
  })

  it('aplica valores por defecto en metadatos, nodos y aristas', () => {
    const document = validateDiagramDocument({
      meta: { title: 'Mínimo' },
      nodes: [
        {
          id: 'node_1',
          order: 0,
          type: 'process',
          x: 0,
          y: 0,
          width: 100,
          height: 50,
        },
      ],
      edges: [],
    })

    expect(document.meta.direction).toBe('TB')
    expect(document.meta.theme).toBe('corporate-blue')
    expect(document.meta.version).toBe('1.0')
    expect(document.nodes[0].label).toBe('')
  })

  it('acepta las 32 figuras del catálogo', () => {
    for (const type of SHAPE_TYPES) {
      const payload = validPayload()
      payload.nodes[1].type = type

      expect(safeValidateDiagramDocument(payload).success).toBe(true)
    }
  })

  it('rechaza tipos de figura desconocidos', () => {
    const payload = validPayload()
    Object.assign(payload.nodes[0], { type: 'hexagon_of_doom' })

    expect(safeValidateDiagramDocument(payload).success).toBe(false)
  })

  it.each([
    ['width', 0],
    ['width', -10],
    ['height', 0],
    ['height', -5],
    ['order', -1],
    ['order', 1.5],
  ])('rechaza %s inválido (%s)', (field, value) => {
    const payload = validPayload()
    Object.assign(payload.nodes[0], { [field]: value })

    expect(safeValidateDiagramDocument(payload).success).toBe(false)
  })

  it('rechaza aristas con origen o destino inexistente', () => {
    const payload = validPayload()
    payload.edges[0].source = 'node_missing'
    const sourceResult = safeValidateDiagramDocument(payload)
    expect(sourceResult.success).toBe(false)

    const targetPayload = validPayload()
    targetPayload.edges[0].target = 'node_missing'
    const targetResult = safeValidateDiagramDocument(targetPayload)
    expect(targetResult.success).toBe(false)
    if (!targetResult.success) {
      expect(formatValidationIssues(targetResult.error).join(' ')).toContain(
        'nodo destino inexistente',
      )
    }
  })

  it('rechaza IDs de nodo duplicados', () => {
    const payload = validPayload()
    payload.nodes[1].id = 'node_1'

    const result = safeValidateDiagramDocument(payload)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(formatValidationIssues(result.error).join(' ')).toContain('duplicado')
    }
  })

  it('rechaza IDs de arista duplicados', () => {
    const payload = validPayload()
    payload.edges.push({ ...payload.edges[0] })

    const result = safeValidateDiagramDocument(payload)

    expect(result.success).toBe(false)
  })

  it('rechaza dirección, handles y tipo de arista inválidos', () => {
    const badDirection = validPayload()
    Object.assign(badDirection.meta, { direction: 'RL' })
    expect(safeValidateDiagramDocument(badDirection).success).toBe(false)

    const badHandle = validPayload()
    Object.assign(badHandle.edges[0], { sourceHandle: 'center' })
    expect(safeValidateDiagramDocument(badHandle).success).toBe(false)

    const badEdgeType = validPayload()
    Object.assign(badEdgeType.edges[0], { type: 'curved' })
    expect(safeValidateDiagramDocument(badEdgeType).success).toBe(false)
  })
})

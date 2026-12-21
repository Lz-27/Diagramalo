import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from './demoTemplate.ts'

describe('demoTemplate.ts', () => {
  it('genera el flujo vertical de referencia con 5 nodos ordenados', () => {
    const document = createDemoTemplate()

    expect(document.meta.direction).toBe('TB')
    expect(document.meta.theme).toBe('corporate-blue')
    expect(document.nodes.map((node) => node.id)).toEqual([
      'node_1',
      'node_2',
      'node_3',
      'node_4',
      'node_5',
    ])
    expect(document.nodes.map((node) => node.type)).toEqual([
      'terminator',
      'process',
      'decision',
      'display',
      'terminator',
    ])
    expect(document.nodes.map((node) => node.label)).toEqual([
      'Inicio',
      'Ingresar datos / Ejecutar proceso',
      '¿Condición cumplida?',
      'Mostrar resultado',
      'Fin',
    ])
    expect(document.nodes.map((node) => node.order)).toEqual([0, 1, 2, 3, 4])
  })

  it('incluye las salidas Sí / No de la decisión y el bucle de retorno', () => {
    const document = createDemoTemplate()
    const decisionEdges = document.edges.filter((edge) => edge.source === 'node_3')

    expect(decisionEdges).toHaveLength(2)

    const yesEdge = decisionEdges.find((edge) => edge.label === 'Sí')
    expect(yesEdge).toMatchObject({
      target: 'node_4',
      sourceHandle: 'bottom',
      targetHandle: 'top',
      type: 'orthogonal',
    })

    const noEdge = decisionEdges.find((edge) => edge.label === 'No')
    expect(noEdge).toMatchObject({
      target: 'node_2',
      sourceHandle: 'right',
      targetHandle: 'right',
      type: 'orthogonal',
    })
  })

  it('mantiene los nodos alineados verticalmente en el eje central', () => {
    const document = createDemoTemplate()
    const centers = document.nodes.map((node) => node.x + node.width / 2)

    expect(new Set(centers)).toEqual(new Set([290]))
  })

  it('devuelve una copia nueva en cada llamada', () => {
    const first = createDemoTemplate()
    first.nodes[0].label = 'Modificado'

    expect(createDemoTemplate().nodes[0].label).toBe('Inicio')
  })
})

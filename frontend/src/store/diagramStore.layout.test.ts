import { describe, expect, it } from 'vitest'
import { computeNodeWidth } from '../domain/nodeSizing.ts'
import { ElkLayoutEngine } from '../layout/elkLayout.ts'
import type { LayoutPoint, LayoutResult } from '../layout/layoutEngine.ts'
import { createDiagramStore, type DiagramStore } from './diagramStore.ts'

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

function expectNoOverlaps(layout: LayoutResult): void {
  for (let i = 0; i < layout.nodes.length; i += 1) {
    for (let j = i + 1; j < layout.nodes.length; j += 1) {
      expect(
        boxesOverlap(layout.nodes[i], layout.nodes[j]),
        `${layout.nodes[i].id} se superpone con ${layout.nodes[j].id}`,
      ).toBe(false)
    }
  }
}

function expectOrthogonal(points: readonly LayoutPoint[]): void {
  expect(points.length).toBeGreaterThanOrEqual(2)
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const aligned =
      Math.abs(previous.x - current.x) <= 0.01 || Math.abs(previous.y - current.y) <= 0.01
    expect(aligned).toBe(true)
  }
}

async function waitForLayout(
  store: DiagramStore,
  previous: LayoutResult | null,
  timeoutMs = 5000,
): Promise<LayoutResult> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = store.getState()
    if (state.layoutStatus === 'error') {
      throw new Error(state.layoutError ?? 'Error de layout')
    }
    if (state.layoutStatus === 'ready' && state.layout && state.layout !== previous) {
      return state.layout
    }
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  throw new Error('Tiempo de espera agotado para el layout')
}

async function actionWithLayout(
  store: DiagramStore,
  action: () => void,
): Promise<LayoutResult> {
  const previous = store.getState().layout
  action()
  return waitForLayout(store, previous)
}

function createRealStore(): DiagramStore {
  return createDiagramStore({
    engine: new ElkLayoutEngine(),
    storage: null,
    autoLayout: true,
  })
}

describe('integracion diagramStore + ElkLayoutEngine', () => {
  it('calcula el layout inicial del flujo demo al crear el store', async () => {
    const store = createRealStore()
    const layout = await waitForLayout(store, null)

    expect(layout.direction).toBe('TB')
    expect(layout.nodes).toHaveLength(5)
    expect(layout.edgeRoutes).toHaveLength(5)
    expectNoOverlaps(layout)

    const nodesById = new Map(layout.nodes.map((node) => [node.id, node]))
    const documentNode = store.getState().document.nodes.find((node) => node.id === 'node_3')!
    expect(documentNode.x).toBe(nodesById.get('node_3')!.x)
    expect(documentNode.y).toBe(nodesById.get('node_3')!.y)

    for (const route of layout.edgeRoutes) {
      expectOrthogonal(route.points)
    }
  })

  it('recalcula en menos de 100 ms al agregar, editar, reordenar y eliminar pasos', async () => {
    const store = createRealStore()
    await waitForLayout(store, null)

    // Agregar un paso al final.
    const addedLayout = await actionWithLayout(store, () => {
      store.getState().addStep({ label: 'Notificar al cliente' })
    })
    expect(addedLayout.nodes).toHaveLength(6)
    expect(addedLayout.edgeRoutes).toHaveLength(6)
    expect(addedLayout.durationMs).toBeLessThan(100)
    expectNoOverlaps(addedLayout)

    // Convertirlo en decisión y añadir un paso justo después.
    const decisionLayout = await actionWithLayout(store, () => {
      store.getState().updateStepType('node_6', 'decision')
    })
    expect(decisionLayout.durationMs).toBeLessThan(100)
    expectNoOverlaps(decisionLayout)
    expect(decisionLayout.nodes.find((node) => node.id === 'node_6')).toMatchObject({
      width: computeNodeWidth('decision', 'Notificar al cliente'),
      height: 96,
    })

    const branchLayout = await actionWithLayout(store, () => {
      store.getState().addStep({ afterNodeId: 'node_6', label: 'Rama afirmativa' })
    })
    expect(branchLayout.nodes).toHaveLength(7)
    expect(branchLayout.durationMs).toBeLessThan(100)
    expectNoOverlaps(branchLayout)
    const branchEdges = new Map(
      store.getState().document.edges.map((edge) => [edge.id, edge]),
    )
    expect(branchEdges.get('edge_6_7')).toMatchObject({
      source: 'node_6',
      target: 'node_7',
      label: 'Sí',
    })

    // Bucle desde la decisión hacia un paso anterior.
    const loopLayout = await actionWithLayout(store, () => {
      store.getState().setDecisionBranch('node_6', 'No', 'node_2')
    })
    expect(loopLayout.durationMs).toBeLessThan(100)
    expectNoOverlaps(loopLayout)
    const loopRoute = loopLayout.edgeRoutes.find((route) => route.id === 'edge_6_2_no')!
    expect(loopRoute).toMatchObject({ source: 'node_6', target: 'node_2', label: 'No' })
    expectOrthogonal(loopRoute.points)
    const loopSource = loopLayout.nodes.find((node) => node.id === 'node_6')!
    expect(Math.max(...loopRoute.points.map((point) => point.x))).toBeGreaterThan(
      loopSource.x + loopSource.width,
    )

    // Reordenar pasos: el flujo se vuelve a enrutar sin solapes.
    const reorderedLayout = await actionWithLayout(store, () => {
      store.getState().reorderSteps([
        'node_1',
        'node_2',
        'node_6',
        'node_7',
        'node_3',
        'node_4',
        'node_5',
      ])
    })
    expect(reorderedLayout.durationMs).toBeLessThan(100)
    expect(reorderedLayout.nodes).toHaveLength(7)
    expectNoOverlaps(reorderedLayout)
    expect(
      store.getState().document.nodes.map((node) => [node.id, node.order]),
    ).toEqual([
      ['node_1', 0],
      ['node_2', 1],
      ['node_6', 2],
      ['node_7', 3],
      ['node_3', 4],
      ['node_4', 5],
      ['node_5', 6],
    ])

    // Eliminar un paso intermedio del flujo.
    const deletedLayout = await actionWithLayout(store, () => {
      store.getState().deleteStep('node_2')
    })
    expect(deletedLayout.durationMs).toBeLessThan(100)
    expect(deletedLayout.nodes).toHaveLength(6)
    expectNoOverlaps(deletedLayout)
    expect(
      store
        .getState()
        .document.edges.some((edge) => edge.source === 'node_2' || edge.target === 'node_2'),
    ).toBe(false)
  })

  it('recalcula el layout horizontal al cambiar la dirección y conserva los bucles sin solapes', async () => {
    const store = createRealStore()
    await waitForLayout(store, null)

    const layout = await actionWithLayout(store, () => {
      store.getState().setDirection('LR')
    })

    expect(layout.direction).toBe('LR')
    expect(layout.durationMs).toBeLessThan(100)
    expectNoOverlaps(layout)

    const nodesById = new Map(layout.nodes.map((node) => [node.id, node]))
    const orderedNodes = ['node_1', 'node_2', 'node_3', 'node_4', 'node_5'].map(
      (id) => nodesById.get(id)!,
    )
    for (let index = 1; index < orderedNodes.length; index += 1) {
      expect(orderedNodes[index].x).toBeGreaterThan(orderedNodes[index - 1].x)
    }

    const loopRoute = layout.edgeRoutes.find((route) => route.id === 'edge_3_2_no')!
    expectOrthogonal(loopRoute.points)
    const loopSource = nodesById.get('node_3')!
    expect(Math.max(...loopRoute.points.map((point) => point.y))).toBeGreaterThan(
      loopSource.y + loopSource.height,
    )
    expect(store.getState().document.edges.find((edge) => edge.id === 'edge_1_2')).toMatchObject({
      sourceHandle: 'right',
      targetHandle: 'left',
    })
  })
})

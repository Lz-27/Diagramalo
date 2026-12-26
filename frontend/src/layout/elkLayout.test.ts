import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import { computeNodeHeight } from '../domain/nodeSizing.ts'
import type { DiagramDocument, DiagramNode } from '../domain/ir.ts'
import { diagramDocumentSchema } from '../domain/ir.ts'
import { getSwitchCellCenterFraction } from '../domain/switchGeometry.ts'
import { ElkLayoutEngine } from './elkLayout.ts'
import { rotateEdgeHandles, type LayoutPoint, type LayoutResult } from './layoutEngine.ts'

function boxesOverlap(a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

function expectOrthogonalPolyline(points: readonly LayoutPoint[]): void {
  expect(points.length).toBeGreaterThanOrEqual(2)
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const alignedX = Math.abs(previous.x - current.x) <= 0.01
    const alignedY = Math.abs(previous.y - current.y) <= 0.01
    expect(alignedX || alignedY).toBe(true)
  }
}

function expectPointOnPolyline(point: LayoutPoint, points: readonly LayoutPoint[]): void {
  const onSegment = points.some((start, index) => {
    const end = points[index + 1]
    if (!end) {
      return false
    }
    const withinX = point.x >= Math.min(start.x, end.x) - 0.05 && point.x <= Math.max(start.x, end.x) + 0.05
    const withinY = point.y >= Math.min(start.y, end.y) - 0.05 && point.y <= Math.max(start.y, end.y) + 0.05
    const cross = (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)
    return withinX && withinY && Math.abs(cross) <= 0.5
  })
  expect(onSegment).toBe(true)
}

function emptyDocument(): DiagramDocument {
  return diagramDocumentSchema.parse({
    meta: { title: 'Vacío', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
    nodes: [],
    edges: [],
  })
}

describe('ElkLayoutEngine', () => {
  it('posiciona el flujo demo en vertical sin solapamientos y con aristas ortogonales', async () => {
    const engine = new ElkLayoutEngine()
    const layout = await engine.layout(createDemoTemplate())

    expect(layout.direction).toBe('TB')
    expect(layout.nodes).toHaveLength(5)
    expect(layout.edgeRoutes).toHaveLength(5)
    expect(layout.width).toBeGreaterThan(0)
    expect(layout.height).toBeGreaterThan(0)

    // El orden de los pasos se conserva de arriba hacia abajo.
    const byId = new Map(layout.nodes.map((node) => [node.id, node]))
    const ordered = ['node_1', 'node_2', 'node_3', 'node_4', 'node_5'].map((id) => byId.get(id)!)
    for (let index = 1; index < ordered.length; index += 1) {
      expect(ordered[index].y).toBeGreaterThan(ordered[index - 1].y)
    }

    // Ningún par de cajas se superpone.
    for (let i = 0; i < layout.nodes.length; i += 1) {
      for (let j = i + 1; j < layout.nodes.length; j += 1) {
        expect(boxesOverlap(layout.nodes[i], layout.nodes[j])).toBe(false)
      }
    }

    for (const route of layout.edgeRoutes) {
      expectOrthogonalPolyline(route.points)
      expectPointOnPolyline(route.labelPoint, route.points)
      expect(route.points[0]).not.toEqual(route.points[route.points.length - 1])
    }

    // La arista de avance arranca en el borde inferior y llega al borde superior.
    // Los puertos ELK son marcadores de 1×1 px, así que el anclaje puede quedar a 1 px del borde.
    const forward = layout.edgeRoutes.find((route) => route.id === 'edge_2_3')!
    const source = byId.get('node_2')!
    const target = byId.get('node_3')!
    expect(Math.abs(forward.points[0].y - (source.y + source.height))).toBeLessThanOrEqual(1.5)
    expect(forward.points[0].x).toBeGreaterThanOrEqual(source.x)
    expect(forward.points[0].x).toBeLessThanOrEqual(source.x + source.width)
    expect(Math.abs(forward.points[forward.points.length - 1].y - target.y)).toBeLessThanOrEqual(1.5)
    expect(forward.points[forward.points.length - 1].x).toBeGreaterThanOrEqual(target.x)
    expect(forward.points[forward.points.length - 1].x).toBeLessThanOrEqual(target.x + target.width)

    // El bucle "No" sale y entra por el costado derecho sin cruzar los nodos.
    const loop = layout.edgeRoutes.find((route) => route.id === 'edge_3_2_no')!
    const loopSource = byId.get('node_3')!
    const loopTarget = byId.get('node_2')!
    expect(loop.label).toBe('No')
    expect(Math.abs(loop.points[0].x - (loopSource.x + loopSource.width))).toBeLessThanOrEqual(1.5)
    expect(loop.points[0].y).toBeGreaterThanOrEqual(loopSource.y)
    expect(loop.points[0].y).toBeLessThanOrEqual(loopSource.y + loopSource.height)
    expect(Math.abs(loop.points[loop.points.length - 1].x - (loopTarget.x + loopTarget.width))).toBeLessThanOrEqual(1.5)
    expect(loop.points[loop.points.length - 1].y).toBeGreaterThanOrEqual(loopTarget.y)
    expect(loop.points[loop.points.length - 1].y).toBeLessThanOrEqual(loopTarget.y + loopTarget.height)
    expect(Math.max(...loop.points.map((point) => point.x))).toBeGreaterThan(
      loopSource.x + loopSource.width,
    )
    expect(loop.labelPoint.x).toBeGreaterThan(loopSource.x + loopSource.width)
  })

  it('orienta el flujo de izquierda a derecha cuando la dirección es LR', async () => {
    const engine = new ElkLayoutEngine()
    const document = createDemoTemplate()
    document.meta.direction = 'LR'

    const layout = await engine.layout(document)

    expect(layout.direction).toBe('LR')
    const byId = new Map(layout.nodes.map((node) => [node.id, node]))
    const ordered = ['node_1', 'node_2', 'node_3', 'node_4', 'node_5'].map((id) => byId.get(id)!)
    for (let index = 1; index < ordered.length; index += 1) {
      expect(ordered[index].x).toBeGreaterThan(ordered[index - 1].x)
    }
    for (const route of layout.edgeRoutes) {
      expectOrthogonalPolyline(route.points)
    }
  })

  it('respeta alturas ampliadas por etiquetas largas en TB y LR sin solapamientos', async () => {
    const engine = new ElkLayoutEngine()
    const longLabel =
      'Revisar toda la documentación de la solicitud y comprobar cada requisito antes de continuar con la aprobación final'

    for (const direction of ['TB', 'LR'] as const) {
      const document = createDemoTemplate()
      document.meta.direction = direction
      if (direction === 'LR') {
        document.edges = rotateEdgeHandles(document.edges)
      }
      const decision = document.nodes.find((node) => node.id === 'node_3')!
      const expandedHeight = computeNodeHeight(decision.type, longLabel, decision.width)
      expect(expandedHeight).toBeGreaterThan(decision.height)
      decision.label = longLabel
      decision.height = expandedHeight

      const layout = await engine.layout(document)
      const laidOutDecision = layout.nodes.find((node) => node.id === 'node_3')!
      expect(laidOutDecision.height).toBe(expandedHeight)

      for (let i = 0; i < layout.nodes.length; i += 1) {
        for (let j = i + 1; j < layout.nodes.length; j += 1) {
          expect(boxesOverlap(layout.nodes[i], layout.nodes[j])).toBe(false)
        }
      }
      for (const route of layout.edgeRoutes) {
        expectOrthogonalPolyline(route.points)
        expectPointOnPolyline(route.labelPoint, route.points)
      }
    }
  })

  it('enruta cada opción de SEGÚN desde el centro de su propia casilla', async () => {
    const switchNode = (
      id: string,
      order: number,
      type: DiagramNode['type'],
      label: string,
    ): DiagramNode => ({
      id,
      order,
      type,
      label,
      x: 0,
      y: order * 140,
      width: type === 'switch' ? 280 : 200,
      height: type === 'switch' ? 140 : 80,
    })
    const document = diagramDocumentSchema.parse({
      meta: { title: 'SEGÚN', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
      nodes: [
        switchNode('node_1', 0, 'terminator', 'Inicio'),
        switchNode('node_2', 1, 'switch', 'Opción =='),
        switchNode('node_3', 2, 'process', 'Modo = 1'),
        switchNode('node_4', 3, 'process', 'Modo = 2'),
        switchNode('node_5', 4, 'process', 'Modo = 3'),
        switchNode('node_6', 5, 'connector', 'C'),
        switchNode('node_7', 6, 'terminator', 'Fin'),
      ],
      edges: [
        { id: 'edge_1_2', source: 'node_1', target: 'node_2', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_2_3_op1', source: 'node_2', target: 'node_3', sourceHandle: 'bottom', targetHandle: 'top', label: 'Opción 1' },
        { id: 'edge_2_4_op2', source: 'node_2', target: 'node_4', sourceHandle: 'bottom', targetHandle: 'top', label: 'Opción 2' },
        { id: 'edge_2_5_op3', source: 'node_2', target: 'node_5', sourceHandle: 'bottom', targetHandle: 'top', label: 'Opción 3' },
        { id: 'edge_3_6', source: 'node_3', target: 'node_6', sourceHandle: 'bottom', targetHandle: 'left' },
        { id: 'edge_4_6', source: 'node_4', target: 'node_6', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_5_6', source: 'node_5', target: 'node_6', sourceHandle: 'bottom', targetHandle: 'right' },
        { id: 'edge_6_7', source: 'node_6', target: 'node_7', sourceHandle: 'bottom', targetHandle: 'top' },
      ],
    })

    const layout = await new ElkLayoutEngine().layout(document)
    const nodesById = new Map(layout.nodes.map((node) => [node.id, node]))
    const source = nodesById.get('node_2')!
    const routesById = new Map(layout.edgeRoutes.map((route) => [route.id, route]))

    for (const [edgeId, optionIndex, targetId] of [
      ['edge_2_3_op1', 0, 'node_3'],
      ['edge_2_4_op2', 1, 'node_4'],
      ['edge_2_5_op3', 2, 'node_5'],
    ] as const) {
      const route = routesById.get(edgeId)!
      const target = nodesById.get(targetId)!
      const cellCenterX = source.x + source.width * getSwitchCellCenterFraction(optionIndex, 3)

      expectOrthogonalPolyline(route.points)
      expectPointOnPolyline(route.labelPoint, route.points)
      expect(route.points[0].x).toBeCloseTo(cellCenterX, 2)
      expect(route.points[0].y).toBeCloseTo(source.y + source.height, 2)
      expect(Math.abs(route.points[route.points.length - 1].y - target.y)).toBeLessThanOrEqual(1.5)
      expect(route.points[route.points.length - 1].x).toBeGreaterThanOrEqual(target.x)
      expect(route.points[route.points.length - 1].x).toBeLessThanOrEqual(target.x + target.width)
      // El switch se estira sobre las columnas y la salida baja vertical hasta su rama.
      expect(route.points[0].x).toBeCloseTo(target.x + target.width / 2, 0)
      expect(route.points[1].x).toBeCloseTo(route.points[0].x, 1)
      expect(route.points[1].y).toBeGreaterThan(route.points[0].y)
      expect(route.points).toHaveLength(2)
    }
    expect(source.width).toBeGreaterThan(280)
    expect(source.x).toBeGreaterThanOrEqual(24)

    // Las tres salidas parten de puntos distintos, no del centro del triángulo.
    const startsX = ['edge_2_3_op1', 'edge_2_4_op2', 'edge_2_5_op3'].map(
      (edgeId) => routesById.get(edgeId)!.points[0].x,
    )
    expect(new Set(startsX).size).toBe(3)

    // Las ramas quedan en columnas paralelas que convergen en el conector.
    const branchXs = ['node_3', 'node_4', 'node_5'].map((id) => nodesById.get(id)!.x)
    expect(branchXs[0]).toBeLessThan(branchXs[1])
    expect(branchXs[1]).toBeLessThan(branchXs[2])
    for (const branchId of ['node_3', 'node_4', 'node_5']) {
      const target = nodesById.get(branchId)!
      const connectorRoute = routesById
        .get(branchId === 'node_3' ? 'edge_3_6' : branchId === 'node_4' ? 'edge_4_6' : 'edge_5_6')!
      expect(connectorRoute.target).toBe('node_6')
      expectOrthogonalPolyline(connectorRoute.points)
      const lastPoint = connectorRoute.points[connectorRoute.points.length - 1]
      const connector = nodesById.get('node_6')!
      expect(lastPoint.x).toBeGreaterThanOrEqual(connector.x - 1.5)
      expect(lastPoint.x).toBeLessThanOrEqual(connector.x + connector.width + 1.5)
      expect(lastPoint.y).toBeGreaterThanOrEqual(connector.y - 1.5)
      expect(lastPoint.y).toBeLessThanOrEqual(connector.y + connector.height + 1.5)
      expect(target.y).toBeLessThan(connector.y)
    }
  })

  it('centra el conector de convergencia y la continuación bajo la decisión', async () => {
    const makeNode = (
      id: string,
      order: number,
      type: DiagramNode['type'],
      label: string,
      width: number,
      height: number,
    ): DiagramNode => ({ id, order, type, label, x: 0, y: 0, width, height })
    const document = diagramDocumentSchema.parse({
      meta: { title: 'Decisión', direction: 'TB', theme: 'corporate-blue', version: '1.0' },
      nodes: [
        makeNode('node_1', 0, 'terminator', 'Inicio', 160, 56),
        makeNode('node_2', 1, 'process', 'Contraseña = ""', 180, 64),
        makeNode('node_3', 2, 'data', 'Contraseña', 180, 64),
        makeNode('node_4', 3, 'decision', 'Contraseña == "1234"', 268, 96),
        makeNode('node_5', 4, 'alternate_process', 'Contraseña Correcta', 196, 64),
        makeNode('node_6', 5, 'alternate_process', 'Contraseña Incorrecta', 212, 64),
        makeNode('node_7', 6, 'connector', '', 52, 52),
        makeNode('node_8', 7, 'terminator', 'Fin', 160, 56),
      ],
      edges: [
        { id: 'edge_1_2', source: 'node_1', target: 'node_2', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_2_3', source: 'node_2', target: 'node_3', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_3_4', source: 'node_3', target: 'node_4', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_4_5', source: 'node_4', target: 'node_5', sourceHandle: 'bottom', targetHandle: 'top', label: 'Sí' },
        { id: 'edge_4_6', source: 'node_4', target: 'node_6', sourceHandle: 'bottom', targetHandle: 'top', label: 'No' },
        { id: 'edge_5_7', source: 'node_5', target: 'node_7', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_6_7', source: 'node_6', target: 'node_7', sourceHandle: 'bottom', targetHandle: 'top' },
        { id: 'edge_7_8', source: 'node_7', target: 'node_8', sourceHandle: 'bottom', targetHandle: 'top' },
      ],
    })

    const layout = await new ElkLayoutEngine().layout(document)
    const nodesById = new Map(layout.nodes.map((node) => [node.id, node]))
    const centerX = (id: string) => {
      const node = nodesById.get(id)!
      return node.x + node.width / 2
    }

    const decisionCenter = centerX('node_4')
    for (const id of ['node_1', 'node_2', 'node_3', 'node_7', 'node_8']) {
      expect(centerX(id)).toBeCloseTo(decisionCenter, 0)
    }

    // Las ramas quedan equilibradas a ambos lados del eje y el conector ocupa
    // el centro de la secuencia, no el centro de una sola rama.
    const leftBranch = nodesById.get('node_5')!
    const rightBranch = nodesById.get('node_6')!
    expect(leftBranch.x + leftBranch.width).toBeLessThan(rightBranch.x)
    expect(
      (centerX('node_5') + centerX('node_6')) / 2,
    ).toBeCloseTo(decisionCenter, 0)
    expect(centerX('node_7')).toBeCloseTo(decisionCenter, 0)
    expect(centerX('node_8')).toBeCloseTo(decisionCenter, 0)
    expect(centerX('node_7')).not.toBeCloseTo(centerX('node_5'), 0)

    for (const route of layout.edgeRoutes) {
      expectOrthogonalPolyline(route.points)
      expectPointOnPolyline(route.labelPoint, route.points)
    }
  })

  it('devuelve un layout vacío para un documento sin nodos', async () => {
    const engine = new ElkLayoutEngine()
    const layout = await engine.layout(emptyDocument())

    expect(layout).toMatchObject({
      width: 0,
      height: 0,
      direction: 'TB',
      nodes: [],
      edgeRoutes: [],
    })
  })

  it('respeta las opciones de espaciado y dirección personalizadas', async () => {
    const engine = new ElkLayoutEngine()
    const compact = await engine.layout(createDemoTemplate(), {
      direction: 'TB',
      nodeSpacing: 20,
      layerSpacing: 24,
      padding: 8,
    })
    const spacious = await engine.layout(createDemoTemplate(), {
      direction: 'TB',
      nodeSpacing: 60,
      layerSpacing: 90,
      padding: 40,
    })

    expect(compact.direction).toBe('TB')
    expect(compact.height).toBeLessThan(spacious.height)
    expect(compact.width).toBeLessThanOrEqual(spacious.width)

    // El layout no muta el espaciado de los nodos del documento.
    const document = createDemoTemplate()
    const snapshot = structuredClone(document)
    await engine.layout(document)
    expect(document).toEqual(snapshot)
  })

  it('recalcula el flujo demo en menos de 100 ms tras el calentamiento', async () => {
    const engine = new ElkLayoutEngine()
    const document = createDemoTemplate()

    await engine.layout(document)

    const durations: number[] = []
    let lastLayout: LayoutResult | null = null
    for (let run = 0; run < 3; run += 1) {
      const startedAt = performance.now()
      lastLayout = await engine.layout(document)
      durations.push(performance.now() - startedAt)
    }

    const sorted = [...durations].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    expect(median).toBeLessThan(100)
    expect(lastLayout?.nodes).toHaveLength(5)
  })
})

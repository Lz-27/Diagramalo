import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import {
  FORWARD_HANDLES,
  LOOP_HANDLES,
  REPETITIVE_LOOP_HANDLES,
  ROTATED_HANDLE,
  pointAlongPolyline,
  rotateEdgeHandles,
} from './layoutEngine.ts'

describe('layoutEngine.ts', () => {
  it('define puertos de avance y de bucle coherentes para TB y LR', () => {
    expect(FORWARD_HANDLES.TB).toEqual({ source: 'bottom', target: 'top' })
    expect(FORWARD_HANDLES.LR).toEqual({ source: 'right', target: 'left' })
    expect(LOOP_HANDLES.TB).toEqual({ source: 'right', target: 'right' })
    expect(LOOP_HANDLES.LR).toEqual({ source: 'bottom', target: 'bottom' })
    expect(REPETITIVE_LOOP_HANDLES.TB).toEqual({ source: 'left', target: 'left' })
    expect(REPETITIVE_LOOP_HANDLES.LR).toEqual({ source: 'top', target: 'top' })
  })

  it('calcula puntos intermedios sobre segmentos rectos y polilíneas', () => {
    expect(pointAlongPolyline([])).toEqual({ x: 0, y: 0 })
    expect(pointAlongPolyline([{ x: 4, y: 7 }])).toEqual({ x: 4, y: 7 })
    expect(
      pointAlongPolyline([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    ).toEqual({ x: 5, y: 0 })
    expect(
      pointAlongPolyline([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ], 0),
    ).toEqual({ x: 0, y: 0 })
    expect(
      pointAlongPolyline([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ], 1),
    ).toEqual({ x: 10, y: 0 })
  })

  it('recorre polilíneas con quiebres e ignora segmentos de longitud cero', () => {
    const lShape = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]

    expect(pointAlongPolyline(lShape, 0.25)).toEqual({ x: 5, y: 0 })
    expect(pointAlongPolyline(lShape, 0.5)).toEqual({ x: 10, y: 0 })
    expect(pointAlongPolyline(lShape, 0.75)).toEqual({ x: 10, y: 5 })

    expect(
      pointAlongPolyline(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        0.5,
      ),
    ).toEqual({ x: 5, y: 0 })
  })

  it('rota los puertos de las aristas de forma reversible', () => {
    const originalEdges = createDemoTemplate().edges
    const rotatedOnce = rotateEdgeHandles(originalEdges)

    const yes = rotatedOnce.find((edge) => edge.label === 'Sí')
    expect(yes?.sourceHandle).toBe('right')
    expect(yes?.targetHandle).toBe('left')

    const noLoop = rotatedOnce.find((edge) => edge.label === 'No')
    expect(noLoop?.sourceHandle).toBe('bottom')
    expect(noLoop?.targetHandle).toBe('bottom')

    const rotatedTwice = rotateEdgeHandles(rotatedOnce)
    expect(rotatedTwice).toEqual(originalEdges)
    expect(ROTATED_HANDLE).toEqual({
      top: 'left',
      right: 'bottom',
      bottom: 'right',
      left: 'top',
    })
  })
})

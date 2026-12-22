import { describe, expect, it } from 'vitest'
import {
  buildRoundedOrthogonalPath,
  midpointOfPolyline,
  simplifyPolyline,
} from './edgePath.ts'

describe('edgePath.ts', () => {
  it('devuelve una ruta vacía si hay menos de dos puntos', () => {
    expect(buildRoundedOrthogonalPath([])).toBe('')
    expect(buildRoundedOrthogonalPath([{ x: 4, y: 8 }])).toBe('')
  })

  it('dibuja un segmento recto entre dos puntos redondeando coordenadas', () => {
    expect(
      buildRoundedOrthogonalPath([
        { x: 10.123, y: 20.456 },
        { x: 110.987, y: 220.004 },
      ]),
    ).toBe('M 10.12 20.46 L 110.99 220')
  })

  it('redondea las esquinas ortogonales con radio limitado', () => {
    const path = buildRoundedOrthogonalPath(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 80 },
      ],
      12,
    )

    expect(path).toBe('M 0 0 L 88 0 Q 100 0 100 12 L 100 80')
  })

  it('limita el radio a la mitad del tramo más corto adyacente', () => {
    const path = buildRoundedOrthogonalPath(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 6 },
        { x: 160, y: 6 },
      ],
      20,
    )

    // El segundo tramo mide 6 px, por lo que ambos quiebres usan radio 3.
    expect(path).toBe(
      'M 0 0 L 97 0 Q 100 0 100 3 L 100 3 Q 100 6 103 6 L 160 6',
    )
  })

  it('elimina puntos duplicados y vértices colineales intermedios', () => {
    expect(
      simplifyPolyline([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 20, y: 0 },
        { x: 40, y: 0 },
        { x: 40, y: 15 },
        { x: 40, y: 15 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 15 },
    ])

    expect(
      buildRoundedOrthogonalPath([
        { x: 0, y: 0 },
        { x: 25, y: 0 },
        { x: 50, y: 0 },
        { x: 50, y: 40 },
      ]),
    ).toBe('M 0 0 L 40 0 Q 50 0 50 10 L 50 40')
  })

  it('soporta radios en cero como esquinado recto', () => {
    expect(
      buildRoundedOrthogonalPath(
        [
          { x: 0, y: 0 },
          { x: 30, y: 0 },
          { x: 30, y: 30 },
        ],
        0,
      ),
    ).toBe('M 0 0 L 30 0 L 30 30')
  })

  it('conserva la dirección en rutas con retorno en U', () => {
    const path = buildRoundedOrthogonalPath(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 40 },
        { x: 20, y: 40 },
      ],
      8,
    )

    expect(path).toBe('M 0 0 L 92 0 Q 100 0 100 8 L 100 32 Q 100 40 92 40 L 20 40')
  })

  it('calcula el punto medio recorriendo los tramos por longitud', () => {
    expect(midpointOfPolyline([])).toEqual({ x: 0, y: 0 })
    expect(midpointOfPolyline([{ x: 2, y: 3 }])).toEqual({ x: 2, y: 3 })
    expect(
      midpointOfPolyline([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
      ]),
    ).toEqual({ x: 100, y: 0 })
    expect(
      midpointOfPolyline([
        { x: 0, y: 0 },
        { x: 60, y: 0 },
        { x: 60, y: 40 },
      ]),
    ).toEqual({ x: 50, y: 0 })
    expect(
      midpointOfPolyline([
        { x: 0, y: 0 },
        { x: 20, y: 0 },
        { x: 20, y: 80 },
      ]),
    ).toEqual({ x: 20, y: 30 })
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SHAPE_LIST } from '../../domain/shapeRegistry.ts'
import { getSwitchCellCenterFraction } from '../../domain/switchGeometry.ts'
import { ShapeSvg } from './ShapeSvg.tsx'

describe('ShapeSvg.tsx', () => {
  it('renderiza trazados SVG para las 32 figuras del catálogo', () => {
    for (const shape of SHAPE_LIST) {
      const markup = renderToStaticMarkup(
        <ShapeSvg type={shape.type} title={shape.nameEs} fill="#ffffff" stroke="#000000" />,
      )

      expect(markup).toContain('<svg')
      expect(markup).toContain('viewBox="0 0 100 100"')
      expect(markup).toContain('preserveAspectRatio="none"')
      expect(markup).toContain('role="img"')
      expect(markup).toContain('stroke="#000000"')
      expect(markup).toContain('fill="#ffffff"')
      expect(markup).toMatch(/<(rect|polygon|circle|path|ellipse)/)
    }
  })

  it('incluye los detalles internos de las figuras compuestas', () => {
    const internalLines: Partial<Record<(typeof SHAPE_LIST)[number]['type'], number>> = {
      predefined_process: 2,
      internal_storage: 2,
      summing_junction: 2,
      or: 2,
      sort: 1,
    }

    for (const [type, expectedLines] of Object.entries(internalLines)) {
      const markup = renderToStaticMarkup(
        <ShapeSvg type={type as (typeof SHAPE_LIST)[number]['type']} />,
      )
      expect(markup.match(/<line/g)).toHaveLength(expectedLines ?? 0)
    }

    expect(renderToStaticMarkup(<ShapeSvg type="multidocument" />).match(/<path/g)).toHaveLength(2)
    expect(renderToStaticMarkup(<ShapeSvg type="magnetic_disk" />)).toContain('<ellipse')
    expect(renderToStaticMarkup(<ShapeSvg type="direct_access" />)).toContain('<ellipse')
    expect(renderToStaticMarkup(<ShapeSvg type="sequential_access" />)).toContain('<circle')
  })

  it('dibuja hexágono alargado para PARA y pentágono invertido para MIENTRAS/HACER MIENTRAS', () => {
    expect(renderToStaticMarkup(<ShapeSvg type="for_loop" />)).toContain(
      'points="12,3 88,3 97,50 88,97 12,97 3,50"',
    )
    for (const type of ['while_loop', 'do_while_loop'] as const) {
      expect(renderToStaticMarkup(<ShapeSvg type={type} />)).toContain(
        'points="3,50 26,3 97,3 97,97 26,97"',
      )
    }
  })

  it('dibuja SEGÚN como triángulo superior con casillas de opciones ajustables', () => {
    const defaultShape = renderToStaticMarkup(<ShapeSvg type="switch" />)
    expect(defaultShape).toContain('<polygon points="50,2 98,62 2,62"')
    expect(defaultShape.match(/<rect/g)).toHaveLength(3)
    expect(defaultShape).toContain('y="62"')
    expect(defaultShape).toContain('height="38"')

    const fourOptions = renderToStaticMarkup(<ShapeSvg type="switch" optionCount={4} />)
    expect(fourOptions.match(/<rect/g)).toHaveLength(4)
    expect(fourOptions).toContain('width="24"')

    // Nunca genera una fila vacía de casillas.
    expect(renderToStaticMarkup(<ShapeSvg type="switch" optionCount={0} />).match(/<rect/g)).toHaveLength(1)
  })

  it('centra las casillas de opciones en la misma geometría usada por el enrutado', () => {
    expect(getSwitchCellCenterFraction(0, 3)).toBeCloseTo(0.18, 5)
    expect(getSwitchCellCenterFraction(1, 3)).toBeCloseTo(0.5, 5)
    expect(getSwitchCellCenterFraction(2, 3)).toBeCloseTo(0.82, 5)
    // Índices fuera de rango se acotan a la primera o última casilla.
    expect(getSwitchCellCenterFraction(9, 3)).toBeCloseTo(0.82, 5)
    expect(getSwitchCellCenterFraction(0, 4)).toBeCloseTo(0.14, 5)
  })
})

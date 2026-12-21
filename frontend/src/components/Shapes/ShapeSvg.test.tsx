import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SHAPE_LIST } from '../../domain/shapeRegistry.ts'
import { ShapeSvg } from './ShapeSvg.tsx'

describe('ShapeSvg.tsx', () => {
  it('renderiza trazados SVG para las 28 figuras del catálogo', () => {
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
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SHAPE_CATEGORIES, SHAPE_LIST } from '../../domain/shapeRegistry.ts'
import { ShapePicker } from './ShapePicker.tsx'

function renderPicker(currentType: 'decision' | 'process' = 'decision') {
  return renderToStaticMarkup(
    <ShapePicker
      currentType={currentType}
      themeId="corporate-blue"
      onSelect={() => undefined}
      onClose={() => undefined}
    />,
  )
}

describe('ShapePicker', () => {
  it('agrupa las 32 figuras en las 8 categorías del catálogo', () => {
    const html = renderPicker()

    const categoryMatches = html.match(/class="shape-picker__category"/g) ?? []
    expect(categoryMatches).toHaveLength(SHAPE_CATEGORIES.length)
    for (const category of SHAPE_CATEGORIES) {
      expect(html).toContain(`<span>${category}</span>`)
    }

    const optionMatches = html.match(/class="shape-picker__option/g) ?? []
    expect(optionMatches).toHaveLength(SHAPE_LIST.length)
    for (const shape of SHAPE_LIST) {
      expect(html).toContain(`aria-label="${shape.nameEs} (${shape.category})"`)
    }
  })

  it('marca la figura actual como activa y describe la selección', () => {
    const html = renderPicker('decision')

    const activeMatches = html.match(/is-current/g) ?? []
    expect(activeMatches).toHaveLength(1)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('Decisión')
    expect(html).toContain(
      'Rombo de bifurcación condicional con salidas Sí / No que convergen en un conector.',
    )
    expect(html).toContain('180 × 96 px')
    expect(html).toContain('aria-label="Cerrar selector de figuras"')
  })

  it('expone un diálogo accesible con el nombre de la figura vigente', () => {
    const html = renderPicker('process')

    expect(html).toContain('role="dialog"')
    expect(html).toContain(
      'aria-label="Elegir figura para el paso (actual: Proceso)"',
    )
    expect(html).toContain('180 × 64 px')
  })
})

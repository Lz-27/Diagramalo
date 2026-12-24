import { describe, expect, it } from 'vitest'
import {
  SHAPE_CATEGORIES,
  SHAPE_LIST,
  SHAPE_REGISTRY,
  SHAPE_TYPES,
  getShapeDefinition,
  getShapesByCategory,
} from './shapeRegistry.ts'

describe('shapeRegistry.ts', () => {
  it('registra exactamente 31 figuras únicas', () => {
    expect(SHAPE_TYPES).toHaveLength(31)
    expect(new Set(SHAPE_TYPES).size).toBe(31)
    expect(SHAPE_LIST).toHaveLength(31)
    expect(Object.keys(SHAPE_REGISTRY)).toHaveLength(31)
  })

  it('incluye las 3 estructuras repetitivas en la categoría Ciclos', () => {
    const loops = getShapesByCategory('Ciclos')
    expect(loops.map((shape) => shape.type)).toEqual([
      'for_loop',
      'while_loop',
      'do_while_loop',
    ])
    expect(getShapeDefinition('for_loop').ooxmlPreset).toBe('flowChartPreparation')
    expect(getShapeDefinition('while_loop').ooxmlPreset).toBe('flowChartDisplay')
    expect(getShapeDefinition('do_while_loop').ooxmlPreset).toBe('flowChartDisplay')
  })

  it('cada figura tiene metadatos completos y coherentes', () => {
    for (const shape of SHAPE_LIST) {
      expect(shape.type).toMatch(/^[a-z_]+$/)
      expect(shape.nameEs.trim()).not.toBe('')
      expect(shape.description.trim()).not.toBe('')
      expect(SHAPE_CATEGORIES).toContain(shape.category)
      expect(shape.defaultWidth).toBeGreaterThan(0)
      expect(shape.defaultHeight).toBeGreaterThan(0)
      expect(shape.ooxmlPreset).toMatch(/^flowChart/)
      expect(shape.diaType).toMatch(/^Flowchart - /)
      expect(getShapeDefinition(shape.type)).toBe(shape)
    }
  })

  it('todas las categorías están pobladas y suman las 31 figuras', () => {
    const grouped = SHAPE_CATEGORIES.map((category) => getShapesByCategory(category))
    for (const shapes of grouped) {
      expect(shapes.length).toBeGreaterThan(0)
    }
    expect(grouped.flat()).toHaveLength(31)
  })
})

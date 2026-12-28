import { describe, expect, it } from 'vitest'
import { TOOL_REGISTRY } from '../tools/toolRegistry.ts'
import {
  exportFormatLabel,
  filterToolCatalog,
  toolEntryHref,
} from './landingUtils.ts'

describe('landingUtils', () => {
  it('filtra el catálogo por categoría y estado', () => {
    expect(filterToolCatalog(TOOL_REGISTRY, 'all', '').map((tool) => tool.kind)).toEqual([
      'flowchart',
      'er-chen',
      'uml-class',
      'uml-usecase',
      'uml-sequence',
    ])
    expect(
      filterToolCatalog(TOOL_REGISTRY, 'databases', '').map((tool) => tool.kind),
    ).toEqual(['er-chen'])
    expect(
      filterToolCatalog(TOOL_REGISTRY, 'coming_soon', '').map((tool) => tool.kind),
    ).toEqual(['er-chen', 'uml-class', 'uml-usecase', 'uml-sequence'])
    expect(filterToolCatalog(TOOL_REGISTRY, 'processes', '').map((tool) => tool.kind)).toEqual([
      'flowchart',
    ])
  })

  it('combina filtro y búsqueda de texto', () => {
    expect(
      filterToolCatalog(TOOL_REGISTRY, 'all', 'sql').map((tool) => tool.kind),
    ).toEqual(['er-chen'])
    expect(
      filterToolCatalog(TOOL_REGISTRY, 'uml', 'mermaid').map((tool) => tool.kind),
    ).toEqual(['uml-class'])
    expect(filterToolCatalog(TOOL_REGISTRY, 'all', 'inexistente')).toEqual([])
  })

  it('etiqueta formatos de exportación conocidos y desconocidos', () => {
    expect(exportFormatLabel('docx')).toBe('Word (.docx)')
    expect(exportFormatLabel('dia')).toBe('Dia (.dia)')
    expect(exportFormatLabel('svg')).toBe('SVG')
    expect(exportFormatLabel('sql')).toBe('SQL DDL')
    expect(exportFormatLabel('xlsx')).toBe('XLSX')
  })

  it('dirige al editor con sesión o al login preservando el destino', () => {
    const tool = TOOL_REGISTRY[0]
    expect(toolEntryHref(tool, true)).toBe('/app/flujos')
    expect(toolEntryHref(tool, false)).toBe('/login?next=%2Fapp%2Fflujos')
  })
})

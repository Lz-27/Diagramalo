import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TOOL,
  TOOL_REGISTRY,
  createDefaultDocumentFor,
  filterTools,
  getToolByKind,
  getToolByRoute,
  searchTools,
} from './toolRegistry.ts'
import {
  TOOL_FILTERS,
  TOOL_STATUS_LABELS,
  getToolStatusLabel,
  isToolUsable,
  type ToolKind,
} from './types.ts'

describe('toolRegistry', () => {
  it('registra flowchart como disponible y las herramientas planificadas como próximas', () => {
    const kinds = TOOL_REGISTRY.map((tool) => tool.kind)
    expect(kinds).toEqual([
      'flowchart',
      'er-chen',
      'uml-class',
      'uml-usecase',
      'uml-sequence',
    ])

    const flowchart = getToolByKind('flowchart')
    expect(flowchart).toBeDefined()
    expect(flowchart?.status).toBe('available')
    expect(flowchart?.category).toBe('processes')
    expect(flowchart?.route).toBe('/app/flujos')
    expect(flowchart?.supportedExports).toEqual(
      expect.arrayContaining(['docx', 'dia', 'json', 'svg', 'png']),
    )
    expect(flowchart?.SidebarComponent).toBeTypeOf('function')
    expect(flowchart?.layoutEngine?.id).toBeTruthy()
    expect(flowchart?.NodeComponents?.flowchart).toBeTruthy()
    expect(flowchart?.EdgeComponents?.flowchartEdge).toBeTruthy()
    expect(isToolUsable(flowchart!)).toBe(true)

    for (const kind of ['er-chen', 'uml-class', 'uml-usecase', 'uml-sequence']) {
      const tool = getToolByKind(kind)
      expect(tool?.status).toBe('coming_soon')
      expect(tool?.route).toBe(`/app/${kind}`)
      expect(tool?.supportedExports.length).toBeGreaterThan(0)
      expect(isToolUsable(tool!)).toBe(false)
      expect(tool?.createDefaultDocument()).toBeNull()
    }
  })

  it('expone todo el contrato declarativo en cada herramienta', () => {
    for (const tool of TOOL_REGISTRY) {
      expect(tool.kind).toBeTruthy()
      expect(tool.name).toBeTruthy()
      expect(tool.tagline).toBeTruthy()
      expect(tool.description).toBeTruthy()
      expect(tool.icon).toMatch(/^bi-/)
      expect(tool.route.startsWith('/app/')).toBe(true)
      expect(TOOL_STATUS_LABELS[tool.status]).toBeTruthy()
      expect(getToolStatusLabel(tool.status)).toBe(TOOL_STATUS_LABELS[tool.status])
      expect(new Set(tool.supportedExports).size).toBe(tool.supportedExports.length)
    }
  })

  it('crea el documento demo de flujo con kind flowchart', () => {
    const document = createDefaultDocumentFor('flowchart')
    expect(document).not.toBeNull()
    expect(document?.meta.kind).toBe('flowchart')
    expect(document?.meta.title).toBe('Flujo de referencia')
    expect(document?.nodes.length).toBeGreaterThan(0)
    expect(createDefaultDocumentFor('er-chen')).toBeNull()
    expect(DEFAULT_TOOL.kind).toBe('flowchart')
  })

  it('resuelve herramientas por ruta y devuelve undefined si no existe', () => {
    expect(getToolByRoute('/app/flujos')?.kind).toBe('flowchart')
    expect(getToolByRoute('/app/uml-class')?.kind).toBe('uml-class')
    expect(getToolByRoute('/app/no-existe')).toBeUndefined()
    expect(getToolByKind('inexistente')).toBeUndefined()
    expect(getToolByKind('' as ToolKind)).toBeUndefined()
  })

  it('filtra por categoría, por próximas y por búsqueda de texto', () => {
    expect(filterTools(TOOL_REGISTRY, 'all')).toHaveLength(TOOL_REGISTRY.length)
    expect(filterTools(TOOL_REGISTRY, 'processes').map((tool) => tool.kind)).toEqual([
      'flowchart',
    ])
    expect(filterTools(TOOL_REGISTRY, 'databases').map((tool) => tool.kind)).toEqual([
      'er-chen',
    ])
    expect(filterTools(TOOL_REGISTRY, 'uml').map((tool) => tool.kind)).toEqual([
      'uml-class',
      'uml-usecase',
      'uml-sequence',
    ])
    expect(filterTools(TOOL_REGISTRY, 'coming_soon').map((tool) => tool.kind)).toEqual([
      'er-chen',
      'uml-class',
      'uml-usecase',
      'uml-sequence',
    ])

    expect(TOOL_FILTERS.map((filter) => filter.label)).toEqual([
      'Todos',
      'Procesos y Flujos',
      'Bases de Datos',
      'UML e Ingeniería',
      'Próximamente',
    ])

    expect(searchTools(TOOL_REGISTRY, '  sql ').map((tool) => tool.kind)).toEqual([
      'er-chen',
    ])
    expect(searchTools(TOOL_REGISTRY, 'MERMAID').map((tool) => tool.kind)).toEqual([
      'er-chen',
      'uml-class',
    ])
    expect(searchTools(TOOL_REGISTRY, '')).toHaveLength(TOOL_REGISTRY.length)
    expect(searchTools(TOOL_REGISTRY, 'zzz')).toHaveLength(0)
  })
})

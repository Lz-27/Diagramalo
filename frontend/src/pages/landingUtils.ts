import { filterTools, searchTools } from '../tools/toolRegistry.ts'
import type { DiagramToolDefinition, ToolFilterId } from '../tools/types.ts'

const EXPORT_FORMAT_LABELS: Readonly<Record<string, string>> = {
  docx: 'Word (.docx)',
  dia: 'Dia (.dia)',
  json: 'JSON',
  svg: 'SVG',
  png: 'PNG',
  sql: 'SQL DDL',
  mermaid: 'Mermaid',
  plantuml: 'PlantUML',
}

/** Etiqueta legible de un formato de exportación del catálogo. */
export function exportFormatLabel(format: string): string {
  return EXPORT_FORMAT_LABELS[format] ?? format.toUpperCase()
}

/** Aplica filtro de categoría/estado y búsqueda de texto manteniendo el orden. */
export function filterToolCatalog(
  tools: readonly DiagramToolDefinition[],
  filter: ToolFilterId,
  query: string,
): DiagramToolDefinition[] {
  return searchTools(filterTools(tools, filter), query)
}

/**
 * Destino del botón "Usar herramienta": directo al editor con sesión o al
 * login con `?next=` para volver exactamente a la herramienta tras entrar.
 */
export function toolEntryHref(
  tool: Pick<DiagramToolDefinition, 'route'>,
  authenticated: boolean,
): string {
  if (authenticated) {
    return tool.route
  }
  return `/login?next=${encodeURIComponent(tool.route)}`
}

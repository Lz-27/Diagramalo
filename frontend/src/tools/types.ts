import type { ComponentType } from 'react'
import type { DiagramDocument } from '../domain/ir.ts'
import type { LayoutEngine } from '../layout/layoutEngine.ts'

/** Identificadores de las herramientas de la suite Diagramalo. */
export type ToolKind =
  | 'flowchart'
  | 'er-chen'
  | 'uml-class'
  | 'uml-usecase'
  | 'uml-sequence'

/** Ciclo de vida de una herramienta dentro del catálogo. */
export type ToolStatus = 'available' | 'beta' | 'coming_soon'

/** Categorías temáticas usadas por los filtros de la Landing Page. */
export type ToolCategory = 'processes' | 'databases' | 'uml'

/** Filtros del catálogo: categorías más el atajo a herramientas próximas. */
export type ToolFilterId = 'all' | ToolCategory | 'coming_soon'

export interface ToolCategoryDefinition {
  readonly id: ToolCategory
  readonly label: string
}

export const TOOL_CATEGORIES: readonly ToolCategoryDefinition[] = [
  { id: 'processes', label: 'Procesos y Flujos' },
  { id: 'databases', label: 'Bases de Datos' },
  { id: 'uml', label: 'UML e Ingeniería' },
]

export const TOOL_FILTERS: readonly { readonly id: ToolFilterId; readonly label: string }[] = [
  { id: 'all', label: 'Todos' },
  ...TOOL_CATEGORIES,
  { id: 'coming_soon', label: 'Próximamente' },
]

export const TOOL_STATUS_LABELS: Readonly<Record<ToolStatus, string>> = {
  available: 'Disponible',
  beta: 'Beta',
  coming_soon: 'Próximamente',
}

export const TOOL_STATUS_TONES: Readonly<Record<ToolStatus, string>> = {
  available: 'success',
  beta: 'info',
  coming_soon: 'soon',
}

/**
 * Contrato declarativo de cada módulo de diagrama. Tanto la Landing Page como
 * el dashboard y el router leen de este registro: añadir una herramienta no
 * exige tocar la portada ni el shell.
 */
export interface DiagramToolDefinition {
  readonly kind: ToolKind
  readonly name: string
  readonly tagline: string
  readonly description: string
  readonly category: ToolCategory
  /** Clase de Bootstrap Icons, por ejemplo `bi-diagram-3`. */
  readonly icon: string
  readonly status: ToolStatus
  /** Ruta de entrada al editor o a la vista previa de la herramienta. */
  readonly route: string
  readonly supportedExports: readonly string[]
  /** Plantilla inicial de demostración; `null` mientras es `coming_soon`. */
  createDefaultDocument: () => DiagramDocument | null
  readonly SidebarComponent?: ComponentType<never>
  readonly NodeComponents?: Readonly<Record<string, ComponentType<never>>>
  readonly EdgeComponents?: Readonly<Record<string, ComponentType<never>>>
  readonly layoutEngine?: LayoutEngine
}

/** Indica si una herramienta puede usarse hoy (frente a solo vista previa). */
export function isToolUsable(tool: DiagramToolDefinition): boolean {
  return tool.status === 'available' || tool.status === 'beta'
}

/** Etiqueta legible de un estado, con respaldo seguro. */
export function getToolStatusLabel(status: ToolStatus): string {
  return TOOL_STATUS_LABELS[status] ?? status
}

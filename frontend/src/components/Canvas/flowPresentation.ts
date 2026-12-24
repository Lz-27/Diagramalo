import { DEFAULT_SWITCH_OPTION_LABELS } from '../../domain/flowStructure.ts'
import type { ShapeType } from '../../domain/shapeRegistry.ts'

export type FlowEdgeBranch = 'yes' | 'no' | 'option' | 'none'

/** Normaliza las etiquetas de las casillas de SEGÚN y completa las vacías. */
export function resolveSwitchOptionLabels(
  options: readonly string[] | undefined,
): string[] {
  const source =
    options && options.length > 0 ? options : DEFAULT_SWITCH_OPTION_LABELS
  return source.map((label, index) => label.trim() || `Opción ${index + 1}`)
}

/** Determina el estilo de la etiqueta de una arista según su origen y texto. */
export function resolveEdgeBranch(
  label: string,
  sourceType: ShapeType | undefined,
): FlowEdgeBranch {
  if (sourceType === 'switch') {
    return label.trim() ? 'option' : 'none'
  }
  if (label === 'Sí') {
    return 'yes'
  }
  if (label === 'No') {
    return 'no'
  }
  return 'none'
}

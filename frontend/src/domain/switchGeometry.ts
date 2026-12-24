/**
 * Geometría compartida de la figura `switch` (SEGÚN) en su `viewBox` 0..100.
 * Las casillas ocupan la franja inferior completa y el triángulo la superior.
 */
export const SWITCH_OPTION_GEOMETRY = {
  left: 0.02,
  right: 0.98,
  top: 0.62,
  bottom: 1,
} as const

/** Centro horizontal (0..1) de la casilla de opción indicada. */
export function getSwitchCellCenterFraction(
  optionIndex: number,
  optionCount: number,
): number {
  const cells = Math.max(1, Math.floor(optionCount))
  const index = Math.min(Math.max(0, Math.floor(optionIndex)), cells - 1)
  const usableWidth = SWITCH_OPTION_GEOMETRY.right - SWITCH_OPTION_GEOMETRY.left
  return SWITCH_OPTION_GEOMETRY.left + ((index + 0.5) / cells) * usableWidth
}

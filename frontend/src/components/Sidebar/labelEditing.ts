export type StepLabelKeyAction =
  | 'newline'
  | 'insert-after'
  | 'move-up'
  | 'move-down'
  | 'none'

export interface StepLabelKeyInput {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  isComposing?: boolean
}

/**
 * Decide el comportamiento de una tecla dentro del editor de etiqueta:
 * Enter inserta un salto de línea, Ctrl/Cmd+Enter agrega un paso debajo y
 * Alt+↑/↓ reordena el paso actual.
 */
export function resolveStepLabelKeyAction(input: StepLabelKeyInput): StepLabelKeyAction {
  if (input.isComposing) {
    return 'none'
  }
  if (input.key === 'Enter') {
    return input.ctrlKey || input.metaKey ? 'insert-after' : 'newline'
  }
  if (input.altKey && input.key === 'ArrowUp') {
    return 'move-up'
  }
  if (input.altKey && input.key === 'ArrowDown') {
    return 'move-down'
  }
  return 'none'
}

/** Ajusta la altura visible de un textarea de etiqueta a su contenido. */
export function resizeLabelTextarea(textarea: HTMLTextAreaElement): void {
  textarea.style.height = 'auto'
  textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 34), 160)}px`
}

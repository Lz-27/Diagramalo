import { useEffect } from 'react'
import { useDiagramStore } from '../store/diagramStore.ts'

export type BuilderShortcut = 'undo' | 'redo' | 'duplicate' | 'delete' | 'deselect'

export interface ShortcutLikeEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  target: EventTarget | null
}

/** Indica si el foco está en un control donde se escribe texto o se elige con teclado. */
export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') {
    return false
  }
  const element = target as { tagName?: unknown; isContentEditable?: unknown }
  const tagName = typeof element.tagName === 'string' ? element.tagName.toUpperCase() : ''
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true
  }
  return element.isContentEditable === true
}

/**
 * Traduce un evento de teclado a una acción del constructor.
 * Devuelve `null` dentro de campos editables para no interferir con la
 * escritura, el tabulador ni el deshacer nativo del texto.
 */
export function resolveBuilderShortcut(event: ShortcutLikeEvent): BuilderShortcut | null {
  if (isEditableElement(event.target)) {
    return null
  }
  const key = event.key.toLowerCase()
  const accelerator = event.ctrlKey || event.metaKey

  if (accelerator && !event.altKey && key === 'z') {
    return event.shiftKey ? 'redo' : 'undo'
  }
  if (accelerator && !event.altKey && key === 'y') {
    return 'redo'
  }
  if (accelerator && !event.altKey && key === 'd') {
    return 'duplicate'
  }
  if (!accelerator && !event.altKey && (event.key === 'Delete' || event.key === 'Backspace')) {
    return 'delete'
  }
  if (!accelerator && !event.altKey && event.key === 'Escape') {
    return 'deselect'
  }
  return null
}

/**
 * Atajos globales del constructor:
 * - `Ctrl/Cmd+Z` deshace y `Ctrl/Cmd+Shift+Z` o `Ctrl/Cmd+Y` rehace.
 * - `Ctrl/Cmd+D` duplica el paso seleccionado.
 * - `Supr` / `Retroceso` elimina el paso seleccionado.
 * - `Escape` limpia la selección.
 */
export function useBuilderShortcuts(): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const shortcut = resolveBuilderShortcut(event)
      if (!shortcut) {
        return
      }
      const state = useDiagramStore.getState()
      switch (shortcut) {
        case 'undo':
          if (state.past.length === 0) {
            return
          }
          event.preventDefault()
          state.undo()
          break
        case 'redo':
          if (state.future.length === 0) {
            return
          }
          event.preventDefault()
          state.redo()
          break
        case 'duplicate':
          if (!state.selectedNodeId) {
            return
          }
          event.preventDefault()
          state.duplicateStep(state.selectedNodeId)
          break
        case 'delete':
          if (!state.selectedNodeId) {
            return
          }
          event.preventDefault()
          state.deleteStep(state.selectedNodeId)
          break
        case 'deselect':
          if (!state.selectedNodeId) {
            return
          }
          event.preventDefault()
          state.selectNode(null)
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}

import { describe, expect, it } from 'vitest'
import {
  isEditableElement,
  resolveBuilderShortcut,
  type ShortcutLikeEvent,
} from './useBuilderShortcuts.ts'

function keyEvent(
  key: string,
  overrides: Partial<ShortcutLikeEvent> = {},
): ShortcutLikeEvent {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    target: { tagName: 'DIV' } as unknown as EventTarget,
    ...overrides,
  }
}

describe('isEditableElement', () => {
  it('reconoce campos de formulario y contenido editable', () => {
    expect(isEditableElement({ tagName: 'input' } as unknown as EventTarget)).toBe(true)
    expect(isEditableElement({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true)
    expect(isEditableElement({ tagName: 'select' } as unknown as EventTarget)).toBe(true)
    expect(
      isEditableElement({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    ).toBe(true)
    expect(
      isEditableElement({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget),
    ).toBe(false)
    expect(isEditableElement(null)).toBe(false)
    expect(isEditableElement({} as unknown as EventTarget)).toBe(false)
  })
})

describe('resolveBuilderShortcut', () => {
  it('resuelve deshacer y rehacer con Ctrl o Cmd', () => {
    expect(resolveBuilderShortcut(keyEvent('z', { ctrlKey: true }))).toBe('undo')
    expect(resolveBuilderShortcut(keyEvent('Z', { metaKey: true }))).toBe('undo')
    expect(resolveBuilderShortcut(keyEvent('z', { ctrlKey: true, shiftKey: true }))).toBe(
      'redo',
    )
    expect(resolveBuilderShortcut(keyEvent('y', { ctrlKey: true }))).toBe('redo')
    expect(resolveBuilderShortcut(keyEvent('z', { ctrlKey: true, altKey: true }))).toBeNull()
  })

  it('resuelve duplicar, eliminar y deseleccionar fuera de campos editables', () => {
    expect(resolveBuilderShortcut(keyEvent('d', { ctrlKey: true }))).toBe('duplicate')
    expect(resolveBuilderShortcut(keyEvent('D', { metaKey: true }))).toBe('duplicate')
    expect(resolveBuilderShortcut(keyEvent('Delete'))).toBe('delete')
    expect(resolveBuilderShortcut(keyEvent('Backspace'))).toBe('delete')
    expect(resolveBuilderShortcut(keyEvent('Escape'))).toBe('deselect')
  })

  it('ignora combinaciones no asignadas', () => {
    expect(resolveBuilderShortcut(keyEvent('z'))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('d'))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('Delete', { ctrlKey: true }))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('Delete', { altKey: true }))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('Enter'))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('ArrowUp', { altKey: true }))).toBeNull()
  })

  it('no intercepta atajos cuando el foco está en un campo editable', () => {
    const input = { tagName: 'INPUT' } as unknown as EventTarget
    expect(resolveBuilderShortcut(keyEvent('z', { ctrlKey: true, target: input }))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('Delete', { target: input }))).toBeNull()
    expect(resolveBuilderShortcut(keyEvent('Escape', { target: input }))).toBeNull()
    const editable = { tagName: 'SPAN', isContentEditable: true } as unknown as EventTarget
    expect(resolveBuilderShortcut(keyEvent('Backspace', { target: editable }))).toBeNull()
  })
})

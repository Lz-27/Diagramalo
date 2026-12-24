import { describe, expect, it } from 'vitest'
import { resolveEdgeBranch } from './flowPresentation.ts'

describe('resolveEdgeBranch', () => {
  it('clasifica las etiquetas Sí/No de una decisión', () => {
    expect(resolveEdgeBranch('Sí', 'decision')).toBe('yes')
    expect(resolveEdgeBranch('No', 'decision')).toBe('no')
    expect(resolveEdgeBranch('', 'connector')).toBe('none')
  })

  it('clasifica como opción cualquier etiqueta que sale de un SEGÚN', () => {
    expect(resolveEdgeBranch('"1"', 'switch')).toBe('option')
    expect(resolveEdgeBranch('Sí', 'switch')).toBe('option')
    expect(resolveEdgeBranch('', 'switch')).toBe('none')
  })

  it('no colorea etiquetas de opciones en otros orígenes', () => {
    expect(resolveEdgeBranch('1', 'process')).toBe('none')
    expect(resolveEdgeBranch('No', 'while_loop')).toBe('no')
    expect(resolveEdgeBranch('Sí', 'while_loop')).toBe('yes')
  })
})

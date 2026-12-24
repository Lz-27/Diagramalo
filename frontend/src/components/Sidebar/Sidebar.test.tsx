import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Sidebar } from './Sidebar.tsx'
import { resolveStepLabelKeyAction } from './labelEditing.ts'

const HTML = renderToStaticMarkup(<Sidebar />)

describe('resolveStepLabelKeyAction', () => {
  it('inserta un salto de línea con Enter y crea un paso debajo con Ctrl/Meta+Enter', () => {
    expect(resolveStepLabelKeyAction({ key: 'Enter' })).toBe('newline')
    expect(resolveStepLabelKeyAction({ key: 'Enter', ctrlKey: true })).toBe('insert-after')
    expect(resolveStepLabelKeyAction({ key: 'Enter', metaKey: true })).toBe('insert-after')
    expect(resolveStepLabelKeyAction({ key: 'Enter', isComposing: true })).toBe('none')
  })

  it('reordena con Alt+↑/↓ e ignora otras teclas', () => {
    expect(resolveStepLabelKeyAction({ key: 'ArrowUp', altKey: true })).toBe('move-up')
    expect(resolveStepLabelKeyAction({ key: 'ArrowDown', altKey: true })).toBe('move-down')
    expect(resolveStepLabelKeyAction({ key: 'ArrowUp' })).toBe('none')
    expect(resolveStepLabelKeyAction({ key: 'a' })).toBe('none')
  })
})

describe('Sidebar', () => {
  it('lista los pasos de la plantilla demo en orden con su etiqueta editable multilínea', () => {
    expect(HTML).toContain('class="sidebar"')
    expect(HTML.match(/class="step-item"/g)).toHaveLength(5)
    expect(HTML.match(/<textarea/g)).toHaveLength(5)
    expect(HTML).toContain('>Inicio</textarea>')
    expect(HTML).toContain('>Ingresar datos / Ejecutar proceso</textarea>')
    expect(HTML).toContain('>¿Condición cumplida?</textarea>')
    expect(HTML).toContain('>Mostrar resultado</textarea>')
    expect(HTML).toContain('>Fin</textarea>')
    expect(HTML).toContain('Etiqueta del paso 1')
    expect(HTML).toContain('Ctrl+Enter crea el siguiente paso')
    expect(HTML).toContain('<strong>5</strong> pasos')
  })

  it('muestra los controles de rama únicamente en el paso de decisión', () => {
    expect(HTML.match(/Destino de la rama Sí del paso/g)).toHaveLength(1)
    expect(HTML.match(/Destino de la rama No del paso/g)).toHaveLength(1)
    expect(HTML).toContain('Destino de la rama Sí del paso 3')
    expect(HTML).toContain('Rutas de la decisión del paso 3')
    expect(HTML).toContain('class="form-select form-select-sm branch-field__select"')
  })

  it('ofrece acciones rápidas por paso con los extremos deshabilitados', () => {
    expect(HTML.match(/aria-label="Duplicar paso \d+"/g)).toHaveLength(5)
    expect(HTML.match(/aria-label="Eliminar paso \d+"/g)).toHaveLength(5)
    expect(HTML).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Subir paso 1"/)
    expect(HTML).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Bajar paso 5"/)
    expect(HTML).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Bajar paso 1"/)
  })

  it('incluye el compositor rápido con las 32 figuras agrupadas por categoría', () => {
    expect(HTML).toContain('id="new-step-label"')
    const optionGroups = HTML.match(/<optgroup[\s\S]*?<\/optgroup>/g) ?? []
    expect(optionGroups).toHaveLength(8)
    expect(optionGroups.join('').match(/<option value=/g)).toHaveLength(32)
    expect(HTML).toContain('<option value="decision">Decisión</option>')
    expect(HTML).toContain('<option value="switch">SEGÚN (SWITCH)</option>')
    expect(HTML).toContain('<option value="for_loop">PARA (FOR)</option>')
    expect(HTML).toContain('<option value="while_loop">MIENTRAS (WHILE)</option>')
    expect(HTML).toContain('<option value="do_while_loop">HACER MIENTRAS (DO WHILE)</option>')
    expect(HTML).toContain('Enter o Tab agregan el paso')
    expect(HTML).toContain('Ctrl+Enter crea el siguiente')
  })

  it('mantiene cerrado el selector de figuras hasta abrir uno', () => {
    expect(HTML).not.toContain('class="shape-picker"')
    expect(HTML).toContain('aria-expanded="false"')
  })
})

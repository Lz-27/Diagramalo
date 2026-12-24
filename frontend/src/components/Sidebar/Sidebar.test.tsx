import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Sidebar } from './Sidebar.tsx'

const HTML = renderToStaticMarkup(<Sidebar />)

describe('Sidebar', () => {
  it('lista los pasos de la plantilla demo en orden con su etiqueta editable', () => {
    expect(HTML).toContain('class="sidebar"')
    expect(HTML.match(/class="step-item"/g)).toHaveLength(5)
    expect(HTML).toContain('value="Inicio"')
    expect(HTML).toContain('value="Ingresar datos / Ejecutar proceso"')
    expect(HTML).toContain('value="¿Condición cumplida?"')
    expect(HTML).toContain('value="Mostrar resultado"')
    expect(HTML).toContain('value="Fin"')
    expect(HTML).toContain('Etiqueta del paso 1')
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
  })

  it('mantiene cerrado el selector de figuras hasta abrir uno', () => {
    expect(HTML).not.toContain('class="shape-picker"')
    expect(HTML).toContain('aria-expanded="false"')
  })
})

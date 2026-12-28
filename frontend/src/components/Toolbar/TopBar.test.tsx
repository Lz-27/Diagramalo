import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../../shared/theme/AppearanceProvider.tsx'
import { TopBar } from './TopBar.tsx'

const HTML = renderToStaticMarkup(<TopBar pushToast={() => undefined} />)

describe('TopBar', () => {
  it('muestra el título editable del diagrama actual', () => {
    expect(HTML).toContain('id="diagram-title"')
    expect(HTML).toContain('aria-label="Título del diagrama"')
    expect(HTML).toContain('value="Flujo de referencia"')
    expect(HTML).toContain('Diagramalo · Constructor de flujos')
  })

  it('incluye el selector de orientación Vertical TB / Horizontal LR', () => {
    expect(HTML).toContain('aria-label="Orientación del diagrama"')
    expect(HTML).toContain('aria-label="Vertical (TB)"')
    expect(HTML).toContain('aria-label="Horizontal (LR)"')
    const vertical = /<button[^>]*aria-label="Vertical \(TB\)"[^>]*>/.exec(HTML)?.[0] ?? ''
    const horizontal =
      /<button[^>]*aria-label="Horizontal \(LR\)"[^>]*>/.exec(HTML)?.[0] ?? ''
    expect(vertical).toContain('aria-pressed="true"')
    expect(horizontal).toContain('aria-pressed="false"')
  })

  it('ofrece los cuatro temas del catálogo en el selector', () => {
    expect(HTML).toContain('aria-label="Tema del diagrama"')
    for (const themeId of [
      'corporate-blue',
      'clean-slate',
      'minimal-gray',
      'emerald-ops',
    ]) {
      expect(HTML).toContain(`<option value="${themeId}"`)
    }
    expect(HTML).toMatch(/<option value="corporate-blue"[^>]*selected=""/)
  })

  it('presenta los botones de demo, JSON y exportaciones binarias', () => {
    expect(HTML).toContain('Cargar demo')
    expect(HTML).toContain('Importar JSON')
    expect(HTML).toContain('Exportar JSON')
    expect(HTML).toContain('Exportar proyecto')
    expect(HTML).toContain('aria-label="Exportar proyecto completo (JSON)"')
    expect(HTML).toContain('Word (.docx)')
    expect(HTML).toContain('Dia (.dia)')
    expect(HTML).toContain('aria-label="Exportar Word (.docx)"')
    expect(HTML).toContain('aria-label="Exportar Dia (.dia)"')
    expect(HTML).toContain('accept=".json,application/json"')
  })

  it('deshabilita deshacer y rehacer cuando no hay historial', () => {
    expect(HTML).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Deshacer"/)
    expect(HTML).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Rehacer"/)
  })

  it('integra navegación, tema de interfaz y menú de cuenta con sesión activa', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/app/flujos']}>
        <AppearanceProvider initialTheme="light" persist={false}>
          <AuthProvider initialUser={makeAuthUser({ fullName: 'Ana Torres' })}>
            <TopBar pushToast={() => undefined} />
          </AuthProvider>
        </AppearanceProvider>
      </MemoryRouter>,
    )
    expect(html).toContain('aria-label="Navegación y cuenta"')
    expect(html).toContain('aria-label="Volver a mis proyectos"')
    expect(html).toContain('href="/app"')
    expect(html).toContain('Apariencia de la interfaz: Blanco')
    expect(html).toContain('Ana Torres')
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).toContain('user-menu__trigger')
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { PublicLayout } from '../app/layouts/PublicLayout.tsx'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../shared/theme/AppearanceProvider.tsx'
import { LandingPage } from './LandingPage.tsx'

function renderLanding(
  entry = '/',
  initialUser?: ReturnType<typeof makeAuthUser>,
) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AppearanceProvider initialTheme="light" persist={false}>
        <AuthProvider initialUser={initialUser}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </AppearanceProvider>
    </MemoryRouter>,
  )
}

describe('LandingPage pública', () => {
  it('muestra cabecera, navegación, selector de temas y pie', () => {
    const html = renderLanding()
    expect(html).toContain('Saltar al contenido principal')
    expect(html).toContain('aria-label="Navegación principal"')
    expect(html).toContain('Herramientas')
    expect(html).toContain('Plantillas')
    expect(html).toContain('Hoja de ruta')
    expect(html).toContain('Apariencia de la interfaz')
    expect(html).toContain('Iniciar sesión')
    expect(html).toContain('Registrarse')
    expect(html).toContain('© 2026 Diagramalo')
    expect(html).toContain('Explorar la suite')
    expect(html).toContain('Acceso a la cuenta')
  })

  it('presenta el hero, las llamadas a la acción y la vista previa accesible', () => {
    const html = renderLanding()
    expect(html).toContain('Diagramas profesionales')
    expect(html).toContain('Crear cuenta gratis')
    expect(html).toContain('/registro?next=%2Fapp%2Fflujos')
    expect(html).toContain('/login?next=%2Fapp%2Fflujos')
    expect(html).toContain('role="img"')
    expect(html).toContain('panel de pasos con Inicio, Recibir solicitud')
    expect(html).toContain('32 figuras ISO')
    expect(html).toContain('3 temas de interfaz')
    expect(html).toContain('Pasos del flujo')
    expect(html).toContain('Recibir solicitud')
    expect(html).toContain('¿Solicitud completa?')
    expect(html).toContain('Solicitar datos')
    expect(html).toContain('hero-flow__svg')
    expect(html).toContain('hero-flow-arrow')
    expect(html).toContain('Auto-layout activo')
    expect(html).toContain('100%')
  })

  it('muestra el catálogo completo con estado y destino de cada herramienta', () => {
    const html = renderLanding()
    expect(html).toContain('Mostrando <strong>5</strong> de 5')
    for (const name of [
      'Diagramas de Flujo',
      'Entidad-Relación Chen',
      'UML Clases',
      'UML Casos de Uso',
      'UML Secuencia',
    ]) {
      expect(html).toContain(name)
    }
    expect(html).toContain('href="/login?next=%2Fapp%2Fflujos"')
    expect(html).toContain('Usar herramienta')
    expect(html).toContain('Próximamente')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*title="Esta herramienta llegará/)
    expect(html).toContain('aria-label="Filtrar herramientas"')
    expect(html).toContain('for="tool-search"')
    expect(html).toContain('id="tool-search"')
    expect(html).toContain('Word (.docx)')
    expect(html).toContain('SQL DDL')
  })

  it('incluye la comparativa con Visio, la hoja de ruta y el contenedor extensible', () => {
    const html = renderLanding()
    expect(html).toContain('Comparación de capacidades entre Microsoft Visio y Diagramalo')
    expect(html).toContain('Auto-layout ELK.js')
    expect(html).toContain('Hoja de ruta pública')
    expect(html).toContain('Fase 1')
    expect(html).toContain('Fase 7')
    expect(html).toContain('data-slot="landing-future"')
    expect(html).toContain('id="herramientas"')
    expect(html).toContain('id="diferenciadores"')
    expect(html).toContain('id="hoja-de-ruta"')
  })

  it('adapta la experiencia cuando el usuario ya tiene sesión', () => {
    const html = renderLanding('/', makeAuthUser({ fullName: 'Ana Torres' }))
    expect(html).toContain('Mis proyectos')
    expect(html).toContain('Ana Torres')
    expect(html).toContain('href="/app/flujos"')
    expect(html).not.toContain('href="/login?next=%2Fapp%2Fflujos"')
    expect(html).toContain('Hola, Ana.')
    expect(html).toContain('Abrir mis proyectos')
  })
})

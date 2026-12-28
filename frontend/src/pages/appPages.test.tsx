import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppLayout } from '../app/layouts/AppLayout.tsx'
import { PublicLayout } from '../app/layouts/PublicLayout.tsx'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../shared/theme/AppearanceProvider.tsx'
import { DashboardPage } from './DashboardPage.tsx'
import { NotFoundPage } from './NotFoundPage.tsx'
import { PlantillasPage } from './PlantillasPage.tsx'
import { ProfilePage } from './ProfilePage.tsx'
import { SharedDiagramPage } from './SharedDiagramPage.tsx'
import { ToolRoutePage } from './ToolRoutePage.tsx'

function renderWithProviders(
  entry: string,
  element: ReactNode,
  initialUser: ReturnType<typeof makeAuthUser> = makeAuthUser(),
) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AppearanceProvider initialTheme="light" persist={false}>
        <AuthProvider initialUser={initialUser}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/app" element={<DashboardPage />} />
              <Route path="/app/perfil" element={<ProfilePage />} />
            </Route>
            <Route path="/app/:toolKind" element={<ToolRoutePage />} />
            <Route path="/extra" element={element} />
          </Routes>
        </AuthProvider>
      </AppearanceProvider>
    </MemoryRouter>,
  )
}

describe('DashboardPage', () => {
  it('muestra la cabecera privada, saludo, proyecto inicial y herramientas', () => {
    const html = renderWithProviders('/app', <span />, makeAuthUser({ fullName: 'Ana Torres' }))
    expect(html).toContain('Saltar al contenido principal')
    expect(html).toContain('aria-label="Navegación de la aplicación"')
    expect(html).toContain('Mis proyectos')
    expect(html).toContain('Editor de flujos')
    expect(html).toContain('Mi perfil')
    expect(html).toContain('Hola, Ana')
    expect(html).toContain('Nuevo proyecto')
    expect(html).toContain('Proyecto 1')
    expect(html).toContain('Proyecto activo')
    expect(html).toContain('Abrir en el editor')
    expect(html).toContain('Renombrar Proyecto 1')
    expect(html).toContain('Eliminar Proyecto 1')
    expect(html).toMatch(/<button[^>]*title="Debe quedar al menos un proyecto"/)
    expect(html).toContain('Herramientas de la suite')
    expect(html).toContain('Diagramas de Flujo')
    expect(html).toContain('Entidad-Relación Chen')
    expect(html).toContain('href="/app/flujos"')
    expect(html).toContain('Cuenta y apariencia')
    expect(html).not.toContain('href="/admin"')
  })

  it('añade el acceso a administración solo con permiso de usuarios', () => {
    const adminHtml = renderWithProviders(
      '/app',
      <span />,
      makeAuthUser({ role: 'admin' }),
    )
    expect(adminHtml).toContain('href="/admin"')
    expect(adminHtml).toContain('Administración')
  })
})

describe('ProfilePage', () => {
  it('muestra identidad, datos editables, temas y cambio de contraseña', () => {
    const html = renderWithProviders(
      '/app/perfil',
      <span />,
      makeAuthUser({ fullName: 'Ana Torres', identifier: '12345678', role: 'admin' }),
    )
    expect(html).toContain('Mi perfil')
    expect(html).toContain('Ana Torres')
    expect(html).toContain('ana@example.com')
    expect(html).toContain('Administrador')
    expect(html).toContain('Plan Free')
    expect(html).toContain('Activo')
    expect(html).toContain('id="profile-full-name"')
    expect(html).toContain('id="profile-identifier"')
    expect(html).toContain('id="profile-avatar-url"')
    expect(html).toContain('Datos personales')
    expect(html).toContain('Apariencia de la interfaz')
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('Blanco')
    expect(html).toContain('Oscuro')
    expect(html).toContain('Azul marino')
    expect(html).toContain('Tema actual:')
    expect(html).toContain('Cambiar contraseña')
    expect(html).toContain('id="profile-current-password"')
    expect(html).toContain('id="profile-new-password"')
    expect(html).toContain('id="profile-confirm-password"')
    expect(html).not.toContain('Tu cuenta usa una contraseña inicial')
  })

  it('avisa cuando la cuenta debe cambiar la contraseña inicial', () => {
    const html = renderWithProviders(
      '/app/perfil',
      <span />,
      makeAuthUser({ mustChangePassword: true }),
    )
    expect(html).toContain('Tu cuenta usa una contraseña inicial')
  })
})

describe('ToolRoutePage', () => {
  it('muestra el aviso de próxima entrega para herramientas no disponibles', () => {
    const html = renderWithProviders('/app/er-chen', <span />)
    expect(html).toContain('Entidad-Relación Chen todavía no está disponible')
    expect(html).toContain('Próximamente')
    expect(html).toContain('Abrir Diagramas de Flujo')
    expect(html).toContain('Volver a mis proyectos')
  })

  it('informa cuando el identificador de herramienta no existe', () => {
    const html = renderWithProviders('/app/no-existe', <span />)
    expect(html).toContain('Herramienta no encontrada')
  })
})

describe('Páginas públicas auxiliares', () => {
  it('renderiza el 404 con enlaces de vuelta', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    )
    expect(html).toContain('Error 404')
    expect(html).toContain('Esta página no existe')
    expect(html).toContain('href="/"')
  })

  it('muestra los marcadores de plantillas y enlace compartido con el marco público', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/plantillas']}>
        <AppearanceProvider initialTheme="light" persist={false}>
          <AuthProvider>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/plantillas" element={<PlantillasPage />} />
                <Route path="/s/:slug" element={<SharedDiagramPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </AppearanceProvider>
      </MemoryRouter>,
    )
    expect(html).toContain('Plantillas reutilizables, en camino')
    expect(html).toContain('Navegación principal')

    const shared = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/s/mi-flujo']}>
        <AppearanceProvider initialTheme="light" persist={false}>
          <AuthProvider>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/s/:slug" element={<SharedDiagramPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </AppearanceProvider>
      </MemoryRouter>,
    )
    expect(shared).toContain('Los enlaces compartidos llegarán pronto')
    expect(shared).toContain('/s/mi-flujo')
  })
})

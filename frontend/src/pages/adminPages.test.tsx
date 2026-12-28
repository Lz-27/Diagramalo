import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminLayout } from '../app/layouts/AdminLayout.tsx'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../shared/theme/AppearanceProvider.tsx'
import { AdminAuditPage } from './admin/AdminAuditPage.tsx'
import { AdminOverviewPage } from './admin/AdminOverviewPage.tsx'
import { AdminUsersPage } from './admin/AdminUsersPage.tsx'

function renderAdmin(
  entry: string,
  initialUser: ReturnType<typeof makeAuthUser>,
) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AppearanceProvider initialTheme="light" persist={false}>
        <AuthProvider initialUser={initialUser}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/usuarios" element={<AdminUsersPage />} />
              <Route path="/admin/auditoria" element={<AdminAuditPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </AppearanceProvider>
    </MemoryRouter>,
  )
}

describe('AdminLayout', () => {
  it('filtra las pestañas según los permisos del rol', () => {
    const superHtml = renderAdmin('/admin', makeAuthUser({ role: 'superadmin' }))
    expect(superHtml).toContain('aria-label="Secciones de administración"')
    expect(superHtml).toContain('href="/admin/usuarios"')
    expect(superHtml).toContain('href="/admin/auditoria"')
    expect(superHtml).toContain('Mis proyectos')

    const adminHtml = renderAdmin('/admin/usuarios', makeAuthUser({ role: 'admin' }))
    expect(adminHtml).toContain('href="/admin/usuarios"')
    expect(adminHtml).not.toContain('href="/admin/auditoria"')
  })
})

describe('AdminOverviewPage', () => {
  it('muestra el estado inicial de carga sin lanzar peticiones en SSR', () => {
    const html = renderAdmin('/admin', makeAuthUser({ role: 'superadmin' }))
    expect(html).toContain('Resumen global')
    expect(html).toContain('Cargando métricas')
  })
})

describe('AdminUsersPage', () => {
  it('muestra el estado inicial de carga del listado', () => {
    const html = renderAdmin('/admin/usuarios', makeAuthUser({ role: 'admin' }))
    expect(html).toContain('Usuarios')
    expect(html).toContain('Cargando usuarios')
  })
})

describe('AdminAuditPage', () => {
  it('explica que la auditoría se activa en la Fase 6', () => {
    const html = renderAdmin(
      '/admin/auditoria',
      makeAuthUser({ role: 'superadmin' }),
    )
    expect(html).toContain('Auditoría')
    expect(html).toContain('Registro de auditoría en preparación')
    expect(html).toContain('audit:read')
    expect(html).toContain('Fase 6')
  })
})

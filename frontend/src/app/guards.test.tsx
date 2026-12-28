import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { PermissionGate } from '../shared/auth/PermissionGate.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { useAuth } from '../shared/auth/useAuth.ts'
import { ProtectedRoute } from './ProtectedRoute.tsx'
import { RoleRoute } from './RoleRoute.tsx'
import { canAccessWithPermission, loginRedirectPath } from './routeUtils.ts'

function Probe() {
  const { status, hasPermission } = useAuth()
  return (
    <span>
      {status}:{String(hasPermission('users:read'))}
    </span>
  )
}

describe('ProtectedRoute y RoleRoute', () => {
  it('construye la redirección a login preservando ruta, query y hash', () => {
    expect(loginRedirectPath({ pathname: '/app/flujos' })).toBe(
      '/login?next=%2Fapp%2Fflujos',
    )
    expect(
      loginRedirectPath({ pathname: '/app/p/9', search: '?tab=datos', hash: '#capas' }),
    ).toBe('/login?next=%2Fapp%2Fp%2F9%3Ftab%3Ddatos%23capas')
  })

  it('no renderiza contenido protegido sin sesión', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/app']}>
        <AuthProvider>
          <ProtectedRoute />
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(html).toBe('')
  })

  it('evalúa permisos por rol para la guardia de administración', () => {
    expect(canAccessWithPermission(makeAuthUser(), 'users:read')).toBe(false)
    expect(canAccessWithPermission(makeAuthUser({ role: 'admin' }), 'users:read')).toBe(
      true,
    )
    expect(
      canAccessWithPermission(makeAuthUser({ role: 'admin' }), 'analytics:view_global'),
    ).toBe(false)
    expect(
      canAccessWithPermission(makeAuthUser({ role: 'superadmin' }), 'audit:read'),
    ).toBe(true)
    expect(canAccessWithPermission(null, 'users:read')).toBe(false)
  })

  it('muestra un aviso 403 cuando falta el permiso y respeta el indicado', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/admin/usuarios']}>
        <AuthProvider initialUser={makeAuthUser()}>
          <RoleRoute permission="users:read">
            <p>Contenido admin</p>
          </RoleRoute>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(html).toContain('Acceso restringido')
    expect(html).toContain('users:read')
    expect(html).not.toContain('Contenido admin')

    const allowed = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/admin/usuarios']}>
        <AuthProvider initialUser={makeAuthUser({ role: 'admin' })}>
          <RoleRoute permission="users:read">
            <p>Contenido admin</p>
          </RoleRoute>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(allowed).toContain('Contenido admin')
  })
})

describe('AuthProvider y PermissionGate', () => {
  it('expone el estado y permisos del usuario en SSR', () => {
    const adminHtml = renderToStaticMarkup(
      <AuthProvider initialUser={makeAuthUser({ role: 'admin' })}>
        <Probe />
      </AuthProvider>,
    )
    expect(adminHtml).toBe('<span>authenticated:true</span>')

    const anonymousHtml = renderToStaticMarkup(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    expect(anonymousHtml).toBe('<span>anonymous:false</span>')
  })

  it('renderiza contenido solo con el permiso requerido', () => {
    const permitted = renderToStaticMarkup(
      <AuthProvider initialUser={makeAuthUser({ role: 'admin' })}>
        <PermissionGate permission="users:read">
          <span>Panel de usuarios</span>
        </PermissionGate>
      </AuthProvider>,
    )
    expect(permitted).toBe('<span>Panel de usuarios</span>')

    const denied = renderToStaticMarkup(
      <AuthProvider initialUser={makeAuthUser()}>
        <PermissionGate permission="users:read" fallback={<em>Sin acceso</em>}>
          <span>Panel de usuarios</span>
        </PermissionGate>
      </AuthProvider>,
    )
    expect(denied).toBe('<em>Sin acceso</em>')
  })

  it('useAuth falla explícitamente fuera de AuthProvider', () => {
    expect(() => renderToStaticMarkup(<Probe />)).toThrow(/AuthProvider/)
  })
})

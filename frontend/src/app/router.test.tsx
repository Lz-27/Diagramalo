import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../shared/theme/AppearanceProvider.tsx'
import { AppRoutes } from './router.tsx'

function renderAt(entry: string, initialUser?: ReturnType<typeof makeAuthUser>) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AppearanceProvider initialTheme="light" persist={false}>
        <AuthProvider initialUser={initialUser}>
          <AppRoutes />
        </AuthProvider>
      </AppearanceProvider>
    </MemoryRouter>,
  )
}

describe('AppRoutes', () => {
  it('sirve la portada pública y las rutas públicas', () => {
    const landing = renderAt('/')
    expect(landing).toContain('Diagramas profesionales')
    expect(landing).toContain('Navegación principal')

    expect(renderAt('/plantillas')).toContain('Plantillas reutilizables, en camino')
    expect(renderAt('/s/demo')).toContain('Los enlaces compartidos llegarán pronto')
    expect(renderAt('/ruta-inexistente')).toContain('Error 404')
  })

  it('sirve las páginas de acceso con el marco de autenticación', () => {
    expect(renderAt('/login')).toContain('Inicia sesión')
    expect(renderAt('/registro')).toContain('Crea tu cuenta')
    expect(renderAt('/recuperar')).toContain('¿Olvidaste tu contraseña?')
    expect(renderAt('/auth/oauth/callback')).toContain('Falta el código de autorización')
  })

  it('protege la zona privada y redirige a login sin sesión', () => {
    const html = renderAt('/app')
    expect(html).not.toContain('Nuevo proyecto')
    expect(html).not.toContain('Inicio de sesión')
  })

  it('muestra el dashboard y la herramienta en camino con sesión activa', () => {
    const dashboard = renderAt('/app', makeAuthUser({ fullName: 'Ana Torres' }))
    expect(dashboard).toContain('Hola, Ana')
    expect(dashboard).toContain('Proyecto 1')

    const comingSoon = renderAt('/app/uml-class', makeAuthUser())
    expect(comingSoon).toContain('UML Clases todavía no está disponible')
  })

  it('restringe /admin según el rol autenticado', () => {
    const userAdmin = renderAt('/admin', makeAuthUser())
    expect(userAdmin).toContain('Acceso restringido')
    expect(userAdmin).toContain('analytics:view_global')

    const superAdmin = renderAt('/admin', makeAuthUser({ role: 'superadmin' }))
    expect(superAdmin).toContain('Resumen global')
    expect(superAdmin).toContain('Cargando métricas')

    const auditor = renderAt('/admin/auditoria', makeAuthUser({ role: 'admin' }))
    expect(auditor).toContain('Acceso restringido')
    expect(auditor).toContain('audit:read')
  })
})

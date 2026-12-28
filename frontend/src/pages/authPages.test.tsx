import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthLayout } from '../app/layouts/AuthLayout.tsx'
import { AuthProvider } from '../shared/auth/AuthProvider.tsx'
import { makeAuthUser } from '../shared/auth/authTestUtils.ts'
import { AppearanceProvider } from '../shared/theme/AppearanceProvider.tsx'
import { LoginPage } from './LoginPage.tsx'
import { OAuthCallbackPage } from './OAuthCallbackPage.tsx'
import { RecoverPage } from './RecoverPage.tsx'
import { RegisterPage } from './RegisterPage.tsx'

function renderAuthRoute(entry: string, initialUser?: ReturnType<typeof makeAuthUser>) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[entry]}>
      <AppearanceProvider initialTheme="light" persist={false}>
        <AuthProvider initialUser={initialUser}>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/registro" element={<RegisterPage />} />
              <Route path="/recuperar" element={<RecoverPage />} />
              <Route path="/auth/oauth/callback" element={<OAuthCallbackPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </AppearanceProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('AuthLayout', () => {
  it('muestra la marca, el selector de temas y el pie de página', () => {
    const html = renderAuthRoute('/login')
    expect(html).toContain('brand-mark')
    expect(html).toContain('Volver al inicio')
    expect(html).toContain('Apariencia de la interfaz')
    expect(html).toContain('role="group"')
    expect(html).toContain('Blanco')
    expect(html).toContain('Azul marino')
    expect(html).toContain('32 figuras')
    expect(html).toContain('© 2026 Diagramalo')
  })
})

describe('LoginPage', () => {
  it('renderiza identificador, contraseña, enlaces con next y OAuth desactivado', () => {
    const html = renderAuthRoute('/login?next=%2Fapp%2Fflujos')
    expect(html).toContain('Inicia sesión')
    expect(html).toContain('Correo o identificador/DNI')
    expect(html).toContain('autoComplete="username"')
    expect(html).toContain('autoComplete="current-password"')
    expect(html).toContain('Mostrar contraseña')
    expect(html).toContain('/registro?next=%2Fapp%2Fflujos')
    expect(html).toContain('/recuperar?next=%2Fapp%2Fflujos')
    expect(html).toContain('Google no configurado en este entorno')
    expect(html).toContain('GitHub no configurado en este entorno')
    expect(html).toContain('No configurado')
  })

  it('muestra el aviso de error OAuth recibido por query string', () => {
    const html = renderAuthRoute('/login?oauthError=state-invalido&next=%2Fapp')
    expect(html).toContain('role="alert"')
    expect(html).toContain('caducó o no es válido')
  })

  it('habilita el botón OAuth cuando el entorno lo declara configurado', () => {
    vi.stubEnv('VITE_GOOGLE_OAUTH_ENABLED', 'true')
    const html = renderAuthRoute('/login?next=%2Fapp%2Fperfil')
    expect(html).toContain(
      'href="/api/auth/oauth/google/start?next=%2Fapp%2Fperfil"',
    )
    expect(html).toContain('Continuar con Google')
    expect(html).toContain('GitHub no configurado en este entorno')
  })

  it('redirige fuera del formulario si ya existe sesión activa', () => {
    const html = renderAuthRoute('/login', makeAuthUser())
    expect(html).not.toContain('Inicia sesión')
    expect(html).not.toContain('login-identifier')
  })
})

describe('RegisterPage', () => {
  it('incluye todos los campos de registro y el enlace de vuelta a login', () => {
    const html = renderAuthRoute('/registro?next=%2Fapp%2Fperfil')
    expect(html).toContain('Crea tu cuenta')
    for (const id of [
      'register-name',
      'register-email',
      'register-identifier',
      'register-password',
      'register-confirm',
    ]) {
      expect(html).toContain(`id="${id}"`)
    }
    expect(html).toContain('autoComplete="new-password"')
    expect(html).toContain('/login?next=%2Fapp%2Fperfil')
    expect(html).toContain('Identificador o DNI')
  })
})

describe('RecoverPage', () => {
  it('renderiza el formulario de recuperación y el enlace a login', () => {
    const html = renderAuthRoute('/recuperar')
    expect(html).toContain('¿Olvidaste tu contraseña?')
    expect(html).toContain('id="recover-identifier"')
    expect(html).toContain('Enviar instrucciones')
    expect(html).toContain('href="/login"')
  })
})

describe('OAuthCallbackPage', () => {
  it('informa cuando falta el código OAuth sin lanzar peticiones', () => {
    const html = renderAuthRoute('/auth/oauth/callback')
    expect(html).toContain('No se pudo iniciar sesión')
    expect(html).toContain('Falta el código de autorización OAuth')
    expect(html).toContain('href="/login"')
  })

  it('muestra el estado de carga mientras canjea el código', () => {
    const html = renderAuthRoute('/auth/oauth/callback?code=abc&next=%2Fapp')
    expect(html).toContain('Completando tu sesión')
    expect(html).toContain('Estamos validando tu cuenta')
  })
})

import { describe, expect, it } from 'vitest'
import {
  AuthApiError,
  isOAuthProviderEnabled,
  oauthStartUrl,
} from './authClient.ts'
import {
  authErrorMessage,
  authPathWithNext,
  oauthErrorMessage,
} from './authFormUtils.ts'

describe('authFormUtils', () => {
  it('construye enlaces de acceso preservando next solo si es necesario', () => {
    expect(authPathWithNext('/registro', '/app')).toBe('/registro')
    expect(authPathWithNext('/registro', '/app/flujos')).toBe(
      '/registro?next=%2Fapp%2Fflujos',
    )
    expect(authPathWithNext('/recuperar', '/admin/usuarios')).toBe(
      '/recuperar?next=%2Fadmin%2Fusuarios',
    )
  })

  it('extrae mensajes legibles de errores de API o genéricos', () => {
    expect(authErrorMessage(new AuthApiError('Credenciales inválidas.', 401), 'x')).toBe(
      'Credenciales inválidas.',
    )
    expect(authErrorMessage(new Error('Fallo de red'), 'x')).toBe('Fallo de red')
    expect(authErrorMessage('desconocido', 'Mensaje de respaldo')).toBe(
      'Mensaje de respaldo',
    )
  })

  it('traduce los códigos oauthError del backend', () => {
    expect(oauthErrorMessage(null)).toBeNull()
    expect(oauthErrorMessage('')).toBeNull()
    expect(oauthErrorMessage('state-invalido')).toContain('caducó')
    expect(oauthErrorMessage('no-se-pudo-completar')).toContain('No se pudo completar')
    expect(oauthErrorMessage('cuenta-no-disponible')).toContain('cuenta')
    expect(oauthErrorMessage('access_denied')).toContain('Cancelaste')
    expect(oauthErrorMessage('m=access_denied')).toContain('Cancelaste')
    expect(oauthErrorMessage('otro-error')).toContain('otro-error')
  })

  it('habilita OAuth solo con la variable de entorno explícita', () => {
    expect(isOAuthProviderEnabled('google', {})).toBe(false)
    expect(isOAuthProviderEnabled('google', { VITE_GOOGLE_OAUTH_ENABLED: 'false' })).toBe(
      false,
    )
    expect(isOAuthProviderEnabled('google', { VITE_GOOGLE_OAUTH_ENABLED: 'true' })).toBe(
      true,
    )
    expect(isOAuthProviderEnabled('github', { VITE_GITHUB_OAUTH_ENABLED: '1' })).toBe(true)
    expect(oauthStartUrl('github', '/app')).toBe(
      '/api/auth/oauth/github/start?next=%2Fapp',
    )
  })
})

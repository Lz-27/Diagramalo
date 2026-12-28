import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AuthApiError,
  exchangeOAuthCode,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchCurrentUser,
  loginUser,
  oauthStartUrl,
  recoverPassword,
  registerUser,
  safeNextPath,
  updateAdminUser,
  updateProfile,
  userHasPermission,
} from './authClient.ts'
import { makeAuthUser } from './authTestUtils.ts'
import {
  AUTH_TOKEN_STORAGE_KEY,
  getAccessToken,
  readStoredToken,
  setAccessToken,
} from './tokenStore.ts'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function lastRequest(fetchImpl: ReturnType<typeof vi.fn<typeof fetch>>) {
  const call = fetchImpl.mock.calls[0]
  return {
    url: call[0] as string,
    init: call[1] as RequestInit,
    headers: (call[1] as RequestInit).headers as Record<string, string>,
  }
}

const USER = makeAuthUser()

afterEach(() => {
  setAccessToken(null)
})

describe('authClient', () => {
  it('solo acepta rutas next internas y seguras', () => {
    expect(safeNextPath('/app/flujos?x=1')).toBe('/app/flujos?x=1')
    expect(safeNextPath('/app/p/42#top')).toBe('/app/p/42#top')
    expect(safeNextPath('/admin/usuarios')).toBe('/admin/usuarios')
    expect(safeNextPath(undefined)).toBe('/app')
    expect(safeNextPath('')).toBe('/app')
    expect(safeNextPath('https://evil.example/app')).toBe('/app')
    expect(safeNextPath('//evil.example')).toBe('/app')
    expect(safeNextPath('/\\evil')).toBe('/app')
    expect(safeNextPath('/app\nSet-Cookie: x')).toBe('/app')
  })

  it('evalúa permisos RBAC incluyendo el comodín *', () => {
    expect(userHasPermission(USER, 'diagrams:export')).toBe(true)
    expect(userHasPermission(USER, 'users:read')).toBe(false)
    expect(userHasPermission({ permissions: ['*'] }, 'users:manage_roles')).toBe(true)
    expect(userHasPermission(null, 'diagrams:export')).toBe(false)
  })

  it('construye la URL de inicio OAuth con next saneado', () => {
    expect(oauthStartUrl('google', '/app/perfil')).toBe(
      '/api/auth/oauth/google/start?next=%2Fapp%2Fperfil',
    )
    expect(oauthStartUrl('github', 'https://evil.example')).toBe(
      '/api/auth/oauth/github/start?next=%2Fapp',
    )
  })

  it('inicia sesión con correo o identificador y devuelve el token y usuario', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      jsonResponse({ accessToken: 'jwt-abc', tokenType: 'bearer', user: USER }),
    )

    const session = await loginUser(
      { identifier: '12345678', password: 'secreto123' },
      { fetchImpl },
    )

    expect(session.accessToken).toBe('jwt-abc')
    expect(session.user.email).toBe('ana@example.com')
    const { url, init, headers } = lastRequest(fetchImpl)
    expect(url).toBe('/api/auth/login')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ identifier: '12345678', password: 'secreto123' }))
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Authorization).toBeUndefined()
  })

  it('propaga el detalle legible de FastAPI como AuthApiError', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      jsonResponse({ detail: 'Credenciales inválidas.' }, 401),
    )

    await expect(
      loginUser({ identifier: 'ana@example.com', password: 'mala' }, { fetchImpl }),
    ).rejects.toMatchObject({
      name: 'AuthApiError',
      status: 401,
      message: 'Credenciales inválidas.',
    })
  })

  it('registra cuentas nuevas y recupera contraseña', async () => {
    const registerFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse({ accessToken: 'jwt-new', tokenType: 'bearer', user: USER }, 201),
    )
    const session = await registerUser(
      {
        email: 'ana@example.com',
        password: 'secreto123',
        fullName: 'Ana Torres',
        identifier: '12345678',
      },
      { fetchImpl: registerFetch },
    )
    expect(session.accessToken).toBe('jwt-new')
    expect(lastRequest(registerFetch).url).toBe('/api/auth/register')

    const recoverFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse({ ok: true, message: 'Revisa tu correo.' }),
    )
    const recovery = await recoverPassword('ana@example.com', {
      fetchImpl: recoverFetch,
    })
    expect(recovery).toEqual({ ok: true, message: 'Revisa tu correo.' })
    expect(lastRequest(recoverFetch).url).toBe('/api/auth/recover')
    expect(lastRequest(recoverFetch).init.body).toBe(
      JSON.stringify({ identifier: 'ana@example.com' }),
    )
  })

  it('adjunta el Bearer token en /me y en el perfil', async () => {
    setAccessToken('jwt-123')
    const meFetch = vi.fn<typeof fetch>(async () => jsonResponse({ user: USER }))
    const me = await fetchCurrentUser({ fetchImpl: meFetch })
    expect(me.id).toBe(7)
    expect(lastRequest(meFetch).url).toBe('/api/auth/me')
    expect(lastRequest(meFetch).headers.Authorization).toBe('Bearer jwt-123')

    const profileFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse({ user: { ...USER, fullName: 'Ana T.' } }),
    )
    const updated = await updateProfile(
      { fullName: 'Ana T.', uiTheme: 'navy' },
      { fetchImpl: profileFetch },
    )
    expect(updated.fullName).toBe('Ana T.')
    const profileRequest = lastRequest(profileFetch)
    expect(profileRequest.url).toBe('/api/profile')
    expect(profileRequest.init.method).toBe('PATCH')
    expect(profileRequest.headers.Authorization).toBe('Bearer jwt-123')
    expect(profileRequest.init.body).toBe(
      JSON.stringify({ fullName: 'Ana T.', uiTheme: 'navy' }),
    )
  })

  it('canjea el código OAuth y sanea el next devuelto', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        accessToken: 'jwt-oauth',
        tokenType: 'bearer',
        user: USER,
        next: '//evil.example',
      }),
    )
    const result = await exchangeOAuthCode('codigo-1', { fetchImpl })
    expect(result.next).toBe('/app')
    expect(result.accessToken).toBe('jwt-oauth')
    const { url, init, headers } = lastRequest(fetchImpl)
    expect(url).toBe('/api/auth/oauth/exchange')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ code: 'codigo-1' }))
    expect(headers.Authorization).toBeUndefined()
  })

  it('consulta y actualiza usuarios desde la API administrativa con JWT', async () => {
    setAccessToken('jwt-admin')
    const overviewFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        stats: { users: 2, byRole: { user: 2 }, byPlan: { free: 2 } },
        note: 'ok',
      }),
    )
    const overview = await fetchAdminOverview({ fetchImpl: overviewFetch })
    expect(overview.stats.users).toBe(2)
    expect(lastRequest(overviewFetch).headers.Authorization).toBe('Bearer jwt-admin')

    const usersFetch = vi.fn<typeof fetch>(async () => jsonResponse({ users: [USER] }))
    expect(await fetchAdminUsers({ fetchImpl: usersFetch })).toHaveLength(1)

    const patchFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse({ user: { ...USER, planTier: 'premium' } }),
    )
    const updated = await updateAdminUser(
      7,
      { planTier: 'premium' },
      { fetchImpl: patchFetch },
    )
    expect(updated.planTier).toBe('premium')
    expect(lastRequest(patchFetch).url).toBe('/api/admin/users/7')
    expect(lastRequest(patchFetch).init.method).toBe('PATCH')
  })

  it('convierte fallos de red en AuthApiError de estado 0', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(fetchCurrentUser({ fetchImpl })).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('No se pudo conectar'),
    })
    await expect(fetchCurrentUser({ fetchImpl })).rejects.toBeInstanceOf(AuthApiError)
  })
})

describe('tokenStore', () => {
  it('lee tokens saneados de un almacenamiento y tolera errores', () => {
    expect(readStoredToken({ getItem: () => '  abc.def  ' })).toBe('abc.def')
    expect(readStoredToken({ getItem: () => '   ' })).toBeNull()
    expect(readStoredToken({ getItem: () => null })).toBeNull()
    expect(
      readStoredToken({
        getItem: () => {
          throw new Error('bloqueado')
        },
      }),
    ).toBeNull()
    expect(AUTH_TOKEN_STORAGE_KEY).toBe('diagramalo.auth.token.v1')
  })

  it('mantiene el token en memoria y lo limpia con null o cadena vacía', () => {
    setAccessToken('  jwt-1  ')
    expect(getAccessToken()).toBe('jwt-1')
    setAccessToken('')
    expect(getAccessToken()).toBeNull()
    setAccessToken(null)
    expect(getAccessToken()).toBeNull()
  })
})

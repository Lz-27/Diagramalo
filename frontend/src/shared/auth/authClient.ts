import { extractErrorDetail } from '../../lib/exportClient.ts'
import { getAccessToken } from './tokenStore.ts'

export type OAuthProvider = 'google' | 'github'
export type UserRole = 'superadmin' | 'admin' | 'user'
export type PlanTier = 'free' | 'premium'
export type PlanStatus = 'active' | 'trial' | 'expired' | 'cancelled'

/** Vista pública del usuario devuelta por el backend (camelCase). */
export interface AuthUser {
  readonly id: number
  readonly email: string
  readonly identifier: string | null
  readonly fullName: string
  readonly role: UserRole | string
  readonly planTier: PlanTier | string
  readonly planStatus: PlanStatus | string
  readonly avatarUrl: string | null
  readonly uiTheme: string
  readonly mustChangePassword: boolean
  readonly permissions: readonly string[]
  readonly createdAt: string
}

export interface AuthSession {
  readonly accessToken: string
  readonly tokenType: string
  readonly user: AuthUser
}

export interface OAuthExchangeResult extends AuthSession {
  readonly next: string
}

export interface RegisterInput {
  email: string
  password: string
  fullName: string
  identifier?: string
}

export interface LoginInput {
  identifier: string
  password: string
}

export interface ProfileUpdateInput {
  fullName?: string
  identifier?: string
  uiTheme?: string
  avatarUrl?: string
}

export interface PasswordChangeInput {
  currentPassword: string
  newPassword: string
}

export interface AdminOverview {
  readonly stats: {
    readonly users: number
    readonly byRole: Readonly<Record<string, number>>
    readonly byPlan: Readonly<Record<string, number>>
  }
  readonly note: string
}

export interface AdminUserUpdateInput {
  role?: string
  planTier?: string
  planStatus?: string
}

/** Error uniforme de la API con código HTTP y mensaje legible en español. */
export class AuthApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
  }
}

export interface AuthRequestOptions {
  fetchImpl?: typeof fetch
  signal?: AbortSignal
}

interface RequestOptions extends AuthRequestOptions {
  method?: string
  body?: unknown
  token?: string | null
  /** Si es `true`, no añade cabecera Authorization aunque haya token. */
  anonymous?: boolean
}

const DEFAULT_NEXT = '/app'
const NETWORK_ERROR =
  'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'

/** Solo permite rutas internas seguras (evita redirecciones abiertas). */
export function safeNextPath(next: string | null | undefined): string {
  if (typeof next !== 'string') {
    return DEFAULT_NEXT
  }
  const trimmed = next.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return DEFAULT_NEXT
  }
  if (trimmed.includes('\\') || trimmed.includes('\n') || trimmed.includes('\r')) {
    return DEFAULT_NEXT
  }
  return trimmed
}

/** Comprueba un permiso RBAC sobre la vista pública del usuario. */
export function userHasPermission(
  user: Pick<AuthUser, 'permissions'> | null | undefined,
  permission: string,
): boolean {
  if (!user) {
    return false
  }
  return user.permissions.includes('*') || user.permissions.includes(permission)
}

export function oauthStartUrl(
  provider: OAuthProvider,
  next?: string | null,
): string {
  return `/api/auth/oauth/${provider}/start?next=${encodeURIComponent(safeNextPath(next))}`
}

/**
 * Los botones OAuth solo se habilitan cuando el entorno declara credenciales
 * configuradas; si faltan, la interfaz los muestra desactivados sin romper nada.
 */
export function isOAuthProviderEnabled(
  provider: OAuthProvider,
  env: Record<string, string | undefined> = import.meta.env,
): boolean {
  const key =
    provider === 'google' ? 'VITE_GOOGLE_OAUTH_ENABLED' : 'VITE_GITHUB_OAUTH_ENABLED'
  const value = env[key]
  return value === 'true' || value === '1'
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text.trim()) {
    return undefined
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function requestApi<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') {
    throw new AuthApiError(
      'Este entorno no permite realizar solicitudes al servidor.',
      0,
    )
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  const token = options.anonymous ? null : (options.token ?? getAccessToken())
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  let body: string | undefined
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  let response: Response
  try {
    response = await fetchImpl(path, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new AuthApiError(NETWORK_ERROR, 0)
  }

  const payload = await parseBody(response)
  if (!response.ok) {
    const detail = extractErrorDetail(payload)
    const fallback =
      response.status === 401
        ? 'Sesión requerida o credenciales inválidas.'
        : `El servidor respondió con error HTTP ${response.status}.`
    throw new AuthApiError(detail ?? fallback, response.status)
  }
  return payload as T
}

export function registerUser(
  input: RegisterInput,
  options: AuthRequestOptions = {},
): Promise<AuthSession> {
  return requestApi<AuthSession>('/api/auth/register', {
    ...options,
    method: 'POST',
    anonymous: true,
    body: input,
  })
}

export function loginUser(
  input: LoginInput,
  options: AuthRequestOptions = {},
): Promise<AuthSession> {
  return requestApi<AuthSession>('/api/auth/login', {
    ...options,
    method: 'POST',
    anonymous: true,
    body: input,
  })
}

export function recoverPassword(
  identifier: string,
  options: AuthRequestOptions = {},
): Promise<{ ok: boolean; message: string }> {
  return requestApi<{ ok: boolean; message: string }>('/api/auth/recover', {
    ...options,
    method: 'POST',
    anonymous: true,
    body: { identifier },
  })
}

export async function fetchCurrentUser(
  options: AuthRequestOptions = {},
): Promise<AuthUser> {
  const result = await requestApi<{ user: AuthUser }>('/api/auth/me', options)
  return result.user
}

export async function exchangeOAuthCode(
  code: string,
  options: AuthRequestOptions = {},
): Promise<OAuthExchangeResult> {
  const result = await requestApi<OAuthExchangeResult>('/api/auth/oauth/exchange', {
    ...options,
    method: 'POST',
    anonymous: true,
    body: { code },
  })
  return { ...result, next: safeNextPath(result.next) }
}

export async function updateProfile(
  patch: ProfileUpdateInput,
  options: AuthRequestOptions = {},
): Promise<AuthUser> {
  const result = await requestApi<{ user: AuthUser }>('/api/profile', {
    ...options,
    method: 'PATCH',
    body: patch,
  })
  return result.user
}

export async function changePassword(
  input: PasswordChangeInput,
  options: AuthRequestOptions = {},
): Promise<{ user: AuthUser; message: string }> {
  return requestApi<{ user: AuthUser; message: string }>('/api/profile/password', {
    ...options,
    method: 'POST',
    body: input,
  })
}

export function fetchAdminOverview(
  options: AuthRequestOptions = {},
): Promise<AdminOverview> {
  return requestApi<AdminOverview>('/api/admin/overview', options)
}

export async function fetchAdminUsers(
  options: AuthRequestOptions = {},
): Promise<AuthUser[]> {
  const result = await requestApi<{ users: AuthUser[] }>('/api/admin/users', options)
  return result.users
}

export async function updateAdminUser(
  userId: number,
  patch: AdminUserUpdateInput,
  options: AuthRequestOptions = {},
): Promise<AuthUser> {
  const result = await requestApi<{ user: AuthUser }>(`/api/admin/users/${userId}`, {
    ...options,
    method: 'PATCH',
    body: patch,
  })
  return result.user
}

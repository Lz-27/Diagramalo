import { AuthApiError } from './authClient.ts'

/** Extrae un mensaje presentable de cualquier error de autenticación. */
export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AuthApiError && error.message) {
    return error.message
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

/** Traduce el parámetro `oauthError` del backend en un aviso legible. */
export function oauthErrorMessage(code: string | null | undefined): string | null {
  if (!code) {
    return null
  }
  const detail = code.startsWith('m=') ? code.slice(2) : code
  switch (detail) {
    case 'state-invalido':
      return 'El inicio de sesión con OAuth caducó o no es válido. Inténtalo de nuevo.'
    case 'no-se-pudo-completar':
      return 'No se pudo completar el inicio de sesión con el proveedor OAuth. Inténtalo de nuevo.'
    case 'cuenta-no-disponible':
      return 'No se pudo crear ni recuperar la cuenta asociada a ese proveedor OAuth.'
    case 'access_denied':
      return 'Cancelaste la autorización en el proveedor OAuth. No se inició sesión.'
    default:
      return `No se pudo iniciar sesión con OAuth (${detail || 'error desconocido'}).`
  }
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const DEFAULT_AUTH_NEXT = '/app'

/** Añade `?next=` a un enlace de acceso solo si apunta a una ruta distinta de /app. */
export function authPathWithNext(path: string, next: string): string {
  return next === DEFAULT_AUTH_NEXT
    ? path
    : `${path}?next=${encodeURIComponent(next)}`
}

const ROLE_LABELS: Readonly<Record<string, string>> = {
  superadmin: 'Administrador supremo',
  admin: 'Administrador',
  user: 'Usuario',
}

const PLAN_LABELS: Readonly<Record<string, string>> = {
  free: 'Plan Free',
  premium: 'Plan Premium',
}

const PLAN_STATUS_LABELS: Readonly<Record<string, string>> = {
  active: 'Activo',
  trial: 'En prueba',
  expired: 'Vencido',
  cancelled: 'Cancelado',
}

/** Iniciales para el avatar cuando el usuario no tiene imagen. */
export function userInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return '?'
  }
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return `${first}${last}`.toLocaleUpperCase('es')
}

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role
}

export function planLabel(tier: string): string {
  return PLAN_LABELS[tier] ?? `Plan ${tier}`
}

export function planStatusLabel(status: string): string {
  return PLAN_STATUS_LABELS[status] ?? status
}

import { userHasPermission, type AuthUser } from '../shared/auth/authClient.ts'

/** Construye `/login?next=...` preservando la ruta interna solicitada. */
export function loginRedirectPath(location: {
  pathname: string
  search?: string
  hash?: string
}): string {
  const next = `${location.pathname}${location.search ?? ''}${location.hash ?? ''}`
  return `/login?next=${encodeURIComponent(next)}`
}

/** Comprueba si el usuario tiene permiso para acceder a una sección. */
export function canAccessWithPermission(
  user: Pick<AuthUser, 'permissions'> | null,
  permission: string,
): boolean {
  return userHasPermission(user, permission)
}

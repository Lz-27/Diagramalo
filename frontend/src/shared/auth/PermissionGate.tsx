import type { ReactNode } from 'react'
import { useAuth } from './useAuth.ts'

export interface PermissionGateProps {
  permission: string
  children: ReactNode
  fallback?: ReactNode
}

/** Renderiza su contenido solo si el usuario autenticado tiene el permiso. */
export function PermissionGate({
  permission,
  children,
  fallback = null,
}: PermissionGateProps) {
  const { hasPermission } = useAuth()
  return <>{hasPermission(permission) ? children : fallback}</>
}

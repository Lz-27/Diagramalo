import type { AuthUser } from './authClient.ts'

export const USER_PERMISSIONS = [
  'diagrams:crud_own',
  'diagrams:export',
  'profile:edit_own',
  'projects:crud_own',
  'share:manage_own',
] as const

export const ADMIN_PERMISSIONS = [
  'analytics:view_summary',
  'templates:manage',
  'users:read',
] as const

export const SUPERADMIN_PERMISSIONS = [
  'analytics:view_global',
  'analytics:view_summary',
  'audit:read',
  'diagrams:crud_own',
  'diagrams:export',
  'plans:manage',
  'profile:edit_own',
  'projects:crud_own',
  'share:manage_own',
  'system:config',
  'templates:manage',
  'users:manage_roles',
  'users:read',
] as const

export function makeAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  const role = overrides.role ?? 'user'
  const permissions =
    overrides.permissions ??
    (role === 'superadmin'
      ? SUPERADMIN_PERMISSIONS
      : role === 'admin'
        ? ADMIN_PERMISSIONS
        : USER_PERMISSIONS)
  return {
    id: 7,
    email: 'ana@example.com',
    identifier: '12345678',
    fullName: 'Ana Torres',
    role,
    planTier: 'free',
    planStatus: 'active',
    avatarUrl: null,
    uiTheme: 'light',
    mustChangePassword: false,
    createdAt: '2026-01-15T10:00:00Z',
    ...overrides,
    permissions: [...permissions],
  }
}

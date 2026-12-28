import { createContext } from 'react'
import type {
  AuthUser,
  LoginInput,
  PasswordChangeInput,
  ProfileUpdateInput,
  RegisterInput,
} from './authClient.ts'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  readonly user: AuthUser | null
  readonly status: AuthStatus
  readonly isAuthenticated: boolean
  login(input: LoginInput): Promise<AuthUser>
  register(input: RegisterInput): Promise<AuthUser>
  recover(identifier: string): Promise<string>
  completeOAuth(code: string): Promise<{ user: AuthUser; next: string }>
  logout(): void
  updateProfile(patch: ProfileUpdateInput): Promise<AuthUser>
  changePassword(input: PasswordChangeInput): Promise<string>
  refresh(): Promise<AuthUser | null>
  hasPermission(permission: string): boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

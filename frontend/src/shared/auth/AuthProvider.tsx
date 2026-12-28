import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AuthApiError,
  changePassword as changePasswordRequest,
  exchangeOAuthCode,
  fetchCurrentUser,
  loginUser,
  recoverPassword,
  registerUser,
  updateProfile as updateProfileRequest,
  userHasPermission,
  type AuthUser,
  type LoginInput,
  type PasswordChangeInput,
  type ProfileUpdateInput,
  type RegisterInput,
} from './authClient.ts'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext.ts'
import { SESSION_EXPIRED_EVENT } from './sessionEvents.ts'
import { getAccessToken, setAccessToken } from './tokenStore.ts'

export interface AuthProviderProps {
  children: ReactNode
  /** Permite inyectar un usuario ya autenticado en pruebas o SSR. */
  initialUser?: AuthUser | null
}

export function AuthProvider({ children, initialUser = null }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(initialUser)
  const [status, setStatus] = useState<AuthStatus>(() => {
    if (initialUser) {
      return 'authenticated'
    }
    return getAccessToken() ? 'loading' : 'anonymous'
  })

  const applySession = useCallback((accessToken: string, nextUser: AuthUser) => {
    setAccessToken(accessToken)
    setUser(nextUser)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  const refresh = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAccessToken()) {
      setUser(null)
      setStatus('anonymous')
      return null
    }
    try {
      const nextUser = await fetchCurrentUser()
      setUser(nextUser)
      setStatus('authenticated')
      return nextUser
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        setAccessToken(null)
      }
      setUser(null)
      setStatus('anonymous')
      return null
    }
  }, [])

  // Cierra la sesión si una llamada autenticada (p. ej. exportación) recibe 401.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return
    }
    const handleExpired = () => logout()
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [logout])

  // Restaura la sesión desde el token persistido al cargar la aplicación.
  useEffect(() => {
    if (initialUser) {
      return
    }
    const tokenAtStart = getAccessToken()
    if (!tokenAtStart) {
      // Sin token persistido el estado inicial ya es `anonymous`.
      return
    }
    let cancelled = false
    fetchCurrentUser()
      .then((nextUser) => {
        if (cancelled || getAccessToken() !== tokenAtStart) {
          return
        }
        setUser(nextUser)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (cancelled || getAccessToken() !== tokenAtStart) {
          return
        }
        if (error instanceof AuthApiError && error.status === 401) {
          setAccessToken(null)
        }
        setUser(null)
        setStatus('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [initialUser])

  const login = useCallback(
    async (input: LoginInput) => {
      const session = await loginUser(input)
      applySession(session.accessToken, session.user)
      return session.user
    },
    [applySession],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      const session = await registerUser(input)
      applySession(session.accessToken, session.user)
      return session.user
    },
    [applySession],
  )

  const recover = useCallback(async (identifier: string) => {
    const result = await recoverPassword(identifier)
    return result.message
  }, [])

  const completeOAuth = useCallback(
    async (code: string) => {
      const session = await exchangeOAuthCode(code)
      applySession(session.accessToken, session.user)
      return { user: session.user, next: session.next }
    },
    [applySession],
  )

  const updateProfile = useCallback(async (patch: ProfileUpdateInput) => {
    const nextUser = await updateProfileRequest(patch)
    setUser(nextUser)
    return nextUser
  }, [])

  const changePassword = useCallback(async (input: PasswordChangeInput) => {
    const result = await changePasswordRequest(input)
    setUser(result.user)
    return result.message
  }, [])

  const hasPermission = useCallback(
    (permission: string) => userHasPermission(user, permission),
    [user],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      login,
      register,
      recover,
      completeOAuth,
      logout,
      updateProfile,
      changePassword,
      refresh,
      hasPermission,
    }),
    [
      user,
      status,
      login,
      register,
      recover,
      completeOAuth,
      logout,
      updateProfile,
      changePassword,
      refresh,
      hasPermission,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

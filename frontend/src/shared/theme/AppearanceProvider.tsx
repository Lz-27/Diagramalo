import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  APPEARANCE_OPTIONS,
  DEFAULT_UI_THEME,
  applyThemeToDocument,
  isUiTheme,
  persistTheme,
  readStoredTheme,
  resolveInitialTheme,
  systemPrefersDark,
  type UiTheme,
} from './appearance.ts'
import { AppearanceContext, type AppearanceContextValue } from './AppearanceContext.ts'

export interface AppearanceProviderProps {
  children: ReactNode
  /** Tema inicial explícito; útil en pruebas o renderizado SSR. */
  initialTheme?: UiTheme
  /** Desactiva el acceso a localStorage (pruebas). */
  persist?: boolean
}

function resolveBrowserInitialTheme(): UiTheme {
  if (typeof window === 'undefined') {
    return DEFAULT_UI_THEME
  }
  let storage: Storage | null = null
  try {
    storage = window.localStorage
  } catch {
    storage = null
  }
  return resolveInitialTheme(readStoredTheme(storage), systemPrefersDark())
}

export function AppearanceProvider({
  children,
  initialTheme,
  persist = true,
}: AppearanceProviderProps) {
  const [theme, setThemeState] = useState<UiTheme>(() =>
    initialTheme && isUiTheme(initialTheme)
      ? initialTheme
      : resolveBrowserInitialTheme(),
  )

  useEffect(() => {
    applyThemeToDocument(theme)
    if (persist && typeof window !== 'undefined') {
      let storage: Storage | null = null
      try {
        storage = window.localStorage
      } catch {
        storage = null
      }
      persistTheme(theme, storage)
    }
  }, [theme, persist])

  // Sincroniza también cuando cambia el tema del sistema y no hay preferencia guardada.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => {
      if (initialTheme) {
        return
      }
      let storage: Storage | null = null
      try {
        storage = window.localStorage
      } catch {
        storage = null
      }
      if (readStoredTheme(storage)) {
        return
      }
      setThemeState(event.matches ? 'dark' : 'light')
    }
    media.addEventListener?.('change', handleChange)
    return () => media.removeEventListener?.('change', handleChange)
  }, [initialTheme])

  const setTheme = useCallback((next: UiTheme) => {
    if (isUiTheme(next)) {
      setThemeState(next)
    }
  }, [])

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const index = APPEARANCE_OPTIONS.findIndex((option) => option.id === current)
      const next = APPEARANCE_OPTIONS[(index + 1) % APPEARANCE_OPTIONS.length]
      return next?.id ?? DEFAULT_UI_THEME
    })
  }, [])

  const value = useMemo<AppearanceContextValue>(
    () => ({
      theme,
      options: APPEARANCE_OPTIONS,
      setTheme,
      cycleTheme,
    }),
    [theme, setTheme, cycleTheme],
  )

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  )
}

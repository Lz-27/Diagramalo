/** Apariencia global de la interfaz: Blanco (claro), Oscuro y Azul marino. */

export const UI_THEMES = ['light', 'dark', 'navy'] as const
export type UiTheme = (typeof UI_THEMES)[number]

export const APPEARANCE_STORAGE_KEY = 'diagramalo.appearance.v1'
export const DEFAULT_UI_THEME: UiTheme = 'light'

export interface AppearanceOption {
  readonly id: UiTheme
  readonly label: string
  readonly shortLabel: string
  readonly description: string
  readonly icon: string
}

export const APPEARANCE_OPTIONS: readonly AppearanceOption[] = [
  {
    id: 'light',
    label: 'Blanco',
    shortLabel: 'Blanco',
    description: 'Fondo claro y luminoso',
    icon: 'bi-sun',
  },
  {
    id: 'dark',
    label: 'Oscuro',
    shortLabel: 'Oscuro',
    description: 'Modo oscuro de alto contraste',
    icon: 'bi-moon-stars',
  },
  {
    id: 'navy',
    label: 'Azul marino',
    shortLabel: 'Marino',
    description: 'Azul profundo tipo plano técnico',
    icon: 'bi-water',
  },
]

export interface AppearanceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function isUiTheme(value: unknown): value is UiTheme {
  return typeof value === 'string' && (UI_THEMES as readonly string[]).includes(value)
}

/** Lee la preferencia persistida aceptando el formato actual y un string legado. */
export function readStoredTheme(storage?: AppearanceStorage | null): UiTheme | null {
  try {
    const raw = storage?.getItem(APPEARANCE_STORAGE_KEY)
    if (!raw) {
      return null
    }
    if (isUiTheme(raw)) {
      return raw
    }
    const parsed: unknown = JSON.parse(raw)
    if (isUiTheme(parsed)) {
      return parsed
    }
    if (
      parsed &&
      typeof parsed === 'object' &&
      isUiTheme((parsed as { theme?: unknown }).theme)
    ) {
      return (parsed as { theme: UiTheme }).theme
    }
    return null
  } catch {
    return null
  }
}

/** Persiste la preferencia bajo la clave canónica; nunca lanza. */
export function persistTheme(theme: UiTheme, storage?: AppearanceStorage | null): void {
  try {
    storage?.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify({ theme }))
  } catch {
    // Almacenamiento lleno o bloqueado: la preferencia sigue activa en memoria.
  }
}

/** Resuelve el tema inicial: guardado válido o preferencia del sistema. */
export function resolveInitialTheme(
  stored: UiTheme | null,
  prefersDark: boolean,
): UiTheme {
  if (stored) {
    return stored
  }
  return prefersDark ? 'dark' : DEFAULT_UI_THEME
}

/** Indica si el navegador prefiere un esquema oscuro. */
export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

/**
 * Sincroniza el tema con `<html>`: `data-ui-theme` para nuestros tokens,
 * `data-bs-theme` para Bootstrap 5 y `color-scheme` para controles nativos.
 */
export function applyThemeToDocument(
  theme: UiTheme,
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): void {
  if (!doc) {
    return
  }
  const root = doc.documentElement
  root.setAttribute('data-ui-theme', theme)
  root.setAttribute('data-bs-theme', theme === 'light' ? 'light' : 'dark')
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark'
}

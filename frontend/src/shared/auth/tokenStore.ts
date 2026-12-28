/** Almacén del JWT de sesión: memoria para la app y localStorage para recargar. */

export const AUTH_TOKEN_STORAGE_KEY = 'diagramalo.auth.token.v1'

let currentToken: string | null = null
let loaded = false

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Lee un token saneado de un almacenamiento compatible con `getItem`. */
export function readStoredToken(
  storage: Pick<Storage, 'getItem'> | null | undefined,
): string | null {
  try {
    const raw = storage?.getItem(AUTH_TOKEN_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const token = raw.trim()
    return token.length > 0 ? token : null
  } catch {
    return null
  }
}

/** Devuelve el token activo, cargando la copia persistida la primera vez. */
export function getAccessToken(): string | null {
  if (!loaded) {
    loaded = true
    const stored = readStoredToken(browserStorage())
    if (stored) {
      currentToken = stored
    }
  }
  return currentToken
}

/** Actualiza el token en memoria y en localStorage; nunca lanza. */
export function setAccessToken(token: string | null): void {
  loaded = true
  const normalized = token && token.trim().length > 0 ? token.trim() : null
  currentToken = normalized
  const storage = browserStorage()
  if (!storage) {
    return
  }
  try {
    if (normalized) {
      storage.setItem(AUTH_TOKEN_STORAGE_KEY, normalized)
    } else {
      storage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    }
  } catch {
    // Almacenamiento bloqueado o lleno: la sesión sigue activa en memoria.
  }
}

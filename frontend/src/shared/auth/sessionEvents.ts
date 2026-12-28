/** Evento global emitido cuando el backend rechaza el JWT (HTTP 401). */

export const SESSION_EXPIRED_EVENT = 'diagramalo:session-expired'

/** Avisa a AuthProvider para cerrar la sesión caducada sin acoplar módulos. */
export function notifySessionExpired(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') {
    return
  }
  try {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  } catch {
    // Entornos sin Event: el error 401 ya se comunica al llamador.
  }
}

import { useCallback, useEffect, useRef, useState } from 'react'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastMessage {
  readonly id: number
  readonly kind: ToastKind
  readonly title: string
  readonly detail?: string
}

export type PushToast = (kind: ToastKind, title: string, detail?: string) => void

export const TOAST_DURATION_MS: Readonly<Record<ToastKind, number>> = {
  success: 4200,
  info: 4200,
  error: 7500,
}

const MAX_VISIBLE_TOASTS = 4

export interface ToastController {
  toasts: readonly ToastMessage[]
  pushToast: PushToast
  dismissToast: (id: number) => void
}

/**
 * Cola de notificaciones efímeras con cierre manual y temporizador propio por
 * toast. Los errores permanecen más tiempo para que puedan leerse.
 */
export function useToasts(): ToastController {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const removeToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const dismissToast = useCallback(
    (id: number) => {
      const timer = timers.current.get(id)
      if (timer !== undefined) {
        clearTimeout(timer)
        timers.current.delete(id)
      }
      removeToast(id)
    },
    [removeToast],
  )

  const pushToast = useCallback<PushToast>(
    (kind, title, detail) => {
      const id = nextId.current
      nextId.current += 1
      const message: ToastMessage = {
        id,
        kind,
        title,
        ...(detail ? { detail } : {}),
      }
      setToasts((current) => [...current.slice(-(MAX_VISIBLE_TOASTS - 1)), message])
      const timer = setTimeout(() => {
        timers.current.delete(id)
        removeToast(id)
      }, TOAST_DURATION_MS[kind])
      timers.current.set(id, timer)
    },
    [removeToast],
  )

  useEffect(() => {
    const activeTimers = timers.current
    return () => {
      for (const timer of activeTimers.values()) {
        clearTimeout(timer)
      }
      activeTimers.clear()
    }
  }, [])

  return { toasts, pushToast, dismissToast }
}

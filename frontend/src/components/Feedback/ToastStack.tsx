import type { ToastKind, ToastMessage } from './useToasts.ts'
import '../../styles/toasts.css'

const ICONS: Readonly<Record<ToastKind, string>> = {
  success: 'bi-check2-circle',
  error: 'bi-exclamation-octagon-fill',
  info: 'bi-info-circle-fill',
}

const KINDS: Readonly<Record<ToastKind, string>> = {
  success: 'Éxito',
  error: 'Error',
  info: 'Aviso',
}

export interface ToastStackProps {
  toasts: readonly ToastMessage[]
  onDismiss: (id: number) => void
}

/** Alertas Bootstrap (`toast`) apiladas en la esquina superior derecha. */
export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  return (
    <div className="app-toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast show app-toast app-toast--${toast.kind}`}
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="app-toast__icon" aria-hidden="true">
            <i className={`bi ${ICONS[toast.kind]}`}></i>
          </span>
          <div className="app-toast__body">
            <p className="app-toast__title">
              <span className="visually-hidden">{KINDS[toast.kind]}: </span>
              {toast.title}
            </p>
            {toast.detail ? <p className="app-toast__detail">{toast.detail}</p> : null}
          </div>
          <button
            type="button"
            className="btn-close app-toast__close"
            aria-label={`Cerrar notificación: ${toast.title}`}
            onClick={() => onDismiss(toast.id)}
          ></button>
        </div>
      ))}
    </div>
  )
}

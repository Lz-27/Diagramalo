import { Link } from 'react-router-dom'
import '../../styles/brand.css'

export interface BrandMarkProps {
  /** Oculta el wordmark y deja solo el isotipo. */
  compact?: boolean
  className?: string
}

/** Marca de Diagramalo: isotipo + wordmark enlazados a la portada. */
export function BrandMark({ compact = false, className = '' }: BrandMarkProps) {
  return (
    <Link
      to="/"
      className={`brand-mark${compact ? ' brand-mark--compact' : ''} ${className}`.trim()}
      aria-label="Diagramalo — Ir a la portada"
    >
      <span className="brand-mark__icon" aria-hidden="true">
        <i className="bi bi-diagram-3"></i>
      </span>
      {!compact && (
        <span className="brand-mark__text">
          Diagramalo<span className="brand-mark__dot">.</span>
        </span>
      )}
    </Link>
  )
}

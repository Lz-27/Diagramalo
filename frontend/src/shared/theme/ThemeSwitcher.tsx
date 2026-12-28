import type { CSSProperties } from 'react'
import { useAppearance } from './useAppearance.ts'
import '../../styles/theme-switcher.css'

export interface ThemeSwitcherProps {
  /** `compact` muestra solo iconos (TopBar); `labeled` muestra texto. */
  variant?: 'compact' | 'labeled'
  className?: string
}

/**
 * Selector global de apariencia (Blanco · Oscuro · Azul marino). Se usa en la
 * esquina superior derecha de la Landing, páginas de acceso y TopBar.
 */
export function ThemeSwitcher({
  variant = 'compact',
  className = '',
}: ThemeSwitcherProps) {
  const { theme, options, setTheme, cycleTheme } = useAppearance()
  const active = options.find((option) => option.id === theme) ?? options[0]
  const isCompact = variant === 'compact'

  if (isCompact) {
    return (
      <button
        type="button"
        className={`theme-switcher theme-switcher--compact ${className}`.trim()}
        onClick={cycleTheme}
        title={`Apariencia: ${active?.label}. Clic para cambiar.`}
        aria-label={`Apariencia de la interfaz: ${active?.label}. Cambiar al siguiente tema.`}
        data-current-theme={theme}
      >
        <i className={`bi ${active?.icon ?? 'bi-sun'}`} aria-hidden="true"></i>
        <span className="theme-switcher__compact-label" aria-hidden="true">
          {active?.shortLabel}
        </span>
      </button>
    )
  }

  return (
    <div
      className={`theme-switcher theme-switcher--labeled ${className}`.trim()}
      role="group"
      aria-label="Apariencia de la interfaz"
      data-current-theme={theme}
    >
      {options.map((option) => {
        const isActive = option.id === theme
        const style = { '--swatch': `var(--ui-theme-swatch-${option.id})` } as CSSProperties
        return (
          <button
            key={option.id}
            type="button"
            className={`theme-switcher__option${isActive ? ' is-active' : ''}`}
            aria-pressed={isActive}
            aria-label={`${option.label}: ${option.description}`}
            title={`${option.label} — ${option.description}`}
            onClick={() => setTheme(option.id)}
          >
            <span className="theme-switcher__swatch" style={style} aria-hidden="true">
              <i className={`bi ${option.icon}`}></i>
            </span>
            <span className="theme-switcher__label">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

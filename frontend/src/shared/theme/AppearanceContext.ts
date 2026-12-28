import { createContext } from 'react'
import type { AppearanceOption, UiTheme } from './appearance.ts'

export interface AppearanceContextValue {
  readonly theme: UiTheme
  readonly options: readonly AppearanceOption[]
  readonly setTheme: (theme: UiTheme) => void
  /** Alterna entre los tres temas en el orden Blanco → Oscuro → Azul marino. */
  readonly cycleTheme: () => void
}

export const AppearanceContext = createContext<AppearanceContextValue | null>(null)

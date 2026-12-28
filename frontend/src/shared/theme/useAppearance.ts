import { useContext } from 'react'
import { AppearanceContext, type AppearanceContextValue } from './AppearanceContext.ts'

/** Acceso al tema global; falla explícitamente si falta el proveedor. */
export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext)
  if (!context) {
    throw new Error('useAppearance debe usarse dentro de <AppearanceProvider>.')
  }
  return context
}

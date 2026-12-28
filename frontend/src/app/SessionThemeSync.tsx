import { useEffect } from 'react'
import { isUiTheme } from '../shared/theme/appearance.ts'
import { useAppearance } from '../shared/theme/useAppearance.ts'
import { useAuth } from '../shared/auth/useAuth.ts'

/**
 * Sincroniza la apariencia global con la preferencia guardada en la cuenta al
 * iniciar sesión o restaurar la sesión.
 */
export function SessionThemeSync() {
  const { user } = useAuth()
  const { setTheme } = useAppearance()
  const serverTheme = user?.uiTheme

  useEffect(() => {
    if (isUiTheme(serverTheme)) {
      setTheme(serverTheme)
    }
  }, [serverTheme, setTheme])

  return null
}

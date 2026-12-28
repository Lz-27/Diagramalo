import { describe, expect, it } from 'vitest'
import {
  APPEARANCE_OPTIONS,
  APPEARANCE_STORAGE_KEY,
  applyThemeToDocument,
  isUiTheme,
  persistTheme,
  readStoredTheme,
  resolveInitialTheme,
  type AppearanceStorage,
} from './appearance.ts'

function memoryStorage(initial?: Record<string, string>) {
  const data = new Map<string, string>(Object.entries(initial ?? {}))
  const storage: AppearanceStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
  }
  return { storage, data }
}

function fakeDocument() {
  const attributes = new Map<string, string>()
  return {
    documentElement: {
      style: { colorScheme: '' },
      setAttribute(name: string, value: string) {
        attributes.set(name, value)
      },
    },
    attributes,
  }
}

describe('apariencia global', () => {
  it('ofrece exactamente Blanco, Oscuro y Azul marino', () => {
    expect(APPEARANCE_OPTIONS.map((option) => option.id)).toEqual([
      'light',
      'dark',
      'navy',
    ])
    expect(APPEARANCE_OPTIONS.map((option) => option.label)).toEqual([
      'Blanco',
      'Oscuro',
      'Azul marino',
    ])
  })

  it('reconoce únicamente los temas válidos', () => {
    expect(isUiTheme('light')).toBe(true)
    expect(isUiTheme('dark')).toBe(true)
    expect(isUiTheme('navy')).toBe(true)
    expect(isUiTheme('sepia')).toBe(false)
    expect(isUiTheme(null)).toBe(false)
  })

  it('lee la preferencia persistida en formato JSON o string legado', () => {
    const json = memoryStorage({ [APPEARANCE_STORAGE_KEY]: JSON.stringify({ theme: 'navy' }) })
    expect(readStoredTheme(json.storage)).toBe('navy')

    const legacy = memoryStorage({ [APPEARANCE_STORAGE_KEY]: 'dark' })
    expect(readStoredTheme(legacy.storage)).toBe('dark')

    const parsedString = memoryStorage({ [APPEARANCE_STORAGE_KEY]: '"light"' })
    expect(readStoredTheme(parsedString.storage)).toBe('light')
  })

  it('ignora valores ausentes, corruptos o desconocidos', () => {
    expect(readStoredTheme(null)).toBeNull()
    expect(readStoredTheme(memoryStorage().storage)).toBeNull()
    expect(
      readStoredTheme(memoryStorage({ [APPEARANCE_STORAGE_KEY]: '{roto' }).storage),
    ).toBeNull()
    expect(
      readStoredTheme(memoryStorage({ [APPEARANCE_STORAGE_KEY]: '{"theme":"sepia"}' }).storage),
    ).toBeNull()
  })

  it('persiste bajo la clave canónica y no lanza si el almacenamiento falla', () => {
    const { storage, data } = memoryStorage()
    persistTheme('navy', storage)
    expect(JSON.parse(data.get(APPEARANCE_STORAGE_KEY) ?? 'null')).toEqual({ theme: 'navy' })

    const failing: AppearanceStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('cuota excedida')
      },
    }
    expect(() => persistTheme('dark', failing)).not.toThrow()
  })

  it('resuelve el tema inicial con preferencia guardada o del sistema', () => {
    expect(resolveInitialTheme('navy', true)).toBe('navy')
    expect(resolveInitialTheme(null, true)).toBe('dark')
    expect(resolveInitialTheme(null, false)).toBe('light')
  })

  it('sincroniza data-ui-theme, data-bs-theme y color-scheme en <html>', () => {
    const light = fakeDocument()
    applyThemeToDocument('light', light as unknown as Document)
    expect(light.attributes.get('data-ui-theme')).toBe('light')
    expect(light.attributes.get('data-bs-theme')).toBe('light')
    expect(light.documentElement.style.colorScheme).toBe('light')

    const navy = fakeDocument()
    applyThemeToDocument('navy', navy as unknown as Document)
    expect(navy.attributes.get('data-ui-theme')).toBe('navy')
    expect(navy.attributes.get('data-bs-theme')).toBe('dark')
    expect(navy.documentElement.style.colorScheme).toBe('dark')

    const dark = fakeDocument()
    applyThemeToDocument('dark', dark as unknown as Document)
    expect(dark.attributes.get('data-bs-theme')).toBe('dark')
    expect(dark.documentElement.style.colorScheme).toBe('dark')

    expect(() => applyThemeToDocument('light', undefined)).not.toThrow()
  })
})

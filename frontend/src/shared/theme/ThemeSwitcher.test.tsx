import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppearanceProvider } from './AppearanceProvider.tsx'
import { ThemeSwitcher } from './ThemeSwitcher.tsx'

describe('ThemeSwitcher', () => {
  it('en variante compacta anuncia el tema activo y cicla al pulsar', () => {
    const html = renderToStaticMarkup(
      <AppearanceProvider initialTheme="navy" persist={false}>
        <ThemeSwitcher variant="compact" />
      </AppearanceProvider>,
    )
    expect(html).toContain('data-current-theme="navy"')
    expect(html).toContain('Apariencia de la interfaz: Azul marino')
    expect(html).toContain('bi-water')
    expect(html).toContain('Marino')
  })

  it('en variante etiquetada muestra los tres temas y marca el activo', () => {
    const html = renderToStaticMarkup(
      <AppearanceProvider initialTheme="dark" persist={false}>
        <ThemeSwitcher variant="labeled" />
      </AppearanceProvider>,
    )
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Apariencia de la interfaz"')
    expect(html).toContain('Blanco')
    expect(html).toContain('Oscuro')
    expect(html).toContain('Azul marino')
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*?Oscuro/)
    expect(html).toMatch(/aria-pressed="false"[^>]*>.*?Blanco/)
    expect(html).toContain('--swatch:var(--ui-theme-swatch-navy)')
  })

  it('falla explícitamente fuera de AppearanceProvider', () => {
    expect(() => renderToStaticMarkup(<ThemeSwitcher />)).toThrow(
      /AppearanceProvider/,
    )
  })
})

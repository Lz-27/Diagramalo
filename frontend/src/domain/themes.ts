import type { NodeStyle } from './ir.ts'
import type { ShapeType } from './shapeRegistry.ts'

export const THEME_IDS = [
  'corporate-blue',
  'clean-slate',
  'minimal-gray',
  'emerald-ops',
] as const

export type ThemeId = (typeof THEME_IDS)[number]

export interface DiagramTheme {
  readonly id: ThemeId
  readonly name: string
  readonly node: NodeStyle
  readonly accent: NodeStyle
}

export const THEMES: Readonly<Record<ThemeId, DiagramTheme>> = {
  'corporate-blue': {
    id: 'corporate-blue',
    name: 'Corporativo azul',
    node: { fill: '#E4EEFB', stroke: '#1E4B8F', textColor: '#16305A' },
    accent: { fill: '#2F62B5', stroke: '#1B3F7A', textColor: '#FFFFFF' },
  },
  'clean-slate': {
    id: 'clean-slate',
    name: 'Pizarra limpia',
    node: { fill: '#F4F7FB', stroke: '#3E4C63', textColor: '#152033' },
    accent: { fill: '#334155', stroke: '#1E293B', textColor: '#FFFFFF' },
  },
  'minimal-gray': {
    id: 'minimal-gray',
    name: 'Gris minimalista',
    node: { fill: '#FFFFFF', stroke: '#374151', textColor: '#111827' },
    accent: { fill: '#EEF1F5', stroke: '#1F2937', textColor: '#111827' },
  },
  'emerald-ops': {
    id: 'emerald-ops',
    name: 'Esmeralda operativo',
    node: { fill: '#E9FBF3', stroke: '#047857', textColor: '#064E3B' },
    accent: { fill: '#047857', stroke: '#065F46', textColor: '#FFFFFF' },
  },
}

const ACCENT_SHAPES: ReadonlySet<ShapeType> = new Set<ShapeType>([
  'terminator',
  'connector',
  'offpage_connector',
])

export function getTheme(themeId: string): DiagramTheme {
  if (themeId in THEMES) {
    return THEMES[themeId as ThemeId]
  }
  return THEMES['corporate-blue']
}

export function getNodeStyle(themeId: string, shapeType: ShapeType): NodeStyle {
  const theme = getTheme(themeId)
  const palette = ACCENT_SHAPES.has(shapeType) ? theme.accent : theme.node
  return { ...palette }
}

export const DEFAULT_THEME_ID: ThemeId = 'corporate-blue'

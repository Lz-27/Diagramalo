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
    node: { fill: '#DCE6F2', stroke: '#2F5597', textColor: '#1F2A44' },
    accent: { fill: '#4472C4', stroke: '#2F5597', textColor: '#FFFFFF' },
  },
  'clean-slate': {
    id: 'clean-slate',
    name: 'Pizarra limpia',
    node: { fill: '#F1F5F9', stroke: '#475569', textColor: '#0F172A' },
    accent: { fill: '#334155', stroke: '#1E293B', textColor: '#FFFFFF' },
  },
  'minimal-gray': {
    id: 'minimal-gray',
    name: 'Gris minimalista',
    node: { fill: '#FFFFFF', stroke: '#4B5563', textColor: '#111827' },
    accent: { fill: '#E5E7EB', stroke: '#374151', textColor: '#111827' },
  },
  'emerald-ops': {
    id: 'emerald-ops',
    name: 'Esmeralda operativo',
    node: { fill: '#ECFDF5', stroke: '#047857', textColor: '#064E3B' },
    accent: { fill: '#059669', stroke: '#065F46', textColor: '#FFFFFF' },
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

import { createDemoTemplate } from '../domain/demoTemplate.ts'
import { FlowchartEdge } from '../components/Canvas/FlowEdge.tsx'
import { FlowchartNode } from '../components/Canvas/FlowchartNode.tsx'
import { Sidebar } from '../components/Sidebar/Sidebar.tsx'
import { elkLayoutEngine } from '../layout/elkLayout.ts'
import type {
  DiagramToolDefinition,
  ToolFilterId,
  ToolKind,
} from './types.ts'

/** Catálogo único de herramientas de la suite Diagramalo. */
export const TOOL_REGISTRY: readonly DiagramToolDefinition[] = [
  {
    kind: 'flowchart',
    name: 'Diagramas de Flujo',
    tagline: 'Procesos claros, sin dibujar a mano.',
    description:
      'Construye flujos paso a paso con 32 figuras ISO, ramas condicionales, ciclos, subprocesos y auto-layout ELK.js. Exporta a Word y Dia editables.',
    category: 'processes',
    icon: 'bi-diagram-3',
    status: 'available',
    route: '/app/flujos',
    supportedExports: ['docx', 'dia', 'json', 'svg', 'png'],
    createDefaultDocument: () => createDemoTemplate(),
    SidebarComponent: Sidebar,
    NodeComponents: { flowchart: FlowchartNode },
    EdgeComponents: { flowchartEdge: FlowchartEdge },
    layoutEngine: elkLayoutEngine,
  },
  {
    kind: 'er-chen',
    name: 'Entidad-Relación Chen',
    tagline: 'Modela datos con notación académica impecable.',
    description:
      'Entidades fuertes y débiles, atributos PK/FK/multivaluados y relaciones con cardinalidad. Genera SQL DDL y exporta diagramas nítidos.',
    category: 'databases',
    icon: 'bi-database',
    status: 'coming_soon',
    route: '/app/er-chen',
    supportedExports: ['sql', 'mermaid', 'svg', 'png', 'json'],
    createDefaultDocument: () => null,
  },
  {
    kind: 'uml-class',
    name: 'UML Clases',
    tagline: 'Arquitectura orientada a objetos en su idioma.',
    description:
      'Clases, interfaces, herencia, composición y multiplicidades con importación y exportación Mermaid y PlantUML.',
    category: 'uml',
    icon: 'bi-bounding-box-circles',
    status: 'coming_soon',
    route: '/app/uml-class',
    supportedExports: ['mermaid', 'plantuml', 'svg', 'png', 'json'],
    createDefaultDocument: () => null,
  },
  {
    kind: 'uml-usecase',
    name: 'UML Casos de Uso',
    tagline: 'Define alcance y actores de un vistazo.',
    description:
      'Actores, límites del sistema y relaciones include/extend para acordar requisitos con claridad.',
    category: 'uml',
    icon: 'bi-people',
    status: 'coming_soon',
    route: '/app/uml-usecase',
    supportedExports: ['svg', 'png', 'json'],
    createDefaultDocument: () => null,
  },
  {
    kind: 'uml-sequence',
    name: 'UML Secuencia',
    tagline: 'Mensajes y tiempo, ordenados automáticamente.',
    description:
      'Líneas de vida, fragmentos combinados y mensajes síncronos o asíncronos listos para documentación técnica.',
    category: 'uml',
    icon: 'bi-arrow-left-right',
    status: 'coming_soon',
    route: '/app/uml-sequence',
    supportedExports: ['svg', 'png', 'json'],
    createDefaultDocument: () => null,
  },
]

const TOOLS_BY_KIND: ReadonlyMap<ToolKind, DiagramToolDefinition> = new Map(
  TOOL_REGISTRY.map((tool) => [tool.kind, tool]),
)

const TOOLS_BY_ROUTE: ReadonlyMap<string, DiagramToolDefinition> = new Map(
  TOOL_REGISTRY.map((tool) => [tool.route, tool]),
)

/** Devuelve la definición de una herramienta por su identificador. */
export function getToolByKind(kind: string): DiagramToolDefinition | undefined {
  return TOOLS_BY_KIND.get(kind as ToolKind)
}

/** Devuelve la herramienta registrada para una ruta de editor. */
export function getToolByRoute(route: string): DiagramToolDefinition | undefined {
  return TOOLS_BY_ROUTE.get(route)
}

/** Herramienta por defecto de la suite (Diagramas de Flujo). */
export const DEFAULT_TOOL: DiagramToolDefinition = TOOLS_BY_KIND.get('flowchart')!

/** Filtra el catálogo respetando el orden de registro. */
export function filterTools(
  tools: readonly DiagramToolDefinition[],
  filter: ToolFilterId,
): DiagramToolDefinition[] {
  if (filter === 'all') {
    return [...tools]
  }
  if (filter === 'coming_soon') {
    return tools.filter((tool) => tool.status === 'coming_soon')
  }
  return tools.filter((tool) => tool.category === filter)
}

/** Busca herramientas por nombre o descripción (sin distinguir mayúsculas). */
export function searchTools(
  tools: readonly DiagramToolDefinition[],
  query: string,
): DiagramToolDefinition[] {
  const normalized = query.trim().toLocaleLowerCase('es')
  if (!normalized) {
    return [...tools]
  }
  return tools.filter((tool) => {
    const haystack = [
      tool.name,
      tool.tagline,
      tool.description,
      tool.supportedExports.join(' '),
    ]
      .join(' ')
      .toLocaleLowerCase('es')
    return haystack.includes(normalized)
  })
}

/** Crea la plantilla inicial de una herramienta o `null` si no está lista. */
export function createDefaultDocumentFor(toolKind: ToolKind) {
  return getToolByKind(toolKind)?.createDefaultDocument() ?? null
}

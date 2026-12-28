import { z } from 'zod'
import { SHAPE_TYPES } from './shapeRegistry.ts'

/**
 * Contrato único de representación intermedia (IR: `DiagramDocument`).
 *
 * Espejo de `backend/app/domain/ir_models.py`. Las coordenadas y dimensiones
 * están en píxeles lógicos (base 96 DPI).
 */

/** Tipos de diagrama que comparten el contrato IR base (Fase 1: solo flujo). */
export const DIAGRAM_KINDS = ['flowchart'] as const
export type DiagramKind = (typeof DIAGRAM_KINDS)[number]
export const DEFAULT_DIAGRAM_KIND: DiagramKind = 'flowchart'

export const DIRECTIONS = ['TB', 'LR'] as const
export type Direction = (typeof DIRECTIONS)[number]

export const HANDLES = ['top', 'right', 'bottom', 'left'] as const
export type Handle = (typeof HANDLES)[number]

export const EDGE_TYPES = ['orthogonal', 'straight', 'smoothstep'] as const
export type EdgeType = (typeof EDGE_TYPES)[number]

export const nodeStyleSchema = z.object({
  fill: z.string().min(1),
  stroke: z.string().min(1),
  textColor: z.string().min(1),
})

export const diagramMetaSchema = z.object({
  title: z.string(),
  /** Tipo de diagrama; ausente en JSON históricos equivale a `flowchart`. */
  kind: z.enum(DIAGRAM_KINDS).default(DEFAULT_DIAGRAM_KIND),
  direction: z.enum(DIRECTIONS).default('TB'),
  theme: z.string().min(1).default('corporate-blue'),
  version: z.string().min(1).default('1.0'),
})

export const diagramNodeSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().nonnegative(),
  type: z.enum(SHAPE_TYPES),
  label: z.string().default(''),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  style: nodeStyleSchema.nullish(),
  /** Diagrama del proyecto que ejecuta este paso como subproceso (`predefined_process`). */
  subprocessId: z.string().min(1).optional(),
})

export const diagramEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.enum(HANDLES),
  targetHandle: z.enum(HANDLES),
  label: z.string().default(''),
  type: z.enum(EDGE_TYPES).default('orthogonal'),
})

export const diagramDocumentSchema = z
  .object({
    meta: diagramMetaSchema,
    nodes: z.array(diagramNodeSchema),
    edges: z.array(diagramEdgeSchema),
  })
  .superRefine((document, context) => {
    const nodeIds = new Set<string>()
    document.nodes.forEach((node, index) => {
      if (nodeIds.has(node.id)) {
        context.addIssue({
          code: 'custom',
          path: ['nodes', index, 'id'],
          message: `ID de nodo duplicado: '${node.id}'`,
        })
      }
      nodeIds.add(node.id)
    })

    const edgeIds = new Set<string>()
    document.edges.forEach((edge, index) => {
      if (edgeIds.has(edge.id)) {
        context.addIssue({
          code: 'custom',
          path: ['edges', index, 'id'],
          message: `ID de arista duplicado: '${edge.id}'`,
        })
      }
      edgeIds.add(edge.id)

      if (!nodeIds.has(edge.source)) {
        context.addIssue({
          code: 'custom',
          path: ['edges', index, 'source'],
          message: `La arista '${edge.id}' referencia un nodo origen inexistente: '${edge.source}'`,
        })
      }
      if (!nodeIds.has(edge.target)) {
        context.addIssue({
          code: 'custom',
          path: ['edges', index, 'target'],
          message: `La arista '${edge.id}' referencia un nodo destino inexistente: '${edge.target}'`,
        })
      }
    })
  })

export type NodeStyle = z.infer<typeof nodeStyleSchema>
export type DiagramMeta = z.infer<typeof diagramMetaSchema>
export type DiagramNode = z.infer<typeof diagramNodeSchema>
export type DiagramEdge = z.infer<typeof diagramEdgeSchema>
export type DiagramDocument = z.infer<typeof diagramDocumentSchema>

export function validateDiagramDocument(input: unknown): DiagramDocument {
  return diagramDocumentSchema.parse(input)
}

export function safeValidateDiagramDocument(input: unknown) {
  return diagramDocumentSchema.safeParse(input)
}

export function formatValidationIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'documento'
    return `${path}: ${issue.message}`
  })
}

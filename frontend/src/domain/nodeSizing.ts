import type { DiagramDocument, DiagramNode } from './ir.ts'
import { getShapeDefinition, type ShapeType } from './shapeRegistry.ts'

/**
 * Estimación del espacio necesario para una etiqueta multilínea.
 *
 * Las métricas buscan ser ligeramente conservadoras para que el nodo nunca
 * recorte el texto. El alto calculado se guarda en el IR (`DiagramNode.height`)
 * antes de ejecutar ELK.js, de modo que pantalla, Word y Dia comparten la misma
 * caja suficiente para el contenido.
 */

const LINE_HEIGHT_EM = 1.25
const CHAR_WIDTH_EM = 0.62
const HEIGHT_STEP = 4

interface LabelMetrics {
  readonly fontSize: number
  readonly paddingX: number
  readonly paddingY: number
  readonly widthFactor: number
}

const DEFAULT_METRICS: LabelMetrics = {
  fontSize: 13.5,
  paddingX: 36,
  paddingY: 24,
  widthFactor: 1,
}

// Refleja los paddings y tamaños tipográficos de `canvas.css` para cada figura.
const SHAPE_METRICS: Partial<Record<ShapeType, Partial<LabelMetrics>>> = {
  decision: { fontSize: 13, paddingX: 60, paddingY: 40, widthFactor: 0.78 },
  terminator: { paddingX: 52, paddingY: 20 },
  connector: { fontSize: 12, paddingX: 32, paddingY: 32, widthFactor: 0.85 },
  offpage_connector: { paddingY: 36 },
  card: { paddingX: 42 },
  data: { paddingX: 52 },
  preparation: { paddingX: 52 },
  manual_input: { paddingX: 52 },
  manual_operation: { paddingX: 52 },
  multidocument: { paddingX: 42, paddingY: 28 },
  predefined_process: { paddingX: 48 },
  internal_storage: { paddingY: 30 },
  direct_access: { paddingX: 38 },
  magnetic_disk: { paddingX: 28, paddingY: 30 },
  for_loop: { paddingX: 52 },
  while_loop: { paddingX: 52 },
  do_while_loop: { paddingX: 52 },
}

function metricsFor(type: ShapeType): LabelMetrics {
  return { ...DEFAULT_METRICS, ...SHAPE_METRICS[type] }
}

/**
 * Cuenta cuántas líneas ocupará una etiqueta al envolverse en un ancho máximo
 * de caracteres. Respeta palabras completas y parte únicamente las palabras
 * que por sí solas exceden el ancho disponible.
 */
export function estimateWrappedLineCount(label: string, maxCharsPerLine: number): number {
  const words = label.trim().split(/\s+/).filter((word) => word.length > 0)
  if (words.length === 0) {
    return 1
  }

  const maxChars = Math.max(1, Math.floor(maxCharsPerLine))
  let lines = 1
  let lineLength = 0

  const placeWord = (wordLength: number): void => {
    if (lineLength === 0) {
      if (wordLength <= maxChars) {
        lineLength = wordLength
        return
      }
      lines += Math.ceil(wordLength / maxChars) - 1
      const remainder = wordLength % maxChars
      lineLength = remainder === 0 ? maxChars : remainder
      return
    }

    if (lineLength + 1 + wordLength <= maxChars) {
      lineLength += 1 + wordLength
      return
    }

    lines += 1
    lineLength = 0
    placeWord(wordLength)
  }

  for (const word of words) {
    placeWord(word.length)
  }

  return lines
}

/** Calcula el alto mínimo del nodo para mostrar su etiqueta sin recortes. */
export function computeNodeHeight(type: ShapeType, label: string, width: number): number {
  const shape = getShapeDefinition(type)
  const metrics = metricsFor(type)
  const contentWidth = Math.max(1, width - metrics.paddingX)
  const usableWidth = Math.max(1, contentWidth * metrics.widthFactor)
  const charWidth = metrics.fontSize * CHAR_WIDTH_EM
  const maxCharsPerLine = Math.max(1, Math.floor(usableWidth / charWidth))
  const lines = estimateWrappedLineCount(label, maxCharsPerLine)
  const requiredHeight = metrics.paddingY + lines * metrics.fontSize * LINE_HEIGHT_EM
  const roundedHeight = Math.ceil(requiredHeight / HEIGHT_STEP) * HEIGHT_STEP
  return Math.max(shape.defaultHeight, roundedHeight)
}

/**
 * Ajusta el alto de un nodo a su etiqueta actual, conservando el ancho y el
 * resto de propiedades. Si el alto ya coincide devuelve la misma referencia.
 */
export function fitNodeToLabel(node: DiagramNode): DiagramNode {
  const height = computeNodeHeight(node.type, node.label, node.width)
  return height === node.height ? node : { ...node, height }
}

/**
 * Normaliza los altos de un documento importado o restaurado: crece los nodos
 * cuyo texto no cabe, pero conserva los altos personalizados más holgados.
 */
export function fitDocumentNodesToLabels(document: DiagramDocument): DiagramDocument {
  let changed = false
  const nodes = document.nodes.map((node) => {
    const minimumHeight = computeNodeHeight(node.type, node.label, node.width)
    if (node.height >= minimumHeight) {
      return node
    }
    changed = true
    return { ...node, height: minimumHeight }
  })
  return changed ? { ...document, nodes } : document
}

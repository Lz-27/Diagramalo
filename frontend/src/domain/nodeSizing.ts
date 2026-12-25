import type { DiagramDocument, DiagramNode } from './ir.ts'
import { getShapeDefinition, type ShapeType } from './shapeRegistry.ts'
import {
  SWITCH_DEFAULT_OPTION_COUNT,
  computeSwitchWidthForOptions,
} from './switchGeometry.ts'

/**
 * Estimación del espacio necesario para una etiqueta multilínea.
 *
 * Las métricas buscan ser ligeramente conservadoras para que el nodo nunca
 * recorte el texto. El tamaño calculado se guarda en el IR (`width` y
 * `height`) antes de ejecutar ELK.js, de modo que pantalla, Word y Dia
 * comparten la misma caja suficiente para el contenido.
 */

const LINE_HEIGHT_EM = 1.25
const CHAR_WIDTH_EM = 0.62
const HEIGHT_STEP = 4
const WIDTH_STEP = 4
/** Crecimiento máximo del ancho respecto al ancho por defecto de la figura. */
const MAX_WIDTH_FACTOR = 1.8

export interface NodeSize {
  readonly width: number
  readonly height: number
}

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
  connector: { fontSize: 11, paddingX: 22, paddingY: 22, widthFactor: 0.85 },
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

function splitLabelLines(label: string): string[] {
  return label.split(/\r?\n/)
}

function roundUpToStep(value: number, step: number): number {
  return Math.ceil(value / step) * step
}

/**
 * Cuenta cuántas líneas ocupará una etiqueta al envolverse en un ancho máximo
 * de caracteres. Respeta saltos de línea explícitos, palabras completas y
 * parte únicamente las palabras que por sí solas exceden el ancho disponible.
 */
export function estimateWrappedLineCount(label: string, maxCharsPerLine: number): number {
  const maxChars = Math.max(1, Math.floor(maxCharsPerLine))
  let totalLines = 0

  for (const paragraph of splitLabelLines(label)) {
    const words = paragraph.trim().split(/\s+/).filter((word) => word.length > 0)
    if (words.length === 0) {
      totalLines += 1
      continue
    }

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

    totalLines += lines
  }

  return Math.max(1, totalLines)
}

/**
 * Calcula un ancho cómodo para la etiqueta: parte del ancho por defecto de la
 * figura y crece hasta un máximo razonable según la línea más larga, de modo
 * que textos extensos se repartan mejor antes de aumentar el alto.
 */
export function computeNodeWidth(
  type: ShapeType,
  label: string,
  optionCount?: number,
): number {
  const shape = getShapeDefinition(type)
  const metrics = metricsFor(type)
  const longestLine = splitLabelLines(label).reduce(
    (longest, line) => Math.max(longest, line.length),
    0,
  )
  const labelWidth =
    longestLine === 0
      ? shape.defaultWidth
      : Math.min(
          Math.max(
            shape.defaultWidth,
            roundUpToStep(shape.defaultWidth * MAX_WIDTH_FACTOR, WIDTH_STEP),
          ),
          Math.max(
            shape.defaultWidth,
            roundUpToStep(
              metrics.paddingX +
                (longestLine * metrics.fontSize * CHAR_WIDTH_EM) / metrics.widthFactor,
              WIDTH_STEP,
            ),
          ),
        )

  if (type !== 'switch') {
    return labelWidth
  }

  const switchWidth = computeSwitchWidthForOptions(
    optionCount ?? SWITCH_DEFAULT_OPTION_COUNT,
    shape.defaultWidth,
  )
  return Math.max(labelWidth, switchWidth)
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

/** Calcula ancho y alto a partir del contenido actual de la etiqueta. */
export function computeNodeSize(
  type: ShapeType,
  label: string,
  optionCount?: number,
): NodeSize {
  const width = computeNodeWidth(type, label, optionCount)
  const height = computeNodeHeight(type, label, width)
  return { width, height }
}

/**
 * Ajusta ancho y alto de un nodo a su etiqueta actual. Si el tamaño ya
 * coincide devuelve la misma referencia. En `switch`, `optionCount` mantiene
 * el ancho mínimo necesario para sus casillas de opción.
 */
export function fitNodeToLabel(node: DiagramNode, optionCount?: number): DiagramNode {
  const { width, height } = computeNodeSize(node.type, node.label, optionCount)
  return width === node.width && height === node.height
    ? node
    : { ...node, width, height }
}

/**
 * Normaliza los altos de un documento importado o restaurado: crece los nodos
 * cuyo texto no cabe y conserva los anchos personalizados y los altos más
 * holgados. Los `switch` también crecen si tienen más casillas que ancho.
 */
export function fitDocumentNodesToLabels(
  document: DiagramDocument,
  switchOptionCounts: Readonly<Record<string, number>> = {},
): DiagramDocument {
  let changed = false
  const nodes = document.nodes.map((node) => {
    const minimumWidth =
      node.type === 'switch'
        ? computeNodeWidth(
            node.type,
            node.label,
            switchOptionCounts[node.id] ?? SWITCH_DEFAULT_OPTION_COUNT,
          )
        : node.width
    const width = Math.max(node.width, minimumWidth)
    const minimumHeight = computeNodeHeight(node.type, node.label, width)
    const height = Math.max(node.height, minimumHeight)
    if (width === node.width && height === node.height) {
      return node
    }
    changed = true
    return { ...node, width, height }
  })
  return changed ? { ...document, nodes } : document
}

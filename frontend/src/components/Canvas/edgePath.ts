export interface PathPoint {
  readonly x: number
  readonly y: number
}

const EPSILON = 0.01
const DEFAULT_CORNER_RADIUS = 10

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100
}

function samePoint(a: PathPoint, b: PathPoint): boolean {
  return Math.abs(a.x - b.x) <= EPSILON && Math.abs(a.y - b.y) <= EPSILON
}

function isCollinear(previous: PathPoint, current: PathPoint, next: PathPoint): boolean {
  const inX = current.x - previous.x
  const inY = current.y - previous.y
  const outX = next.x - current.x
  const outY = next.y - current.y
  const cross = inX * outY - inY * outX
  const dot = inX * outX + inY * outY
  const inLength = Math.hypot(inX, inY)
  const outLength = Math.hypot(outX, outY)
  return (
    Math.abs(cross) <= EPSILON * Math.max(1, inLength * outLength) && dot >= 0
  )
}

/**
 * Limpia una polilínea para dibujarla: elimina puntos duplicados y vértices
 * intermedios colineales que no aportan ningún quiebre.
 */
export function simplifyPolyline(points: readonly PathPoint[]): PathPoint[] {
  const deduplicated: PathPoint[] = []
  for (const point of points) {
    const previous = deduplicated[deduplicated.length - 1]
    if (!previous || !samePoint(previous, point)) {
      deduplicated.push({ x: point.x, y: point.y })
    }
  }

  if (deduplicated.length <= 2) {
    return deduplicated
  }

  const simplified: PathPoint[] = [deduplicated[0]]
  for (let index = 1; index < deduplicated.length - 1; index += 1) {
    const previous = simplified[simplified.length - 1]
    const current = deduplicated[index]
    const next = deduplicated[index + 1]
    if (!isCollinear(previous, current, next)) {
      simplified.push(current)
    }
  }
  simplified.push(deduplicated[deduplicated.length - 1])
  return simplified
}

/**
 * Convierte una polilínea ortogonal en un atributo `d` de SVG con esquinas
 * redondeadas. El radio se limita a la mitad de cada tramo adyacente para que
 * tramos cortos no se deformen ni se crucen.
 */
export function buildRoundedOrthogonalPath(
  points: readonly PathPoint[],
  radius: number = DEFAULT_CORNER_RADIUS,
): string {
  const simplified = simplifyPolyline(points)
  if (simplified.length < 2) {
    return ''
  }

  const safeRadius = Math.max(0, radius)
  const commands: string[] = [
    `M ${roundCoordinate(simplified[0].x)} ${roundCoordinate(simplified[0].y)}`,
  ]

  for (let index = 1; index < simplified.length - 1; index += 1) {
    const previous = simplified[index - 1]
    const vertex = simplified[index]
    const next = simplified[index + 1]

    const inX = vertex.x - previous.x
    const inY = vertex.y - previous.y
    const outX = next.x - vertex.x
    const outY = next.y - vertex.y
    const inLength = Math.hypot(inX, inY)
    const outLength = Math.hypot(outX, outY)

    if (inLength <= EPSILON || outLength <= EPSILON) {
      commands.push(`L ${roundCoordinate(vertex.x)} ${roundCoordinate(vertex.y)}`)
      continue
    }

    const cornerRadius = Math.min(safeRadius, inLength / 2, outLength / 2)
    if (cornerRadius <= EPSILON) {
      commands.push(`L ${roundCoordinate(vertex.x)} ${roundCoordinate(vertex.y)}`)
      continue
    }

    const entryX = vertex.x - (inX / inLength) * cornerRadius
    const entryY = vertex.y - (inY / inLength) * cornerRadius
    const exitX = vertex.x + (outX / outLength) * cornerRadius
    const exitY = vertex.y + (outY / outLength) * cornerRadius

    commands.push(
      `L ${roundCoordinate(entryX)} ${roundCoordinate(entryY)}`,
      `Q ${roundCoordinate(vertex.x)} ${roundCoordinate(vertex.y)} ${roundCoordinate(exitX)} ${roundCoordinate(exitY)}`,
    )
  }

  const last = simplified[simplified.length - 1]
  commands.push(`L ${roundCoordinate(last.x)} ${roundCoordinate(last.y)}`)
  return commands.join(' ')
}

/** Punto medio de una polilínea (útil como respaldo de etiquetas). */
export function midpointOfPolyline(points: readonly PathPoint[]): PathPoint {
  const simplified = simplifyPolyline(points)
  if (simplified.length === 0) {
    return { x: 0, y: 0 }
  }
  if (simplified.length === 1) {
    return { ...simplified[0] }
  }

  const lengths: number[] = []
  let total = 0
  for (let index = 1; index < simplified.length; index += 1) {
    const length = Math.hypot(
      simplified[index].x - simplified[index - 1].x,
      simplified[index].y - simplified[index - 1].y,
    )
    lengths.push(length)
    total += length
  }
  if (total === 0) {
    return { ...simplified[0] }
  }

  let remaining = total / 2
  for (let index = 0; index < lengths.length; index += 1) {
    const length = lengths[index]
    if (remaining <= length) {
      const start = simplified[index]
      const end = simplified[index + 1]
      const ratio = length === 0 ? 0 : remaining / length
      return {
        x: roundCoordinate(start.x + (end.x - start.x) * ratio),
        y: roundCoordinate(start.y + (end.y - start.y) * ratio),
      }
    }
    remaining -= length
  }

  const last = simplified[simplified.length - 1]
  return { x: last.x, y: last.y }
}

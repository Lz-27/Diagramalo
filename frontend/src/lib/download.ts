const MAX_SLUG_LENGTH = 64
const MAX_FILENAME_LENGTH = 160

const EXTENDED_FILENAME = /filename\*\s*=\s*(?:utf-8'')?([^;]+)/i
const QUOTED_FILENAME = /filename\s*=\s*"((?:[^"\\]|\\.)*)"/i
const BARE_FILENAME = /filename\s*=\s*([^;]+)/i

/**
 * Convierte el título del diagrama en un nombre de archivo seguro y legible:
 * sin acentos, en minúsculas y separado por guiones.
 */
export function slugifyFilename(input: string, fallback = 'diagrama'): string {
  const ascii = input.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const slug = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '')
  return slug.length > 0 ? slug : fallback
}

const RESERVED_FILENAME_CHARACTERS = new Set(['<', '>', ':', '"', '|', '?', '*'])

function stripControlCharacters(value: string): string {
  let result = ''
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0
    if (code < 32 || code === 127 || RESERVED_FILENAME_CHARACTERS.has(character)) {
      continue
    }
    result += character
  }
  return result
}

/** Limpia un nombre recibido del servidor: sin rutas, controles ni caracteres inválidos. */
export function sanitizeFilename(candidate: string, fallback: string): string {
  const baseName = candidate.replace(/^.*[\\/]/, '')
  const cleaned = stripControlCharacters(baseName)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, MAX_FILENAME_LENGTH)
    .trim()
  return cleaned.length > 0 ? cleaned : fallback
}

function decodeFilenameValue(value: string): string {
  const unquoted = value.trim().replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1')
  try {
    return decodeURIComponent(unquoted)
  } catch {
    return unquoted
  }
}

/**
 * Extrae el nombre de archivo de una cabecera `Content-Disposition`.
 * Prioriza `filename*` (RFC 5987), luego `filename="..."` y por último sin comillas.
 */
export function filenameFromDisposition(
  header: string | null | undefined,
  fallback: string,
): string {
  if (!header) {
    return fallback
  }
  const extended = EXTENDED_FILENAME.exec(header)
  if (extended) {
    return sanitizeFilename(decodeFilenameValue(extended[1]), fallback)
  }
  const quoted = QUOTED_FILENAME.exec(header)
  if (quoted) {
    return sanitizeFilename(decodeFilenameValue(quoted[1]), fallback)
  }
  const bare = BARE_FILENAME.exec(header)
  if (bare) {
    return sanitizeFilename(decodeFilenameValue(bare[1]), fallback)
  }
  return fallback
}

/** Dispara la descarga de un blob en el navegador liberando la URL temporal. */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1500)
}

/** Descarga texto UTF-8 (por ejemplo el JSON del diagrama). */
export function downloadText(
  filename: string,
  text: string,
  mimeType = 'application/json',
): void {
  downloadBlob(filename, new Blob([text], { type: `${mimeType};charset=utf-8` }))
}

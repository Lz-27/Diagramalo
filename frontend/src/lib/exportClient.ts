import type { DiagramDocument } from '../domain/ir.ts'
import { notifySessionExpired } from '../shared/auth/sessionEvents.ts'
import { getAccessToken } from '../shared/auth/tokenStore.ts'
import { filenameFromDisposition, slugifyFilename } from './download.ts'

export const EXPORT_FORMATS = ['docx', 'dia'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export const EXPORT_ENDPOINTS: Readonly<Record<ExportFormat, string>> = {
  docx: '/api/export/docx',
  dia: '/api/export/dia',
}

export const EXPORT_LABELS: Readonly<Record<ExportFormat, string>> = {
  docx: 'Word (.docx)',
  dia: 'Dia (.dia)',
}

export const EXPORT_ACCEPT: Readonly<Record<ExportFormat, string>> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  dia: 'application/x-dia-diagram',
}

export interface ExportRequestSuccess {
  readonly ok: true
  readonly blob: Blob
  readonly filename: string
}

export interface ExportRequestFailure {
  readonly ok: false
  readonly error: string
  readonly status?: number
}

export type ExportRequestResult = ExportRequestSuccess | ExportRequestFailure

export interface RequestExportOptions {
  fetchImpl?: typeof fetch
}

const MAX_ERROR_CHARS = 240

function cleanMessage(value: string): string | undefined {
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return undefined
  }
  return normalized.length > MAX_ERROR_CHARS
    ? `${normalized.slice(0, MAX_ERROR_CHARS - 1).trimEnd()}…`
    : normalized
}

/** Extrae un mensaje legible de las respuestas de error de FastAPI. */
export function extractErrorDetail(payload: unknown): string | undefined {
  if (typeof payload === 'string') {
    return cleanMessage(payload)
  }
  if (!payload || typeof payload !== 'object') {
    return undefined
  }
  const record = payload as Record<string, unknown>
  const detail = record.detail ?? record.message ?? record.error
  if (typeof detail === 'string') {
    return cleanMessage(detail)
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') {
          return item
        }
        if (item && typeof item === 'object') {
          const message = (item as Record<string, unknown>).msg
          if (typeof message === 'string') {
            return message
          }
        }
        return ''
      })
      .filter((message) => message.trim().length > 0)
    return messages.length > 0 ? cleanMessage(messages.join('; ')) : undefined
  }
  return undefined
}

async function readErrorDetail(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text()
    if (!text.trim()) {
      return undefined
    }
    try {
      return extractErrorDetail(JSON.parse(text)) ?? cleanMessage(text)
    } catch {
      return cleanMessage(text)
    }
  } catch {
    return undefined
  }
}

/**
 * Solicita al backend la exportación binaria del documento actual (`docx` o
 * `dia`). Nunca lanza: devuelve un resultado discriminado listo para la UI.
 */
export async function requestExport(
  format: ExportFormat,
  document: DiagramDocument,
  options: RequestExportOptions = {},
): Promise<ExportRequestResult> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      error: 'Este entorno no permite realizar solicitudes de exportación.',
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: EXPORT_ACCEPT[format],
  }
  const token = getAccessToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetchImpl(EXPORT_ENDPOINTS[format], {
      method: 'POST',
      headers,
      body: JSON.stringify(document),
    })
  } catch {
    return {
      ok: false,
      error:
        'No se pudo conectar con el servidor de exportación. Comprueba que el backend esté activo.',
    }
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response)
    if (response.status === 401) {
      notifySessionExpired()
    }
    const reason =
      response.status === 404
        ? 'El servicio de exportación aún no está disponible en el backend (HTTP 404).'
        : `El servidor de exportación respondió con error HTTP ${response.status}.`
    return {
      ok: false,
      error: detail ? `${reason} ${detail}` : reason,
      status: response.status,
    }
  }

  try {
    const blob = await response.blob()
    const fallback = `${slugifyFilename(document.meta.title)}.${format}`
    const filename = filenameFromDisposition(
      response.headers?.get?.('Content-Disposition') ?? null,
      fallback,
    )
    return { ok: true, blob, filename }
  } catch {
    return {
      ok: false,
      error: 'La respuesta del servidor no pudo leerse como archivo descargable.',
    }
  }
}

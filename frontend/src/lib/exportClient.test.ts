import { describe, expect, it, vi } from 'vitest'
import { createDemoTemplate } from '../domain/demoTemplate.ts'
import { setAccessToken } from '../shared/auth/tokenStore.ts'
import {
  EXPORT_ENDPOINTS,
  EXPORT_FORMATS,
  EXPORT_LABELS,
  extractErrorDetail,
  requestExport,
} from './exportClient.ts'

const DOCUMENT = createDemoTemplate()

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('exportClient', () => {
  it('expone endpoints y etiquetas para los dos formatos binarios', () => {
    expect(EXPORT_FORMATS).toEqual(['docx', 'dia'])
    expect(EXPORT_ENDPOINTS).toEqual({
      docx: '/api/export/docx',
      dia: '/api/export/dia',
    })
    expect(EXPORT_LABELS.docx).toContain('.docx')
    expect(EXPORT_LABELS.dia).toContain('.dia')
  })

  it('envía el documento al endpoint del formato y devuelve el archivo', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      new Response(new Blob(['PK']), {
        status: 200,
        headers: {
          'Content-Disposition':
            'attachment; filename="fallback.docx"; filename*=UTF-8\'\'Flujo%20de%20referencia.docx',
        },
      }),
    )

    const result = await requestExport('docx', DOCUMENT, { fetchImpl })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.filename).toBe('Flujo de referencia.docx')
      expect(result.blob).toBeInstanceOf(Blob)
    }
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('/api/export/docx')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(JSON.stringify(DOCUMENT))
    const headers = init?.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Accept).toContain('wordprocessingml')
  })

  it('usa un nombre de respaldo derivado del título si falta Content-Disposition', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response(new Blob(['dia']), { status: 200 }),
    )

    const result = await requestExport('dia', DOCUMENT, { fetchImpl })

    expect(result).toMatchObject({
      ok: true,
      filename: 'flujo-de-referencia.dia',
    })
  })

  it('informa cuando el endpoint todavía no existe en el backend (404)', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      jsonResponse({ detail: 'Not Found' }, 404),
    )

    const result = await requestExport('docx', DOCUMENT, { fetchImpl })

    expect(result).toEqual({
      ok: false,
      status: 404,
      error:
        'El servicio de exportación aún no está disponible en el backend (HTTP 404). Not Found',
    })
  })

  it('resume los errores de validación de FastAPI y respuestas sin cuerpo', async () => {
    const validationFetch = vi.fn<typeof fetch>(async () =>
      jsonResponse(
        { detail: [{ msg: 'nodes debe ser una lista' }, { msg: 'meta requerido' }] },
        422,
      ),
    )
    const validation = await requestExport('dia', DOCUMENT, {
      fetchImpl: validationFetch,
    })
    expect(validation.ok).toBe(false)
    if (!validation.ok) {
      expect(validation.error).toContain('HTTP 422')
      expect(validation.error).toContain('nodes debe ser una lista; meta requerido')
    }

    const proxyFetch = vi.fn<typeof fetch>(
      async () => new Response('', { status: 500 }),
    )
    const proxy = await requestExport('dia', DOCUMENT, { fetchImpl: proxyFetch })
    expect(proxy).toEqual({
      ok: false,
      status: 500,
      error: 'El servidor de exportación respondió con error HTTP 500.',
    })
  })

  it('captura fallos de red sin lanzar excepciones', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })

    const result = await requestExport('docx', DOCUMENT, { fetchImpl })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('No se pudo conectar con el servidor')
      expect(result.status).toBeUndefined()
    }
  })

  it('adjunta el JWT de sesión al solicitar exportaciones autenticadas', async () => {
    setAccessToken('jwt-export')
    try {
      const fetchImpl = vi.fn<typeof fetch>(async () => {
        return new Response(new Blob(['docx']), { status: 200 })
      })

      await requestExport('docx', DOCUMENT, { fetchImpl })

      const [, init] = fetchImpl.mock.calls[0]
      const headers = init?.headers as Record<string, string>
      expect(headers.Authorization).toBe('Bearer jwt-export')
      expect(headers['Content-Type']).toBe('application/json')
    } finally {
      setAccessToken(null)
    }
  })

  it('extrae detalles legibles de distintas formas de error', () => {
    expect(extractErrorDetail('  algo\r\nfalló  ')).toBe('algo falló')
    expect(extractErrorDetail({ detail: 'Documento inválido' })).toBe(
      'Documento inválido',
    )
    expect(extractErrorDetail({ message: 'Sin exportadores' })).toBe(
      'Sin exportadores',
    )
    expect(extractErrorDetail({ detail: [{ msg: 'a' }, { msg: 'b' }] })).toBe('a; b')
    expect(extractErrorDetail({ detail: [] })).toBeUndefined()
    expect(extractErrorDetail(null)).toBeUndefined()
    expect(extractErrorDetail({ detail: 'x'.repeat(400) })).toHaveLength(240)
  })
})

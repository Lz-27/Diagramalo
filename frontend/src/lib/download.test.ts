import { describe, expect, it } from 'vitest'
import {
  filenameFromDisposition,
  sanitizeFilename,
  slugifyFilename,
} from './download.ts'

describe('slugifyFilename', () => {
  it('normaliza títulos con acentos, signos y espacios', () => {
    expect(slugifyFilename('Flujo de referencia')).toBe('flujo-de-referencia')
    expect(slugifyFilename('  ¿Condición cumplida?  ')).toBe('condicion-cumplida')
    expect(slugifyFilename('Aprobación — área de crédito')).toBe(
      'aprobacion-area-de-credito',
    )
  })

  it('usa el respaldo cuando no queda ningún carácter útil', () => {
    expect(slugifyFilename('¿? ¡!')).toBe('diagrama')
    expect(slugifyFilename('', 'flujo')).toBe('flujo')
  })

  it('limita la longitud sin dejar guiones colgantes', () => {
    const slug = slugifyFilename('a'.repeat(50) + ' ' + 'b'.repeat(50))
    expect(slug.length).toBeLessThanOrEqual(64)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('sanitizeFilename', () => {
  it('descarta rutas, controles y caracteres inválidos', () => {
    expect(sanitizeFilename('../../etc/passwd', 'x.docx')).toBe('passwd')
    expect(sanitizeFilename('C:\\temp\\flujo?.docx', 'x.docx')).toBe(
      'flujo.docx',
    )
    expect(sanitizeFilename('flujo\u0000\n  final.docx', 'x.docx')).toBe(
      'flujo final.docx',
    )
  })

  it('cae al respaldo si el nombre queda vacío', () => {
    expect(sanitizeFilename('...', 'diagrama.docx')).toBe('diagrama.docx')
    expect(sanitizeFilename('   ', 'diagrama.docx')).toBe('diagrama.docx')
  })
})

describe('filenameFromDisposition', () => {
  it('prioriza filename* RFC 5987 y decodifica su valor', () => {
    expect(
      filenameFromDisposition(
        `attachment; filename="fallback.docx"; filename*=UTF-8''Flujo%20de%20referencia.docx`,
        'diagrama.docx',
      ),
    ).toBe('Flujo de referencia.docx')
  })

  it('lee filename entre comillas y sin comillas', () => {
    expect(
      filenameFromDisposition('attachment; filename="flujo final.docx"', 'x.docx'),
    ).toBe('flujo final.docx')
    expect(
      filenameFromDisposition('attachment; filename=flujo.docx', 'x.docx'),
    ).toBe('flujo.docx')
  })

  it('tolera valores percent-encoding inválidos y cabeceras ausentes', () => {
    expect(
      filenameFromDisposition('attachment; filename="100%logro.docx"', 'x.docx'),
    ).toBe('100%logro.docx')
    expect(filenameFromDisposition(null, 'diagrama.docx')).toBe('diagrama.docx')
    expect(filenameFromDisposition('inline', 'diagrama.docx')).toBe(
      'diagrama.docx',
    )
  })

  it('sanea rutas maliciosas devueltas por el servidor', () => {
    expect(
      filenameFromDisposition(
        'attachment; filename="../../flujo.docx"',
        'diagrama.docx',
      ),
    ).toBe('flujo.docx')
  })
})

import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from './demoTemplate.ts'
import type { DiagramNode } from './ir.ts'
import { diagramDocumentSchema } from './ir.ts'
import {
  computeNodeHeight,
  computeNodeWidth,
  estimateWrappedLineCount,
  fitDocumentNodesToLabels,
  fitNodeToLabel,
} from './nodeSizing.ts'
import { getShapeDefinition } from './shapeRegistry.ts'

describe('nodeSizing.ts', () => {
  it('estima líneas respetando palabras y partiendo tokens que exceden el ancho', () => {
    expect(estimateWrappedLineCount('', 12)).toBe(1)
    expect(estimateWrappedLineCount('   ', 12)).toBe(1)
    expect(estimateWrappedLineCount('Inicio', 12)).toBe(1)
    expect(estimateWrappedLineCount('uno dos tres', 7)).toBe(2)
    expect(estimateWrappedLineCount('uno dos tres cuatro', 7)).toBe(3)
    expect(estimateWrappedLineCount('x'.repeat(20), 10)).toBe(2)
    expect(estimateWrappedLineCount('a'.repeat(25), 10)).toBe(3)
  })

  it('respeta saltos de línea explícitos al estimar y dimensionar la etiqueta', () => {
    expect(estimateWrappedLineCount('uno\ndos', 12)).toBe(2)
    expect(estimateWrappedLineCount('uno dos\ntres cuatro', 7)).toBe(3)
    expect(estimateWrappedLineCount('uno\n\ndos', 12)).toBe(3)

    const base: DiagramNode = {
      id: 'n1',
      order: 0,
      type: 'process',
      label: 'Primera línea\nSegunda línea\nTercera línea\nCuarta línea',
      x: 0,
      y: 0,
      width: getShapeDefinition('process').defaultWidth,
      height: getShapeDefinition('process').defaultHeight,
    }
    const multiline = fitNodeToLabel(base)
    expect(multiline.height).toBeGreaterThan(base.height)
    expect(multiline.height).toBe(
      computeNodeHeight('process', base.label, multiline.width),
    )
  })

  it('amplía el ancho hasta un máximo razonable según la línea más larga', () => {
    const shape = getShapeDefinition('process')
    const longLabel =
      'Revisar la solicitud completa y validar todos los documentos adjuntos antes de continuar'

    expect(computeNodeWidth('process', 'Inicio')).toBe(shape.defaultWidth)
    expect(computeNodeWidth('process', 'x'.repeat(500))).toBe(
      shape.defaultWidth * 1.8,
    )
    expect(computeNodeWidth('process', longLabel)).toBeGreaterThan(shape.defaultWidth)
    expect(computeNodeWidth('process', longLabel)).toBeLessThanOrEqual(
      shape.defaultWidth * 1.8,
    )
    expect(computeNodeWidth('process', longLabel) % 4).toBe(0)
  })

  it('mantiene el alto por defecto cuando la etiqueta cabe en la figura', () => {
    for (const type of ['process', 'decision', 'terminator', 'connector'] as const) {
      const shape = getShapeDefinition(type)
      expect(computeNodeHeight(type, 'Inicio', shape.defaultWidth)).toBe(shape.defaultHeight)
    }
  })

  it('crece de forma proporcional con textos largos y tokens sin espacios', () => {
    const short = computeNodeHeight('process', 'Revisar solicitud', 180)
    const long = computeNodeHeight(
      'process',
      'Revisar la solicitud completa y validar todos los documentos adjuntos antes de continuar con la aprobación final',
      180,
    )

    expect(short).toBe(getShapeDefinition('process').defaultHeight)
    expect(long).toBeGreaterThan(short)
    expect(long % 4).toBe(0)
    expect(computeNodeHeight('process', 'a'.repeat(200), 180)).toBeGreaterThan(200)
  })

  it('considera el área útil reducida de decisiones y conectores', () => {
    const text = '¿La solicitud cumple todos los requisitos obligatorios para continuar?'

    expect(computeNodeHeight('decision', text, 180)).toBeGreaterThan(
      computeNodeHeight('process', text, 180),
    )
    expect(computeNodeHeight('connector', 'x'.repeat(120), 96)).toBeGreaterThan(
      getShapeDefinition('connector').defaultHeight,
    )
  })

  it('reserva el espacio lateral de las etiquetas en las figuras de ciclo', () => {
    expect(computeNodeHeight('for_loop', 'Item = 1, 5, ++', 200)).toBe(
      getShapeDefinition('for_loop').defaultHeight,
    )
    expect(computeNodeHeight('while_loop', 'Condición', 180)).toBe(
      getShapeDefinition('while_loop').defaultHeight,
    )
    const longLabel =
      'Mas_Dato == 1 y el registro pendiente cumple todas las condiciones configuradas'
    expect(computeNodeHeight('for_loop', longLabel, 200)).toBeGreaterThan(
      getShapeDefinition('for_loop').defaultHeight,
    )
    expect(computeNodeHeight('do_while_loop', longLabel, 180)).toBeGreaterThan(
      getShapeDefinition('do_while_loop').defaultHeight,
    )
  })

  it('ajusta ancho y alto del nodo y reduce ambos al acortar la etiqueta', () => {
    const base: DiagramNode = {
      id: 'n1',
      order: 0,
      type: 'process',
      label:
        'Ingresar la solicitud completa con todos los documentos requeridos y verificar los datos antes de continuar',
      x: 10,
      y: 20,
      width: 180,
      height: getShapeDefinition('process').defaultHeight,
    }

    const fitted = fitNodeToLabel(base)
    expect(fitted.height).toBeGreaterThan(base.height)
    expect(fitted.width).toBeGreaterThan(base.width)
    expect(fitted.x).toBe(base.x)
    expect(fitted.y).toBe(base.y)
    expect(fitted.label).toBe(base.label)

    const shortened = fitNodeToLabel({ ...fitted, label: 'Fin' })
    expect(shortened.height).toBe(getShapeDefinition('process').defaultHeight)
    expect(shortened.width).toBe(getShapeDefinition('process').defaultWidth)
  })

  it('estira el ancho de SEGÚN de forma proporcional a la cantidad de opciones', () => {
    expect(computeNodeWidth('switch', 'Opción ==', 3)).toBe(280)
    expect(computeNodeWidth('switch', 'Opción ==', 4)).toBe(336)
    expect(computeNodeWidth('switch', 'Opción ==', 5)).toBe(420)
    expect(computeNodeWidth('switch', 'Opción ==', 6)).toBe(504)

    const switchNode: DiagramNode = {
      id: 'sw',
      order: 0,
      type: 'switch',
      label: 'Opción ==',
      x: 0,
      y: 0,
      width: 280,
      height: 140,
    }
    expect(fitNodeToLabel(switchNode, 4)).toMatchObject({ width: 336, height: 140 })
    expect(fitNodeToLabel(fitNodeToLabel(switchNode, 4), 3).width).toBe(280)
  })

  it('normaliza documentos importados sin encoger nodos holgados ni tocar otras propiedades', () => {
    const longLabel = 'a'.repeat(220)
    const document = diagramDocumentSchema.parse({
      meta: { title: 'Importado', direction: 'TB' },
      nodes: [
        {
          id: 'holgado',
          order: 0,
          type: 'process',
          label: 'Ok',
          x: 10,
          y: 20,
          width: 180,
          height: 120,
        },
        {
          id: 'largo',
          order: 1,
          type: 'process',
          label: longLabel,
          x: 10,
          y: 160,
          width: 180,
          height: 64,
        },
        {
          id: 'justo',
          order: 2,
          type: 'decision',
          label: '¿Condición?',
          x: 10,
          y: 300,
          width: 180,
          height: 96,
        },
      ],
      edges: [],
    })

    const normalized = fitDocumentNodesToLabels(document)

    expect(normalized.nodes[0]).toBe(document.nodes[0])
    expect(normalized.nodes[1].height).toBe(computeNodeHeight('process', longLabel, 180))
    expect(normalized.nodes[1].height).toBeGreaterThan(document.nodes[1].height)
    expect(normalized.nodes[2]).toBe(document.nodes[2])
    expect(normalized.meta).toBe(document.meta)
    expect(normalized.edges).toBe(document.edges)
  })

  it('devuelve el mismo documento si todos los nodos ya tienen alto suficiente', () => {
    const demo = createDemoTemplate()
    expect(fitDocumentNodesToLabels(demo)).toBe(demo)
  })
})

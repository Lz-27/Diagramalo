import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  FlowchartNodeView,
  type FlowchartNodeData,
} from './FlowchartNode.tsx'
import { resolveSwitchOptionLabels } from './flowPresentation.ts'

const STYLE = { fill: '#ffffff', stroke: '#2F5597', textColor: '#14233D' }

function makeData(overrides: Partial<FlowchartNodeData>): FlowchartNodeData {
  return {
    label: 'Opción ==',
    shapeType: 'switch',
    style: STYLE,
    order: 1,
    isSelected: false,
    direction: 'TB',
    ...overrides,
  }
}

describe('resolveSwitchOptionLabels', () => {
  it('normaliza las etiquetas de SEGÚN y completa las vacías', () => {
    expect(resolveSwitchOptionLabels(undefined)).toEqual([
      'Opción 1',
      'Opción 2',
      'Opción 3',
    ])
    expect(resolveSwitchOptionLabels([])).toEqual(['Opción 1', 'Opción 2', 'Opción 3'])
    expect(resolveSwitchOptionLabels(['"1"', '   ', '"3"', '4'])).toEqual([
      '"1"',
      'Opción 2',
      '"3"',
      '4',
    ])
  })
})

describe('FlowchartNodeView', () => {
  it('dibuja el selector en el triángulo y una casilla por opción de SEGÚN', () => {
    const html = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({
          label: 'Forma_Pago ==',
          switchOptions: ['"1"', '"2"', '"3"', '"4"'],
        })}
      />,
    )

    expect(html).toContain('flow-node--switch')
    expect(html).toContain('flow-node__label--switch')
    expect(html).toContain('Forma_Pago ==')
    expect(html.match(/<rect/g)).toHaveLength(4)
    expect(html).toContain('flow-node__switch-options')
    expect(html.match(/flow-node__switch-option"/g)).toHaveLength(4)
    for (const option of ['&quot;1&quot;', '&quot;2&quot;', '&quot;3&quot;', '&quot;4&quot;']) {
      expect(html).toContain(option)
    }
    expect(html).toContain(`color:${STYLE.textColor}`)
  })

  it('usa tres casillas por defecto aunque no reciba opciones', () => {
    const html = renderToStaticMarkup(
      <FlowchartNodeView data={makeData({ switchOptions: undefined })} />,
    )

    expect(html.match(/<rect/g)).toHaveLength(3)
    expect(html).toContain('Opción 1')
    expect(html).toContain('Opción 2')
    expect(html).toContain('Opción 3')
  })

  it('no agrega casillas de opciones a figuras que no son SEGÚN', () => {
    const html = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({
          label: '¿Cumple?',
          shapeType: 'decision',
          switchOptions: ['"1"', '"2"'],
        })}
      />,
    )

    expect(html).toContain('flow-node--decision')
    expect(html).not.toContain('flow-node__switch-options')
    expect(html).not.toContain('flow-node__label--switch')
    expect(html).not.toContain('&quot;1&quot;')
  })

  it('deja en blanco las figuras sin etiqueta, sin texto alternativo visible', () => {
    const html = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({ label: '   ', shapeType: 'process' })}
      />,
    )

    expect(html).toContain('is-empty')
    expect(html).not.toContain('Sin etiqueta')
    expect(html).not.toContain('flow-node__label')
    expect(html).not.toContain('title=')
  })

  it('conserva saltos de línea y centra la etiqueta en figuras con texto', () => {
    const html = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({ label: 'Primera línea\nSegunda línea' })}
      />,
    )

    expect(html).toContain('Primera línea\nSegunda línea')
    expect(html).toContain(`color:${STYLE.textColor}`)
  })

  it('muestra un distintivo de subproceso enlazado solo en procesos predefinidos', () => {
    const linkedHtml = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({
          label: 'Validar datos',
          shapeType: 'predefined_process',
          subprocessTitle: 'Validar datos',
        })}
      />,
    )

    expect(linkedHtml).toContain('flow-node--predefined_process')
    expect(linkedHtml).toContain('flow-node__subprocess-badge')
    expect(linkedHtml).toContain('Subproceso: Validar datos')
    expect(linkedHtml).toContain('doble clic para abrir')

    const unlinkedHtml = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({
          label: 'Validar datos',
          shapeType: 'predefined_process',
        })}
      />,
    )
    expect(unlinkedHtml).not.toContain('flow-node__subprocess-badge')

    const otherShapeHtml = renderToStaticMarkup(
      <FlowchartNodeView
        data={makeData({
          label: 'Proceso',
          shapeType: 'process',
          subprocessTitle: 'No aplica',
        })}
      />,
    )
    expect(otherShapeHtml).not.toContain('flow-node__subprocess-badge')
    expect(otherShapeHtml).not.toContain('No aplica')
  })
})

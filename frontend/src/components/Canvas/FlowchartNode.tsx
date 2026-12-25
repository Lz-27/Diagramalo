import { memo } from 'react'
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { Direction, NodeStyle } from '../../domain/ir.ts'
import type { ShapeType } from '../../domain/shapeRegistry.ts'
import { ShapeSvg } from '../Shapes/ShapeSvg.tsx'
import { resolveSwitchOptionLabels } from './flowPresentation.ts'

export type FlowchartNodeData = {
  label: string
  shapeType: ShapeType
  style: NodeStyle
  order: number
  isSelected: boolean
  direction: Direction
  /** Etiquetas de las casillas de opción cuando la figura es `switch`. */
  switchOptions?: readonly string[]
  /** Título del diagrama que ejecuta este paso como subproceso, si está enlazado. */
  subprocessTitle?: string
}

export type FlowchartFlowNode = Node<FlowchartNodeData, 'flowchart'>

export interface FlowchartNodeViewProps {
  data: FlowchartNodeData
}

/**
 * Presentación de un paso del diagrama. Se separa del envoltorio de React Flow
 * para poder validar el marcado sin un proveedor de nodos.
 */
export function FlowchartNodeView({ data }: FlowchartNodeViewProps) {
  const isEmpty = data.label.trim().length === 0
  const isSwitch = data.shapeType === 'switch'
  const switchOptions = isSwitch ? resolveSwitchOptionLabels(data.switchOptions) : []

  return (
    <div
      className={[
        'flow-node',
        `flow-node--${data.shapeType}`,
        data.isSelected ? 'is-selected' : '',
        isEmpty ? 'is-empty' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      title={isEmpty ? undefined : data.label}
    >
      <div className="flow-node__shape" aria-hidden="true">
        <ShapeSvg
          type={data.shapeType}
          fill={data.style.fill}
          stroke={data.style.stroke}
          optionCount={isSwitch ? switchOptions.length : undefined}
        />
      </div>
      {!isEmpty ? (
        <div
          className={[
            'flow-node__label',
            isSwitch ? 'flow-node__label--switch' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span style={{ color: data.style.textColor }}>{data.label}</span>
        </div>
      ) : null}
      {isSwitch ? (
        <div
          className="flow-node__switch-options"
          style={{ color: data.style.textColor }}
        >
          {switchOptions.map((option, index) => (
            <span
              key={`${index}-${option}`}
              className="flow-node__switch-option"
              title={option}
            >
              {option}
            </span>
          ))}
        </div>
      ) : null}
      {data.shapeType === 'predefined_process' && data.subprocessTitle ? (
        <span
          className="flow-node__subprocess-badge"
          title={`Subproceso: ${data.subprocessTitle} · doble clic para abrir`}
          aria-label={`Subproceso: ${data.subprocessTitle}`}
        >
          <i className="bi bi-box-arrow-in-down-right" aria-hidden="true"></i>
        </span>
      ) : null}
      <span className="flow-node__order" aria-hidden="true">
        {data.order + 1}
      </span>
    </div>
  )
}

function FlowchartNodeComponent({ data }: NodeProps<FlowchartFlowNode>) {
  return (
    <>
      <Handle
        id="in"
        type="target"
        position={Position.Top}
        className="flow-node__handle"
        isConnectable={false}
      />
      <Handle
        id="out"
        type="source"
        position={Position.Bottom}
        className="flow-node__handle"
        isConnectable={false}
      />
      <FlowchartNodeView data={data} />
    </>
  )
}

export const FlowchartNode = memo(FlowchartNodeComponent)

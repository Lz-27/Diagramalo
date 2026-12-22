import { memo } from 'react'
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { Direction, NodeStyle } from '../../domain/ir.ts'
import type { ShapeType } from '../../domain/shapeRegistry.ts'
import { ShapeSvg } from '../Shapes/ShapeSvg.tsx'

export type FlowchartNodeData = {
  label: string
  shapeType: ShapeType
  style: NodeStyle
  order: number
  isSelected: boolean
  direction: Direction
}

export type FlowchartFlowNode = Node<FlowchartNodeData, 'flowchart'>

function FlowchartNodeComponent({ data }: NodeProps<FlowchartFlowNode>) {
  const isEmpty = data.label.trim().length === 0
  const displayLabel = isEmpty ? 'Sin etiqueta' : data.label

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
      title={isEmpty ? 'Sin etiqueta' : data.label}
    >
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
      <div className="flow-node__shape" aria-hidden="true">
        <ShapeSvg type={data.shapeType} fill={data.style.fill} stroke={data.style.stroke} />
      </div>
      <div className="flow-node__label">
        <span style={{ color: isEmpty ? 'var(--muted)' : data.style.textColor }}>
          {displayLabel}
        </span>
      </div>
      <span className="flow-node__order" aria-hidden="true">
        {data.order + 1}
      </span>
    </div>
  )
}

export const FlowchartNode = memo(FlowchartNodeComponent)

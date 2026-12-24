import { memo } from 'react'
import { EdgeLabelRenderer, type Edge, type EdgeProps } from '@xyflow/react'
import { buildRoundedOrthogonalPath, type PathPoint } from './edgePath.ts'
import type { FlowEdgeBranch } from './flowPresentation.ts'

export type FlowEdgeData = {
  points: readonly PathPoint[]
  labelPoint: PathPoint
  label: string
  branch: FlowEdgeBranch
}

export type FlowchartFlowEdge = Edge<FlowEdgeData, 'flowchartEdge'>

function FlowchartEdgeComponent({
  id,
  data,
  markerEnd,
}: EdgeProps<FlowchartFlowEdge>) {
  if (!data) {
    return null
  }
  const path = buildRoundedOrthogonalPath(data.points, 12)
  if (!path) {
    return null
  }

  return (
    <>
      <path className="flow-edge__hit" d={path} fill="none" stroke="transparent" strokeWidth={18} />
      <path
        id={`flow-edge-path-${id}`}
        className="flow-edge__line"
        d={path}
        fill="none"
        markerEnd={markerEnd}
      />
      {data.label ? (
        <EdgeLabelRenderer>
          <div
            className={`flow-edge__label flow-edge__label--${data.branch}`}
            style={{
              transform: `translate(-50%, -50%) translate(${data.labelPoint.x}px, ${data.labelPoint.y}px)`,
            }}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}

export const FlowchartEdge = memo(FlowchartEdgeComponent)

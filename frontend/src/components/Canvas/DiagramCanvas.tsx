import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react'
import { sortNodesByOrder } from '../../domain/flowStructure.ts'
import { getNodeStyle, getTheme } from '../../domain/themes.ts'
import { useDiagramStore } from '../../store/diagramStore.ts'
import { FlowchartEdge, type FlowchartFlowEdge } from './FlowEdge.tsx'
import { FlowchartNode, type FlowchartFlowNode } from './FlowchartNode.tsx'
import { resolveEdgeBranch } from './flowPresentation.ts'
import '../../styles/canvas.css'

const NODE_TYPES = { flowchart: FlowchartNode }
const EDGE_TYPES = { flowchartEdge: FlowchartEdge }

function formatDuration(durationMs: number): string {
  if (durationMs < 10) {
    return `${durationMs.toFixed(1)} ms`
  }
  return `${Math.round(durationMs)} ms`
}

function DiagramCanvasInner() {
  const diagram = useDiagramStore((state) => state.document)
  const diagrams = useDiagramStore((state) => state.diagrams)
  const layout = useDiagramStore((state) => state.layout)
  const layoutStatus = useDiagramStore((state) => state.layoutStatus)
  const layoutError = useDiagramStore((state) => state.layoutError)
  const selectedNodeId = useDiagramStore((state) => state.selectedNodeId)
  const switches = useDiagramStore((state) => state.switches)
  const selectNode = useDiagramStore((state) => state.selectNode)
  const addStep = useDiagramStore((state) => state.addStep)
  const openSubprocess = useDiagramStore((state) => state.openSubprocess)
  const recalculateLayout = useDiagramStore((state) => state.recalculateLayout)
  const { fitView } = useReactFlow()
  const hasFittedRef = useRef(false)

  const theme = getTheme(diagram.meta.theme)
  const themeStroke = theme.node.stroke

  const subprocessTitles = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of diagrams) {
      map.set(entry.id, entry.document.meta.title.trim() || 'Sin título')
    }
    return map
  }, [diagrams])

  const nodes = useMemo<FlowchartFlowNode[]>(() => {
    const positionedById = new Map(
      (layout?.nodes ?? []).map((node) => [node.id, node]),
    )
    return sortNodesByOrder(diagram.nodes).map((node) => {
      const positioned = positionedById.get(node.id)
      return {
        id: node.id,
        type: 'flowchart',
        position: {
          x: positioned?.x ?? node.x,
          y: positioned?.y ?? node.y,
        },
        width: node.width,
        height: node.height,
        draggable: false,
        connectable: false,
        selectable: true,
        focusable: true,
        ariaLabel: `${node.order + 1}. ${node.label.trim() || 'Sin etiqueta'}`,
        data: {
          label: node.label,
          shapeType: node.type,
          style: node.style ?? getNodeStyle(diagram.meta.theme, node.type),
          order: node.order,
          isSelected: selectedNodeId === node.id,
          direction: diagram.meta.direction,
          switchOptions:
            node.type === 'switch'
              ? switches[node.id]?.options.map((option) => option.label)
              : undefined,
          subprocessTitle:
            node.type === 'predefined_process' && node.subprocessId
              ? subprocessTitles.get(node.subprocessId)
              : undefined,
        },
      }
    })
  }, [diagram, layout, selectedNodeId, subprocessTitles, switches])

  const edges = useMemo<FlowchartFlowEdge[]>(() => {
    if (!layout) {
      return []
    }
    const routeById = new Map(layout.edgeRoutes.map((route) => [route.id, route]))
    const nodeTypeById = new Map(diagram.nodes.map((node) => [node.id, node.type]))
    return diagram.edges.flatMap<FlowchartFlowEdge>((edge) => {
      const route = routeById.get(edge.id)
      if (!route) {
        return []
      }
      return [
        {
          id: edge.id,
          type: 'flowchartEdge',
          source: edge.source,
          target: edge.target,
          sourceHandle: 'out',
          targetHandle: 'in',
          selectable: false,
          focusable: false,
          deletable: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: themeStroke,
          },
          data: {
            points: route.points,
            labelPoint: route.labelPoint,
            label: route.label,
            branch: resolveEdgeBranch(route.label, nodeTypeById.get(edge.source)),
          },
        },
      ]
    })
  }, [diagram.edges, diagram.nodes, layout, themeStroke])

  // Ajusta la vista cada vez que el layout se recalcula (agregar, editar, girar…).
  useEffect(() => {
    if (!layout) {
      return
    }
    const frame = requestAnimationFrame(() => {
      void fitView({
        padding: '14%',
        maxZoom: 1.25,
        duration: hasFittedRef.current ? 260 : 0,
      })
      hasFittedRef.current = true
    })
    return () => cancelAnimationFrame(frame)
  }, [layout, fitView])

  const handleNodeClick = useCallback(
    (_event: ReactMouseEvent, node: { id: string }) => {
      selectNode(node.id)
    },
    [selectNode],
  )

  const handlePaneClick = useCallback(() => {
    selectNode(null)
  }, [selectNode])

  const handleNodeDoubleClick = useCallback(
    (_event: ReactMouseEvent, node: { id: string }) => {
      if (!openSubprocess(node.id)) {
        selectNode(node.id)
      }
    },
    [openSubprocess, selectNode],
  )

  const handleAddFirstStep = useCallback(() => {
    addStep()
  }, [addStep])

  const nodeCount = nodes.length
  const edgeCount = edges.length
  const isLayouting = layoutStatus === 'layouting'
  const hasError = layoutStatus === 'error'

  return (
    <section
      className="canvas-panel"
      aria-label="Lienzo del diagrama"
      style={{ '--flow-edge-color': themeStroke } as CSSProperties}
    >
      <div className="flow-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodeClick={handleNodeClick}
          onNodeDoubleClick={handleNodeDoubleClick}
          onPaneClick={handlePaneClick}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable
          edgesFocusable={false}
          elementsSelectable
          selectNodesOnDrag={false}
          panOnScroll
          zoomOnDoubleClick={false}
          minZoom={0.25}
          maxZoom={2}
          fitView
          fitViewOptions={{ padding: '14%', maxZoom: 1.25 }}
          proOptions={{ hideAttribution: false }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={18}
            size={1}
            color="var(--ui-grid-dot)"
          />
          <Controls
            position="bottom-left"
            showInteractive={false}
            fitViewOptions={{ padding: '14%', maxZoom: 1.25, duration: 220 }}
          />
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={(node) =>
              (node.data as FlowchartFlowNode['data']).style.fill || '#E4EEFB'
            }
            nodeStrokeColor={(node) =>
              (node.data as FlowchartFlowNode['data']).style.stroke || '#1E4B8F'
            }
            maskColor="var(--ui-minimap-mask)"
            maskStrokeColor="var(--ui-accent)"
            ariaLabel="Minimapa del diagrama"
            style={{ right: 14, bottom: 26 }}
          />
        </ReactFlow>
      </div>

      <div
        className={[
          'canvas-status',
          isLayouting ? 'is-busy' : '',
          hasError ? 'is-error' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        role="status"
        aria-live="polite"
      >
        {isLayouting ? <span className="canvas-status__spinner" aria-hidden="true" /> : null}
        {hasError ? (
          <>
            <span>No se pudo calcular la disposición{layoutError ? `: ${layoutError}` : ''}</span>
            <button
              type="button"
              className="canvas-status__retry"
              onClick={() => void recalculateLayout()}
            >
              Reintentar
            </button>
          </>
        ) : (
          <>
            <span>
              <strong>{nodeCount}</strong> {nodeCount === 1 ? 'paso' : 'pasos'}
            </span>
            <span>
              <strong>{edgeCount}</strong> {edgeCount === 1 ? 'conexión' : 'conexiones'}
            </span>
            {isLayouting ? (
              <span>Disponiendo…</span>
            ) : layout ? (
              <span
                className="canvas-status__metric"
                title="Tiempo del último cálculo de layout"
              >
                {formatDuration(layout.durationMs)}
              </span>
            ) : null}
          </>
        )}
      </div>

      {nodeCount === 0 ? (
        <div className="canvas-empty">
          <div className="canvas-empty__card">
            <span className="canvas-empty__icon" aria-hidden="true">
              <i className="bi bi-diagram-3"></i>
            </span>
            <h2>El lienzo está vacío</h2>
            <p>
              Agrega tu primer paso en el panel de pasos. Con Enter creas el siguiente al
              instante y el diagrama se acomoda solo.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleAddFirstStep}>
              <i className="bi bi-plus-lg" aria-hidden="true"></i>
              Agregar primer paso
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

export function DiagramCanvas() {
  return (
    <ReactFlowProvider>
      <DiagramCanvasInner />
    </ReactFlowProvider>
  )
}

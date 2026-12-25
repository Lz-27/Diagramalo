import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { isLoopControlType, sortNodesByOrder } from '../../domain/flowStructure.ts'
import {
  SHAPE_CATEGORIES,
  getShapeDefinition,
  getShapesByCategory,
  type ShapeType,
} from '../../domain/shapeRegistry.ts'
import { getNodeStyle, getTheme } from '../../domain/themes.ts'
import { useDiagramStore } from '../../store/diagramStore.ts'
import { ShapeSvg } from '../Shapes/ShapeSvg.tsx'
import { DecisionBranches } from './DecisionBranches.tsx'
import { resolveStepLabelKeyAction, resizeLabelTextarea } from './labelEditing.ts'
import { LoopBranches } from './LoopBranches.tsx'
import { ShapePicker } from './ShapePicker.tsx'
import { SubprocessLink } from './SubprocessLink.tsx'
import { SwitchBranches } from './SwitchBranches.tsx'
import '../../styles/sidebar.css'

type MoveDirection = -1 | 1
type StepControl = 'up' | 'down'

export function Sidebar() {
  const nodes = useDiagramStore((state) => state.document.nodes)
  const branches = useDiagramStore((state) => state.branches)
  const loops = useDiagramStore((state) => state.loops)
  const switches = useDiagramStore((state) => state.switches)
  const diagrams = useDiagramStore((state) => state.diagrams)
  const activeDiagramId = useDiagramStore((state) => state.activeDiagramId)
  const themeId = useDiagramStore((state) => state.document.meta.theme)
  const selectedNodeId = useDiagramStore((state) => state.selectedNodeId)
  const addStep = useDiagramStore((state) => state.addStep)
  const updateStepLabel = useDiagramStore((state) => state.updateStepLabel)
  const updateStepType = useDiagramStore((state) => state.updateStepType)
  const duplicateStep = useDiagramStore((state) => state.duplicateStep)
  const deleteStep = useDiagramStore((state) => state.deleteStep)
  const reorderSteps = useDiagramStore((state) => state.reorderSteps)
  const setDecisionBranch = useDiagramStore((state) => state.setDecisionBranch)
  const setDecisionConnector = useDiagramStore((state) => state.setDecisionConnector)
  const setLoopConnector = useDiagramStore((state) => state.setLoopConnector)
  const setSwitchConnector = useDiagramStore((state) => state.setSwitchConnector)
  const setSwitchOption = useDiagramStore((state) => state.setSwitchOption)
  const addSwitchOption = useDiagramStore((state) => state.addSwitchOption)
  const removeSwitchOption = useDiagramStore((state) => state.removeSwitchOption)
  const linkSubprocess = useDiagramStore((state) => state.linkSubprocess)
  const createSubprocessDiagram = useDiagramStore((state) => state.createSubprocessDiagram)
  const openSubprocess = useDiagramStore((state) => state.openSubprocess)
  const selectNode = useDiagramStore((state) => state.selectNode)

  const [pickerNodeId, setPickerNodeId] = useState<string | null>(null)
  const [composerLabel, setComposerLabel] = useState('')
  const [composerType, setComposerType] = useState<ShapeType>('process')

  const cardRefs = useRef(new Map<string, HTMLElement>())
  const labelInputRefs = useRef(new Map<string, HTMLTextAreaElement>())
  const shapeButtonRefs = useRef(new Map<string, HTMLButtonElement>())
  const controlRefs = useRef(new Map<string, HTMLButtonElement>())
  const composerFormRef = useRef<HTMLFormElement>(null)
  const composerInputRef = useRef<HTMLInputElement>(null)
  const pendingControlFocus = useRef<{ nodeId: string; control: StepControl } | null>(null)
  const pendingLabelFocus = useRef<string | null>(null)

  const theme = getTheme(themeId)
  const steps = useMemo(() => sortNodesByOrder(nodes), [nodes])
  const stepsKey = steps.map((step) => step.id).join('|')

  const focusShapeButton = useCallback((nodeId: string) => {
    requestAnimationFrame(() => {
      shapeButtonRefs.current.get(nodeId)?.focus({ preventScroll: true })
    })
  }, [])

  // Enfoca el editor del paso cuando la selección llega desde fuera del panel
  // (por ejemplo, al hacer clic en un nodo del lienzo).
  useEffect(() => {
    if (!selectedNodeId) {
      return
    }
    const card = cardRefs.current.get(selectedNodeId)
    const input = labelInputRefs.current.get(selectedNodeId)
    if (!card || !input) {
      return
    }
    card.scrollIntoView?.({ block: 'nearest' })
    const active = document.activeElement
    if (active && card.contains(active)) {
      return
    }
    if (active && composerFormRef.current?.contains(active)) {
      return
    }
    input.focus({ preventScroll: true })
    input.select()
  }, [selectedNodeId])

  // Ajusta el alto de cada editor multilínea al contenido actual.
  useEffect(() => {
    for (const textarea of labelInputRefs.current.values()) {
      resizeLabelTextarea(textarea)
    }
  }, [steps])

  // Tras reordenar, conserva el foco en el control o el editor que lo originó.
  useEffect(() => {
    const pendingControl = pendingControlFocus.current
    if (pendingControl) {
      pendingControlFocus.current = null
      controlRefs.current
        .get(`${pendingControl.nodeId}:${pendingControl.control}`)
        ?.focus({ preventScroll: true })
      return
    }
    const pendingLabel = pendingLabelFocus.current
    if (pendingLabel) {
      pendingLabelFocus.current = null
      labelInputRefs.current.get(pendingLabel)?.focus({ preventScroll: true })
    }
  }, [stepsKey])

  function handleMove(nodeId: string, direction: MoveDirection, fromButton: boolean) {
    const index = steps.findIndex((step) => step.id === nodeId)
    const targetIndex = index + direction
    if (index < 0 || targetIndex < 0 || targetIndex >= steps.length) {
      return
    }
    const reordered = [...steps]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moved)
    if (fromButton) {
      // Al subir, el botón opuesto (bajar) sigue disponible para revertir.
      pendingControlFocus.current = {
        nodeId,
        control: direction === -1 ? 'down' : 'up',
      }
    } else {
      pendingLabelFocus.current = nodeId
    }
    const ok = reorderSteps(reordered.map((step) => step.id))
    if (!ok) {
      pendingControlFocus.current = null
      pendingLabelFocus.current = null
    }
  }

  function handleDelete(nodeId: string) {
    const index = steps.findIndex((step) => step.id === nodeId)
    const neighbor = steps[index + 1] ?? steps[index - 1] ?? null
    if (pickerNodeId === nodeId) {
      setPickerNodeId(null)
    }
    deleteStep(nodeId)
    if (neighbor) {
      selectNode(neighbor.id)
    } else {
      requestAnimationFrame(() => {
        composerInputRef.current?.focus({ preventScroll: true })
      })
    }
  }

  function handleTogglePicker(nodeId: string) {
    selectNode(nodeId)
    if (pickerNodeId === nodeId) {
      setPickerNodeId(null)
      focusShapeButton(nodeId)
      return
    }
    setPickerNodeId(nodeId)
  }

  const handleClosePicker = useCallback(() => {
    const nodeId = pickerNodeId
    setPickerNodeId(null)
    if (nodeId) {
      focusShapeButton(nodeId)
    }
  }, [pickerNodeId, focusShapeButton])

  function handleSelectShape(type: ShapeType) {
    const nodeId = pickerNodeId
    if (!nodeId) {
      return
    }
    updateStepType(nodeId, type)
    setPickerNodeId(null)
    focusShapeButton(nodeId)
  }

  function handleLabelKeyDown(
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
    nodeId: string,
  ) {
    const action = resolveStepLabelKeyAction({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      isComposing: event.nativeEvent.isComposing,
    })
    if (action === 'insert-after') {
      event.preventDefault()
      const createdId = addStep({ afterNodeId: nodeId })
      requestAnimationFrame(() => {
        const next = labelInputRefs.current.get(createdId)
        if (!next) {
          return
        }
        resizeLabelTextarea(next)
        next.focus({ preventScroll: true })
        next.select()
      })
      return
    }
    if (action === 'move-up' || action === 'move-down') {
      event.preventDefault()
      handleMove(nodeId, action === 'move-up' ? -1 : 1, false)
    }
    // `newline`: se deja actuar al textarea para insertar el salto de línea.
  }

  function handleComposerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const label = composerLabel.trim()
    setComposerLabel('')
    addStep(label ? { label, type: composerType } : { type: composerType })
    requestAnimationFrame(() => {
      composerInputRef.current?.focus({ preventScroll: true })
    })
  }

  function handleComposerKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) {
      return
    }
    // Tab sobre un texto escrito agrega el paso sin soltar el teclado.
    if (
      event.key === 'Tab' &&
      !event.shiftKey &&
      composerLabel.trim().length > 0
    ) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <aside className="sidebar" aria-label="Panel de pasos">
      <header className="sidebar__head">
        <div className="sidebar__heading">
          <p className="sidebar__eyebrow">Secuencia</p>
          <h2>Pasos del flujo</h2>
        </div>
        <span className="sidebar__count" aria-live="polite">
          <strong>{steps.length}</strong>{' '}
          {steps.length === 1 ? 'paso' : 'pasos'}
        </span>
      </header>

      <div className="sidebar__body">
        {steps.length === 0 ? (
          <div className="sidebar__empty">
            <i className="bi bi-list-ol" aria-hidden="true"></i>
            <p>
              <strong>Sin pasos todavía.</strong>
              Escribe el primero abajo y pulsa Enter para empezar la secuencia.
            </p>
          </div>
        ) : (
          <ol className="step-list">
            {steps.map((node, index) => {
              const shape = getShapeDefinition(node.type)
              const nodeStyle = node.style ?? getNodeStyle(theme.id, node.type)
              const isSelected = selectedNodeId === node.id
              const isPickerOpen = pickerNodeId === node.id
              const stepNumber = index + 1

              return (
                <li key={node.id} className="step-item">
                  <article
                    ref={(element) => {
                      if (element) {
                        cardRefs.current.set(node.id, element)
                      } else {
                        cardRefs.current.delete(node.id)
                      }
                    }}
                    className={[
                      'step-card',
                      isSelected ? 'is-selected' : '',
                      node.type === 'decision' ? 'is-decision' : '',
                      node.type === 'switch' ? 'is-switch' : '',
                      isLoopControlType(node.type) ? 'is-loop' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={`Paso ${stepNumber}: ${node.label.trim() || 'Sin etiqueta'}`}
                    onFocusCapture={() => selectNode(node.id)}
                    onClick={() => selectNode(node.id)}
                  >
                    <span className="step-card__order" aria-hidden="true">
                      {stepNumber}
                    </span>

                    <div className="step-card__main">
                      <label className="step-card__field">
                        <span className="visually-hidden">
                          Etiqueta del paso {stepNumber}
                        </span>
                        <textarea
                          ref={(element) => {
                            if (element) {
                              labelInputRefs.current.set(node.id, element)
                              resizeLabelTextarea(element)
                            } else {
                              labelInputRefs.current.delete(node.id)
                            }
                          }}
                          rows={1}
                          className="form-control step-card__label"
                          value={node.label}
                          placeholder="Sin etiqueta"
                          autoComplete="off"
                          spellCheck={false}
                          title="Enter inserta un salto de línea · Ctrl+Enter crea el siguiente paso · Alt+↑/↓ reordena"
                          onChange={(event) => {
                            updateStepLabel(node.id, event.target.value)
                            resizeLabelTextarea(event.currentTarget)
                          }}
                          onKeyDown={(event) => handleLabelKeyDown(event, node.id)}
                        />
                      </label>

                      <button
                        ref={(element) => {
                          if (element) {
                            shapeButtonRefs.current.set(node.id, element)
                          } else {
                            shapeButtonRefs.current.delete(node.id)
                          }
                        }}
                        type="button"
                        className={`step-card__shape${isPickerOpen ? ' is-open' : ''}`}
                        aria-haspopup="dialog"
                        aria-expanded={isPickerOpen}
                        aria-label={`Figura del paso ${stepNumber}: ${shape.nameEs}. Cambiar figura`}
                        title={`${shape.nameEs} · ${shape.defaultWidth} × ${shape.defaultHeight} px — cambiar figura`}
                        onClick={(event) => {
                          event.stopPropagation()
                          handleTogglePicker(node.id)
                        }}
                      >
                        <span className="step-card__shape-preview" aria-hidden="true">
                          <ShapeSvg
                            type={node.type}
                            fill={nodeStyle.fill}
                            stroke={nodeStyle.stroke}
                            optionCount={
                              switches[node.id]?.options.length ??
                              (node.type === 'switch' ? 3 : undefined)
                            }
                          />
                        </span>
                        <i
                          className="bi bi-chevron-down step-card__shape-caret"
                          aria-hidden="true"
                        ></i>
                      </button>
                    </div>

                    <div className="step-card__meta">
                      <span className="step-card__type">{shape.nameEs}</span>
                      <div
                        className="step-card__actions"
                        role="group"
                        aria-label={`Acciones del paso ${stepNumber}`}
                      >
                        <button
                          ref={(element) => {
                            const key = `${node.id}:up`
                            if (element) {
                              controlRefs.current.set(key, element)
                            } else {
                              controlRefs.current.delete(key)
                            }
                          }}
                          type="button"
                          className="icon-btn"
                          disabled={index === 0}
                          aria-label={`Subir paso ${stepNumber}`}
                          title="Subir paso (Alt+↑)"
                          onClick={(event) => {
                            event.stopPropagation()
                            handleMove(node.id, -1, true)
                          }}
                        >
                          <i className="bi bi-arrow-up" aria-hidden="true"></i>
                        </button>
                        <button
                          ref={(element) => {
                            const key = `${node.id}:down`
                            if (element) {
                              controlRefs.current.set(key, element)
                            } else {
                              controlRefs.current.delete(key)
                            }
                          }}
                          type="button"
                          className="icon-btn"
                          disabled={index === steps.length - 1}
                          aria-label={`Bajar paso ${stepNumber}`}
                          title="Bajar paso (Alt+↓)"
                          onClick={(event) => {
                            event.stopPropagation()
                            handleMove(node.id, 1, true)
                          }}
                        >
                          <i className="bi bi-arrow-down" aria-hidden="true"></i>
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Duplicar paso ${stepNumber}`}
                          title="Duplicar paso"
                          onClick={(event) => {
                            event.stopPropagation()
                            duplicateStep(node.id)
                          }}
                        >
                          <i className="bi bi-files" aria-hidden="true"></i>
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          aria-label={`Eliminar paso ${stepNumber}`}
                          title="Eliminar paso"
                          onClick={(event) => {
                            event.stopPropagation()
                            handleDelete(node.id)
                          }}
                        >
                          <i className="bi bi-trash3" aria-hidden="true"></i>
                        </button>
                      </div>
                    </div>

                    {node.type === 'decision' ? (
                      <DecisionBranches
                        nodeId={node.id}
                        stepNumber={stepNumber}
                        steps={steps}
                        branch={branches[node.id]}
                        onSelectBranch={(branch, targetNodeId) => {
                          setDecisionBranch(node.id, branch, targetNodeId)
                        }}
                        onSelectConnector={(connectorNodeId) => {
                          setDecisionConnector(node.id, connectorNodeId)
                        }}
                      />
                    ) : node.type === 'switch' ? (
                      <SwitchBranches
                        nodeId={node.id}
                        stepNumber={stepNumber}
                        steps={steps}
                        connection={switches[node.id]}
                        onSelectConnector={(connectorNodeId) => {
                          setSwitchConnector(node.id, connectorNodeId)
                        }}
                        onChangeOption={(optionIndex, patch) => {
                          setSwitchOption(node.id, optionIndex, patch)
                        }}
                        onAddOption={() => {
                          addSwitchOption(node.id)
                        }}
                        onRemoveOption={(optionIndex) => {
                          removeSwitchOption(node.id, optionIndex)
                        }}
                      />
                    ) : isLoopControlType(node.type) ? (
                      <LoopBranches
                        nodeId={node.id}
                        nodeType={node.type}
                        stepNumber={stepNumber}
                        steps={steps}
                        loop={loops[node.id]}
                        onSelectConnector={(connectorNodeId) => {
                          setLoopConnector(node.id, connectorNodeId)
                        }}
                      />
                    ) : node.type === 'predefined_process' ? (
                      <SubprocessLink
                        stepNumber={stepNumber}
                        subprocessId={node.subprocessId}
                        diagrams={diagrams}
                        activeDiagramId={activeDiagramId}
                        onLink={(diagramId) => {
                          linkSubprocess(node.id, diagramId)
                        }}
                        onCreate={() => {
                          createSubprocessDiagram(node.id)
                        }}
                        onOpen={() => {
                          openSubprocess(node.id)
                        }}
                      />
                    ) : null}

                    {isPickerOpen ? (
                      <ShapePicker
                        currentType={node.type}
                        themeId={theme.id}
                        onSelect={handleSelectShape}
                        onClose={handleClosePicker}
                      />
                    ) : null}
                  </article>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <form
        ref={composerFormRef}
        className="composer"
        aria-label="Agregar nuevo paso"
        onSubmit={handleComposerSubmit}
      >
        <label className="composer__label" htmlFor="new-step-label">
          Nuevo paso
        </label>
        <div className="composer__row">
          <input
            ref={composerInputRef}
            id="new-step-label"
            type="text"
            className="form-control composer__input"
            value={composerLabel}
            placeholder="Escribe el paso y pulsa Enter…"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="composer-hint"
            onChange={(event) => setComposerLabel(event.target.value)}
            onKeyDown={handleComposerKeyDown}
          />
          <select
            className="form-select composer__type"
            aria-label="Figura del nuevo paso"
            title="Figura del nuevo paso"
            value={composerType}
            onChange={(event) => setComposerType(event.target.value as ShapeType)}
          >
            {SHAPE_CATEGORIES.map((category) => (
              <optgroup key={category} label={category}>
                {getShapesByCategory(category).map((shape) => (
                  <option key={shape.type} value={shape.type}>
                    {shape.nameEs}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="submit"
            className="btn btn-primary composer__submit"
            aria-label="Agregar paso al final"
            title="Agregar paso (Enter)"
          >
            <i className="bi bi-plus-lg" aria-hidden="true"></i>
          </button>
        </div>
        <p id="composer-hint" className="composer__hint">
          Enter o Tab agregan el paso y dejan el cursor listo para el siguiente. En
          cada paso, Enter inserta un salto de línea y Ctrl+Enter crea el siguiente
          debajo.
        </p>
      </form>
    </aside>
  )
}

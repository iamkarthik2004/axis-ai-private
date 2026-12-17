import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpToLine,
  BarChart3,
  Bold,
  ChevronDown,
  Circle,
  ClipboardPaste,
  Copy,
  Grid3x3,
  Image as ImageIcon,
  Italic,
  Layers,
  List,
  ListOrdered,
  Maximize,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  Trash2,
  Type,
  Underline,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FONT_FAMILIES, SLIDE_LAYOUTS } from '../constants';
import { getOverflowElements } from '../presentationState';
import SlideRenderer from './SlideRenderer';

const SHAPE_OPTIONS = [
  { id: 'roundedRect', label: 'Rounded Card', icon: Square },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle / Oval', icon: Circle },
  { id: 'arrow', label: 'Arrow', icon: ArrowRight },
  { id: 'line', label: 'Divider Line', icon: Minus },
];

export default function SlideCanvas({
  slide,
  slideIndex,
  totalSlides,
  theme,
  dimensions,
  selectedElementId,
  editingElementId,
  onChangeEditingId,
  onSelectElement,
  onChangeElement,
  onCommitElementChange,
  onInsertElement,
  onDeleteElement,
  onDuplicateElement,
  onCopyElement,
  onPasteElement,
  hasClipboardElement,
  onReorderLayer,
  onAlignElement,
  onSwitchLayout,
  onChangeSlideBackground,
  onFitOverflow,
  onUploadElementImage,
  onAskAxisAboutElement,
  onOpenPropertiesTab,
  onChangeSpeakerNotes,
  onAddSlide,
  zoomCommand,
}) {
  const containerRef = useRef(null);
  const shapeMenuRef = useRef(null);
  const [fitScale, setFitScale] = useState(0.75);
  const [zoomMode, setZoomMode] = useState('fit');
  const [manualZoom, setManualZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [showBottomNotes, setShowBottomNotes] = useState(false);
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, element }

  const dims = dimensions || { width: 960, height: 540 };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const recalc = () => {
      const availW = Math.max(240, el.clientWidth - 48);
      const availH = Math.max(180, el.clientHeight - 48);
      const scaleW = availW / dims.width;
      const scaleH = availH / dims.height;
      setFitScale(Math.max(0.25, Math.min(1.35, Math.min(scaleW, scaleH))));
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dims.width, dims.height, showBottomNotes]);

  useEffect(() => {
    const closePopups = (e) => {
      if (shapeMenuRef.current && !shapeMenuRef.current.contains(e.target)) {
        setShapeMenuOpen(false);
      }
      setCtxMenu(null);
    };
    window.addEventListener('mousedown', closePopups);
    return () => window.removeEventListener('mousedown', closePopups);
  }, []);

  const effectiveScale = zoomMode === 'fit' ? fitScale : manualZoom;

  useEffect(() => {
    if (!zoomCommand?.tick) return;
    if (zoomCommand.type === 'fit') {
      setZoomMode('fit');
    } else if (zoomCommand.type === 'in') {
      const next = Math.max(0.35, Math.min(1.75, Math.round((effectiveScale + 0.1) * 20) / 20));
      setManualZoom(next);
      setZoomMode('manual');
    } else if (zoomCommand.type === 'out') {
      const next = Math.max(0.35, Math.min(1.75, Math.round((effectiveScale - 0.1) * 20) / 20));
      setManualZoom(next);
      setZoomMode('manual');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCommand?.tick]);
  const selectedElement = (slide?.elements || []).find((e) => e.id === selectedElementId) || null;
  const overflowEls = getOverflowElements(slide, dims);

  const updateStyle = (patch) => {
    if (!selectedElement) return;
    onChangeElement(
      selectedElement.id,
      { style: { ...(selectedElement.style || {}), ...patch } },
      true
    );
  };

  const adjustFontSize = (delta) => {
    if (!selectedElement) return;
    const current = Math.round(selectedElement.style?.fontSize || 16);
    updateStyle({ fontSize: Math.max(9, Math.min(96, current + delta)) });
  };

  const adjustZoom = (delta) => {
    const base = effectiveScale;
    const next = Math.max(0.35, Math.min(1.75, Math.round((base + delta) * 20) / 20));
    setManualZoom(next);
    setZoomMode('manual');
  };

  const isTextEditable =
    selectedElement && ['text', 'bullets', 'shape', 'table'].includes(selectedElement.type);

  return (
    <section className="ps-canvas-area" aria-label="Slide editing canvas">
      {/* Row 1: Studio Insert & Formatting Ribbon */}
      <div className="ps-canvas-bar">
        <div className="ps-canvas-bar-group">
          <span className="ps-bar-label">Insert</span>
          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onInsertElement('text')}
            title="Insert text box"
          >
            <Type size={14} />
            <span>Text</span>
          </button>
          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onInsertElement('bullets')}
            title="Insert bullet list"
          >
            <List size={14} />
            <span>Bullets</span>
          </button>

          <div className="ps-shape-dropdown-wrap" ref={shapeMenuRef}>
            <button
              type="button"
              className={`ps-mini-btn ${shapeMenuOpen ? 'is-active' : ''}`}
              onClick={() => setShapeMenuOpen((v) => !v)}
              title="Insert shape"
            >
              <Square size={14} />
              <span>Shape</span>
              <ChevronDown size={12} />
            </button>
            {shapeMenuOpen && (
              <div className="ps-shape-popover" role="menu">
                {SHAPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShapeMenuOpen(false);
                        onInsertElement('shape', { shapeType: opt.id });
                      }}
                    >
                      <Icon size={13} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onInsertElement('table')}
            title="Insert table"
          >
            <Table2 size={14} />
            <span>Table</span>
          </button>
          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onInsertElement('chart')}
            title="Insert editable chart"
          >
            <BarChart3 size={14} />
            <span>Chart</span>
          </button>
          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onInsertElement('image')}
            title="Insert image from device"
          >
            <ImageIcon size={14} />
            <span>Image</span>
          </button>

          {hasClipboardElement && (
            <>
              <span className="ps-mini-sep" />
              <button
                type="button"
                className="ps-mini-btn"
                onClick={onPasteElement}
                title="Paste copied element (Ctrl+V)"
              >
                <ClipboardPaste size={14} />
                <span>Paste</span>
              </button>
            </>
          )}
        </div>

        <div className="ps-canvas-bar-group">
          <button
            type="button"
            className={`ps-mini-btn ${showGrid ? 'is-active' : ''}`}
            onClick={() => setShowGrid((v) => !v)}
            title="Toggle alignment grid"
          >
            <Grid3x3 size={13} />
            <span>Grid</span>
          </button>
          <label className="ps-inline-select">
            <span>Layout</span>
            <select
              value={slide?.layout || 'title_content'}
              onChange={(e) => onSwitchLayout(e.target.value)}
              aria-label="Slide layout"
            >
              {SLIDE_LAYOUTS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ps-inline-color" title="Slide background color">
            <span>BG</span>
            <input
              type="color"
              value={slide?.backgroundColor || theme?.background || '#FFFFFF'}
              onChange={(e) => onChangeSlideBackground(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* Row 2: Context-Sensitive Self-Editing Formatting Strip (appears when an element is selected) */}
      {selectedElement && (
        <div className="ps-format-ribbon" aria-label="Selected element formatting">
          <div className="ps-canvas-bar-group">
            {isTextEditable && (
              <button
                type="button"
                className={`ps-mini-btn ps-edit-trigger ${
                  editingElementId === selectedElement.id ? 'is-active' : ''
                }`}
                onClick={() =>
                  onChangeEditingId(
                    editingElementId === selectedElement.id ? null : selectedElement.id
                  )
                }
                title="Edit content directly (Enter or double-click)"
              >
                <Pencil size={13} />
                <span>
                  {editingElementId === selectedElement.id
                    ? 'Done editing'
                    : selectedElement.type === 'table'
                    ? 'Edit cells'
                    : selectedElement.type === 'shape'
                    ? 'Edit label'
                    : 'Edit text'}
                </span>
              </button>
            )}

            {['text', 'bullets', 'shape'].includes(selectedElement.type) && (
              <>
                <span className="ps-mini-sep" />
                <select
                  className="ps-ribbon-select"
                  aria-label="Font family"
                  value={selectedElement.style?.fontFamily || 'Calibri'}
                  onChange={(e) => updateStyle({ fontFamily: e.target.value })}
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>

                <div className="ps-size-stepper" aria-label="Font size">
                  <button
                    type="button"
                    onClick={() => adjustFontSize(-2)}
                    title="Decrease font size"
                    aria-label="Decrease font size"
                  >
                    <Minus size={11} />
                  </button>
                  <span>{Math.round(selectedElement.style?.fontSize || 16)}</span>
                  <button
                    type="button"
                    onClick={() => adjustFontSize(2)}
                    title="Increase font size"
                    aria-label="Increase font size"
                  >
                    <Plus size={11} />
                  </button>
                </div>

                <span className="ps-mini-sep" />

                <button
                  type="button"
                  className={`ps-mini-icon ${
                    selectedElement.style?.fontWeight === 'bold' ? 'is-active' : ''
                  }`}
                  onClick={() =>
                    updateStyle({
                      fontWeight: selectedElement.style?.fontWeight === 'bold' ? 'normal' : 'bold',
                    })
                  }
                  title="Bold"
                >
                  <Bold size={13} />
                </button>
                <button
                  type="button"
                  className={`ps-mini-icon ${
                    selectedElement.style?.fontStyle === 'italic' ? 'is-active' : ''
                  }`}
                  onClick={() =>
                    updateStyle({
                      fontStyle: selectedElement.style?.fontStyle === 'italic' ? 'normal' : 'italic',
                    })
                  }
                  title="Italic"
                >
                  <Italic size={13} />
                </button>
                <button
                  type="button"
                  className={`ps-mini-icon ${
                    selectedElement.style?.textDecoration === 'underline' ? 'is-active' : ''
                  }`}
                  onClick={() =>
                    updateStyle({
                      textDecoration:
                        selectedElement.style?.textDecoration === 'underline' ? 'none' : 'underline',
                    })
                  }
                  title="Underline"
                >
                  <Underline size={13} />
                </button>

                <label className="ps-ribbon-color" title="Text color">
                  <span>A</span>
                  <input
                    type="color"
                    value={selectedElement.style?.color || '#1C2420'}
                    onChange={(e) => updateStyle({ color: e.target.value })}
                  />
                </label>

                <label className="ps-ribbon-color" title="Box fill color">
                  <span>Fill</span>
                  <input
                    type="color"
                    value={
                      selectedElement.style?.backgroundColor &&
                      selectedElement.style.backgroundColor !== 'transparent'
                        ? selectedElement.style.backgroundColor
                        : '#FFFFFF'
                    }
                    onChange={(e) => updateStyle({ backgroundColor: e.target.value })}
                  />
                </label>

                <span className="ps-mini-sep" />

                <button
                  type="button"
                  className={`ps-mini-icon ${
                    (selectedElement.style?.textAlign || 'left') === 'left' ? 'is-active' : ''
                  }`}
                  onClick={() => updateStyle({ textAlign: 'left' })}
                  title="Align left"
                >
                  <AlignLeft size={13} />
                </button>
                <button
                  type="button"
                  className={`ps-mini-icon ${
                    selectedElement.style?.textAlign === 'center' ? 'is-active' : ''
                  }`}
                  onClick={() => updateStyle({ textAlign: 'center' })}
                  title="Align center"
                >
                  <AlignCenter size={13} />
                </button>
                <button
                  type="button"
                  className={`ps-mini-icon ${
                    selectedElement.style?.textAlign === 'right' ? 'is-active' : ''
                  }`}
                  onClick={() => updateStyle({ textAlign: 'right' })}
                  title="Align right"
                >
                  <AlignRight size={13} />
                </button>

                {selectedElement.type === 'bullets' && (
                  <button
                    type="button"
                    className={`ps-mini-icon ${selectedElement.ordered ? 'is-active' : ''}`}
                    onClick={() =>
                      onChangeElement(
                        selectedElement.id,
                        { ordered: !selectedElement.ordered },
                        true
                      )
                    }
                    title="Toggle numbered / bulleted list"
                  >
                    <ListOrdered size={13} />
                  </button>
                )}
              </>
            )}

            {selectedElement.type === 'shape' && (
              <>
                <span className="ps-mini-sep" />
                <select
                  className="ps-ribbon-select"
                  aria-label="Shape type"
                  value={selectedElement.shapeType || 'roundedRect'}
                  onChange={(e) =>
                    onChangeElement(selectedElement.id, { shapeType: e.target.value }, true)
                  }
                >
                  {SHAPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            {selectedElement.type === 'chart' && selectedElement.chart && (
              <>
                <select
                  className="ps-ribbon-select"
                  aria-label="Chart type"
                  value={selectedElement.chart.chartType || 'bar'}
                  onChange={(e) =>
                    onChangeElement(
                      selectedElement.id,
                      { chart: { ...selectedElement.chart, chartType: e.target.value } },
                      true
                    )
                  }
                >
                  <option value="bar">Bar Chart</option>
                  <option value="line">Line Chart</option>
                  <option value="pie">Pie Chart</option>
                </select>
                <button
                  type="button"
                  className="ps-mini-btn"
                  onClick={onOpenPropertiesTab}
                  title="Edit chart categories and values"
                >
                  <Pencil size={13} />
                  <span>Edit data</span>
                </button>
              </>
            )}

            {selectedElement.type === 'table' && selectedElement.table && (
              <>
                <span className="ps-mini-sep" />
                <button
                  type="button"
                  className="ps-mini-btn"
                  onClick={() =>
                    onChangeElement(
                      selectedElement.id,
                      {
                        table: {
                          ...selectedElement.table,
                          rows: [
                            ...selectedElement.table.rows,
                            Array(selectedElement.table.headers.length).fill(''),
                          ],
                        },
                      },
                      true
                    )
                  }
                >
                  + Row
                </button>
                <button
                  type="button"
                  className="ps-mini-btn"
                  onClick={() =>
                    onChangeElement(
                      selectedElement.id,
                      {
                        table: {
                          ...selectedElement.table,
                          headers: [
                            ...selectedElement.table.headers,
                            `Col ${selectedElement.table.headers.length + 1}`,
                          ],
                          rows: selectedElement.table.rows.map((r) => [...r, '']),
                        },
                      },
                      true
                    )
                  }
                >
                  + Col
                </button>
              </>
            )}

            {selectedElement.type === 'image' && (
              <button
                type="button"
                className="ps-mini-btn"
                onClick={() => onUploadElementImage(selectedElement.id)}
              >
                <Upload size={13} />
                <span>
                  {selectedElement.image?.src && !selectedElement.image?.isPlaceholder
                    ? 'Replace image'
                    : 'Upload image'}
                </span>
              </button>
            )}
          </div>

          <div className="ps-canvas-bar-group">
            <button
              type="button"
              className="ps-mini-btn ps-ask-element-btn"
              onClick={() => onAskAxisAboutElement(selectedElement.id)}
              title="Prompt AXIS AI to refine this selected element"
            >
              <Sparkles size={13} />
              <span>Ask AXIS</span>
            </button>
            <button
              type="button"
              className="ps-mini-icon"
              onClick={() => onReorderLayer(selectedElement.id, 'up')}
              title="Bring forward"
            >
              <Layers size={13} />
            </button>
            <button
              type="button"
              className="ps-mini-icon"
              onClick={() => onDuplicateElement(selectedElement.id)}
              title="Duplicate (Ctrl+D)"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className="ps-mini-icon is-danger"
              onClick={() => onDeleteElement(selectedElement.id)}
              title="Delete (Delete)"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Overflow Warning Strip */}
      {overflowEls.length > 0 && (
        <div className="ps-overflow-strip" role="status">
          <span>
            <AlertTriangle size={14} />
            {overflowEls.length} element{overflowEls.length === 1 ? '' : 's'} extend beyond slide boundaries.
          </span>
          <button type="button" onClick={onFitOverflow}>
            Fit inside slide
          </button>
        </div>
      )}

      {/* Main Scalable Stage */}
      <div
        className="ps-canvas-stage-scroll"
        ref={containerRef}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            onSelectElement(null);
            onChangeEditingId(null);
          }
        }}
      >
        <div className="ps-canvas-frame">
          <SlideRenderer
            slide={slide}
            theme={theme}
            dimensions={dims}
            scale={effectiveScale}
            interactive={true}
            showGrid={showGrid}
            selectedElementId={selectedElementId}
            editingElementId={editingElementId}
            onChangeEditingId={onChangeEditingId}
            onSelectElement={onSelectElement}
            onChangeElement={onChangeElement}
            onCommitElementChange={onCommitElementChange}
            onUploadElementImage={onUploadElementImage}
            onElementContextMenu={(e, el) => {
              setCtxMenu({
                x: Math.min(e.clientX, window.innerWidth - 220),
                y: Math.min(e.clientY, window.innerHeight - 280),
                element: el,
              });
            }}
            slideNumber={slideIndex + 1}
            showSlideNumber={slide?.layout !== 'title' && slide?.layout !== 'thank_you'}
          />
        </div>
      </div>

      {/* Right-Click Element Context Menu */}
      {ctxMenu && (
        <div
          className="ps-canvas-ctx-menu"
          style={{ left: `${ctxMenu.x}px`, top: `${ctxMenu.y}px` }}
          onMouseDown={(e) => e.stopPropagation()}
          role="menu"
        >
          {['text', 'bullets', 'shape', 'table'].includes(ctxMenu.element.type) && (
            <button
              type="button"
              onClick={() => {
                onChangeEditingId(ctxMenu.element.id);
                setCtxMenu(null);
              }}
            >
              <Pencil size={13} /> Edit content
            </button>
          )}
          <button
            type="button"
            className="is-accent"
            onClick={() => {
              onAskAxisAboutElement(ctxMenu.element.id);
              setCtxMenu(null);
            }}
          >
            <Sparkles size={13} /> Ask AXIS about this element
          </button>
          <div className="ps-ctx-divider" />
          <button
            type="button"
            onClick={() => {
              onCopyElement(ctxMenu.element.id);
              setCtxMenu(null);
            }}
          >
            <Copy size={13} /> Copy (Ctrl+C)
          </button>
          <button
            type="button"
            onClick={() => {
              onDuplicateElement(ctxMenu.element.id);
              setCtxMenu(null);
            }}
          >
            <Plus size={13} /> Duplicate (Ctrl+D)
          </button>
          <button
            type="button"
            onClick={() => {
              onAlignElement(ctxMenu.element.id, 'center');
              setCtxMenu(null);
            }}
          >
            <AlignCenter size={13} /> Center horizontally
          </button>
          <button
            type="button"
            onClick={() => {
              onReorderLayer(ctxMenu.element.id, 'front');
              setCtxMenu(null);
            }}
          >
            <ArrowUpToLine size={13} /> Bring to front
          </button>
          <button
            type="button"
            onClick={() => {
              onReorderLayer(ctxMenu.element.id, 'back');
              setCtxMenu(null);
            }}
          >
            <ArrowDownToLine size={13} /> Send to back
          </button>
          <div className="ps-ctx-divider" />
          <button
            type="button"
            className="is-danger"
            onClick={() => {
              onDeleteElement(ctxMenu.element.id);
              setCtxMenu(null);
            }}
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      )}

      {/* Optional Classic Collapsible Bottom Speaker Notes Drawer */}
      {showBottomNotes && (
        <div className="ps-bottom-notes-drawer">
          <div className="ps-bottom-notes-head">
            <span>
              <StickyNote size={13} /> Speaker notes — Slide {slideIndex + 1}
            </span>
            <button type="button" onClick={() => setShowBottomNotes(false)}>
              Hide
            </button>
          </div>
          <textarea
            value={slide?.speakerNotes || ''}
            onChange={(e) => onChangeSpeakerNotes(e.target.value)}
            placeholder="Click to add speaker notes for this slide..."
            aria-label="Slide speaker notes"
          />
        </div>
      )}

      {/* Bottom Status & Zoom Bar */}
      <div className="ps-canvas-footer">
        <div className="ps-canvas-footer-left">
          <span className="ps-canvas-hint">
            Slide {slideIndex + 1} of {totalSlides} · Double-click or press Enter to edit · Right-click for options
          </span>
        </div>

        <div className="ps-zoom-controls">
          <button
            type="button"
            className="ps-mini-btn"
            onClick={() => onAddSlide('title_content')}
            title="Add new slide (Ctrl+M)"
          >
            <Plus size={13} />
            <span>New slide</span>
          </button>
          <button
            type="button"
            className={`ps-mini-btn ${showBottomNotes ? 'is-active' : ''}`}
            onClick={() => setShowBottomNotes((v) => !v)}
            title="Toggle speaker notes panel below slide"
          >
            <StickyNote size={13} />
            <span>Notes</span>
          </button>
          <span className="ps-mini-sep" />
          <button
            type="button"
            className="ps-mini-icon"
            onClick={() => adjustZoom(-0.1)}
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <span className="ps-zoom-pct">{Math.round(effectiveScale * 100)}%</span>
          <button
            type="button"
            className="ps-mini-icon"
            onClick={() => adjustZoom(0.1)}
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={`ps-mini-btn ${zoomMode === 'fit' ? 'is-active' : ''}`}
            onClick={() => setZoomMode('fit')}
            title="Fit slide to workspace"
          >
            <Maximize size={13} />
            <span>Fit</span>
          </button>
        </div>
      </div>
    </section>
  );
}

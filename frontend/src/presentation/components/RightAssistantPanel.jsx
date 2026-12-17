import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  FileText,
  Layers,
  LoaderCircle,
  Palette,
  Paperclip,
  Plus,
  Send,
  Sliders,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  AI_EDIT_SUGGESTIONS,
  COLOR_PALETTES,
  FONT_COMBINATIONS,
  FONT_FAMILIES,
  PRESENTATION_THEMES,
  SLIDE_LAYOUTS,
  isSupportedRefFile,
} from '../constants';

const SCOPE_OPTIONS = [
  { value: 'element', label: 'Selected element' },
  { value: 'current_slide', label: 'Current slide' },
  { value: 'selected_slides', label: 'Selected slides' },
  { value: 'entire_presentation', label: 'Entire presentation' },
];

export default function RightAssistantPanel({
  activeTab,
  setActiveTab,
  open,
  onCloseMobile,
  presentation,
  activeSlide,
  selectedElement,
  // Ask AXIS props
  aiHistory,
  aiBusy,
  aiScope,
  setAiScope,
  aiFocusTick = 0,
  selectedSlideIds,
  setSelectedSlideIds,
  pendingMajorEdit,
  onSendAiInstruction,
  onConfirmMajorEdit,
  onCancelMajorEdit,
  onUndo,
  canUndo,
  // Design props
  onApplyThemeAll,
  onApplyThemeCurrentSlide,
  onSwitchLayout,
  onChangeSlideBackground,
  onChangeAllSlidesBackground,
  onApplyFontCombo,
  onApplyColorPalette,
  // Properties props
  onChangeElement,
  onReorderLayer,
  onAlignElement,
  onDeleteElement,
  onUploadElementImage,
  // Speaker notes props
  onChangeSpeakerNotes,
  onGenerateNotes,
  notesBusy,
}) {
  const [aiInput, setAiInput] = useState('');
  const [aiFiles, setAiFiles] = useState([]);
  const [aiError, setAiError] = useState('');
  const aiFileRef = useRef(null);
  const aiTextareaRef = useRef(null);
  const historyEndRef = useRef(null);

  useEffect(() => {
    if (aiFocusTick > 0 && activeTab === 'ask') {
      aiTextareaRef.current?.focus();
    }
  }, [aiFocusTick, activeTab]);

  useEffect(() => {
    if (activeTab === 'ask') {
      historyEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [aiHistory?.length, pendingMajorEdit, activeTab]);

  const handleSend = async () => {
    if (!aiInput.trim() || aiBusy) return;
    if (aiScope === 'element' && !selectedElement) {
      setAiError('Select an element on the slide first, or switch scope to Current slide.');
      return;
    }
    setAiError('');
    const text = aiInput.trim();
    const attached = [...aiFiles];
    setAiInput('');
    setAiFiles([]);
    try {
      await onSendAiInstruction(text, attached);
    } catch (err) {
      setAiError(err.message || 'AI editing failed.');
      setAiInput(text);
      setAiFiles(attached);
    }
  };

  const toggleSlideSelection = (slideId) => {
    setSelectedSlideIds((prev) =>
      prev.includes(slideId) ? prev.filter((id) => id !== slideId) : [...prev, slideId]
    );
  };

  const updateElStyle = (patch) => {
    if (!selectedElement) return;
    onChangeElement(
      selectedElement.id,
      { style: { ...(selectedElement.style || {}), ...patch } },
      true
    );
  };

  const updateElChart = (patch) => {
    if (!selectedElement?.chart) return;
    onChangeElement(selectedElement.id, { chart: { ...selectedElement.chart, ...patch } }, true);
  };

  const updateElTable = (patch) => {
    if (!selectedElement?.table) return;
    onChangeElement(selectedElement.id, { table: { ...selectedElement.table, ...patch } }, true);
  };

  const notesWords = (activeSlide?.speakerNotes || '').trim().split(/\s+/).filter(Boolean).length;
  const estSeconds = Math.round((notesWords / 130) * 60);

  return (
    <>
      {open && <div className="ps-drawer-backdrop" onClick={onCloseMobile} />}
      <aside
        className={`ps-right-panel ${open ? 'is-open' : 'is-collapsed'}`}
        aria-label="Studio assistant and inspector"
      >
        <div className="ps-right-tabs" role="tablist">
          {[
            { id: 'ask', label: 'Ask AXIS', icon: Sparkles },
            { id: 'design', label: 'Design', icon: Palette },
            { id: 'properties', label: 'Properties', icon: Sliders },
            { id: 'notes', label: 'Notes', icon: StickyNote },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`ps-right-tab ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="ps-mobile-drawer-close"
            onClick={onCloseMobile}
            aria-label="Close assistant panel"
          >
            <X size={15} />
          </button>
        </div>

        {/* TAB 1: ASK AXIS */}
        {activeTab === 'ask' && (
          <div className="ps-ask-tab">
            <div className="ps-scope-bar">
              <label htmlFor="ps-ai-scope">Editing scope</label>
              <select
                id="ps-ai-scope"
                value={aiScope}
                onChange={(e) => {
                  setAiScope(e.target.value);
                  setAiError('');
                }}
              >
                {SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {aiScope === 'element' && (
              <div className="ps-scope-hint">
                {selectedElement
                  ? `Targeting selected ${selectedElement.type} (${selectedElement.role})`
                  : 'Click any element on the canvas to target it directly.'}
              </div>
            )}

            {aiScope === 'selected_slides' && (
              <div className="ps-multi-slide-picker">
                <span>Choose slides to edit:</span>
                <div className="ps-slide-check-list">
                  {(presentation?.slides || []).map((s, idx) => (
                    <label key={s.id} className="ps-slide-check-chip">
                      <input
                        type="checkbox"
                        checked={selectedSlideIds.includes(s.id)}
                        onChange={() => toggleSlideSelection(s.id)}
                      />
                      <span>
                        {idx + 1}. {s.title?.slice(0, 22) || `Slide ${idx + 1}`}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="ps-chat-scroll">
              {/* Conversation History */}
              {(!aiHistory || aiHistory.length === 0) && (
                <div className="ps-chat-welcome">
                  <Sparkles size={16} />
                  <div>
                    <strong>Continue refining with AXIS AI</strong>
                    <p>
                      Ask AXIS AI to refine this slide, add a slide, adjust wording, visualize data, or generate speaker notes.
                    </p>
                  </div>
                </div>
              )}

              {(aiHistory || []).map((msg) => (
                <div key={msg.id} className={`ps-chat-msg is-${msg.role}`}>
                  <div className="ps-chat-meta">
                    <strong>{msg.role === 'user' ? 'You' : 'AXIS AI'}</strong>
                    {msg.scope && <span>{msg.scope.replace('_', ' ')}</span>}
                  </div>
                  <p>{msg.content}</p>
                  {msg.summary && <small className="ps-chat-summary">{msg.summary}</small>}
                  {msg.applied && canUndo && (
                    <button type="button" className="ps-chat-undo" onClick={onUndo}>
                      <Undo2 size={12} /> Undo change
                    </button>
                  )}
                </div>
              ))}

              {/* Major Change Preview & Confirmation Card */}
              {pendingMajorEdit && (
                <div className="ps-confirm-card">
                  <strong>Review presentation-wide change</strong>
                  <p>{pendingMajorEdit.assistantReply}</p>
                  {pendingMajorEdit.summaryOfChanges && (
                    <small>{pendingMajorEdit.summaryOfChanges}</small>
                  )}
                  <div className="ps-confirm-actions">
                    <button
                      type="button"
                      className="ps-btn-secondary"
                      onClick={onCancelMajorEdit}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="ps-btn-primary"
                      onClick={onConfirmMajorEdit}
                    >
                      <Check size={14} /> Apply changes
                    </button>
                  </div>
                </div>
              )}

              {aiBusy && (
                <div className="ps-chat-loading">
                  <LoaderCircle size={15} className="ps-spin" />
                  <span>AXIS AI is preparing validated edits…</span>
                </div>
              )}

              {/* Suggested Instructions */}
              <div className="ps-ai-suggestions">
                <span>SUGGESTED EDITS</span>
                <div className="ps-ai-suggestion-chips">
                  {AI_EDIT_SUGGESTIONS.map((sugg) => (
                    <button
                      key={sugg}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => setAiInput(sugg)}
                    >
                      {sugg}
                    </button>
                  ))}
                </div>
              </div>
              <div ref={historyEndRef} />
            </div>

            {aiError && (
              <div className="ps-inline-error" role="alert">
                {aiError}
              </div>
            )}

            {/* Pinned bottom AI prompt composer */}
            <div className="ps-chat-composer">
              {aiFiles.length > 0 && (
                <div className="ps-chat-files">
                  {aiFiles.map((f, i) => (
                    <span key={`${f.name}-${i}`} className="ps-chat-file-chip">
                      <FileText size={12} />
                      {f.name}
                      <button
                        type="button"
                        onClick={() => setAiFiles((old) => old.filter((_, idx) => idx !== i))}
                        aria-label={`Remove ${f.name}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                ref={aiTextareaRef}
                rows={3}
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask AXIS AI to edit this slide, add content, or improve layout..."
                aria-label="Ask AXIS presentation editing instruction"
                disabled={aiBusy}
              />

              <div className="ps-chat-composer-bar">
                <button
                  type="button"
                  className="ps-mini-btn"
                  onClick={() => aiFileRef.current?.click()}
                  disabled={aiBusy}
                  title="Attach reference document"
                >
                  <Paperclip size={14} />
                  <span>Attach</span>
                </button>
                <input
                  ref={aiFileRef}
                  type="file"
                  hidden
                  multiple
                  accept=".pdf,.docx,.pptx,.txt,.md,.csv,.xlsx"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files || []).filter(isSupportedRefFile);
                    if (picked.length) setAiFiles((old) => [...old, ...picked].slice(0, 3));
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  className="ps-btn-primary ps-send-btn"
                  disabled={aiBusy || !aiInput.trim()}
                  onClick={handleSend}
                >
                  {aiBusy ? <LoaderCircle size={14} className="ps-spin" /> : <Send size={14} />}
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DESIGN */}
        {activeTab === 'design' && (
          <div className="ps-inspector-scroll">
            <div className="ps-inspector-section">
              <div className="ps-inspector-title">Presentation themes</div>
              <p className="ps-inspector-desc">
                Independent of the AXIS AI app theme. Choose a theme for one slide or the entire deck.
              </p>
              <div className="ps-theme-grid">
                {PRESENTATION_THEMES.map((t) => {
                  const active = presentation?.theme?.id === t.id;
                  return (
                    <div key={t.id} className={`ps-theme-card ${active ? 'is-active' : ''}`}>
                      <div
                        className="ps-theme-swatch"
                        style={{ backgroundColor: t.background, borderColor: t.border }}
                      >
                        <span style={{ backgroundColor: t.primary }} />
                        <span style={{ backgroundColor: t.accent }} />
                        <span style={{ backgroundColor: t.surface }} />
                        <strong style={{ color: t.text, fontFamily: t.headingFont }}>Aa</strong>
                      </div>
                      <div className="ps-theme-info">
                        <strong>{t.name}</strong>
                        <div className="ps-theme-btn-row">
                          <button type="button" onClick={() => onApplyThemeCurrentSlide(t)}>
                            This slide
                          </button>
                          <button
                            type="button"
                            className="is-primary"
                            onClick={() => onApplyThemeAll(t)}
                          >
                            All slides
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ps-inspector-section">
              <div className="ps-inspector-title">Slide layout</div>
              <div className="ps-layout-grid">
                {SLIDE_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`ps-layout-chip ${activeSlide?.layout === l.id ? 'is-active' : ''}`}
                    onClick={() => onSwitchLayout(l.id)}
                  >
                    {l.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="ps-inspector-section">
              <div className="ps-inspector-title">Slide background</div>
              <div className="ps-color-row">
                <input
                  type="color"
                  value={activeSlide?.backgroundColor || '#FFFFFF'}
                  onChange={(e) => onChangeSlideBackground(e.target.value)}
                />
                <input
                  type="text"
                  value={activeSlide?.backgroundColor || '#FFFFFF'}
                  onChange={(e) => onChangeSlideBackground(e.target.value)}
                />
              </div>
              <div className="ps-swatch-strip">
                {['#FFFFFF', '#F8FAF8', '#FAF9F6', '#FBF8F3', '#F2F5F9', '#141A17', '#0F172A'].map(
                  (hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="ps-swatch-dot"
                      style={{ backgroundColor: hex }}
                      title={hex}
                      onClick={() => onChangeSlideBackground(hex)}
                    />
                  )
                )}
              </div>
              {onChangeAllSlidesBackground && (
                <button
                  type="button"
                  className="ps-btn-secondary ps-full-btn"
                  style={{ marginTop: 10 }}
                  onClick={() =>
                    onChangeAllSlidesBackground(activeSlide?.backgroundColor || '#FFFFFF')
                  }
                >
                  Apply background to all slides
                </button>
              )}
            </div>

            <div className="ps-inspector-section">
              <div className="ps-inspector-title">Font combinations</div>
              <div className="ps-combo-list">
                {FONT_COMBINATIONS.map((combo) => (
                  <button
                    key={combo.name}
                    type="button"
                    className="ps-combo-btn"
                    onClick={() => onApplyFontCombo(combo)}
                  >
                    <strong style={{ fontFamily: combo.headingFont }}>{combo.name}</strong>
                    <small>
                      {combo.headingFont} / {combo.bodyFont}
                    </small>
                  </button>
                ))}
              </div>
            </div>

            <div className="ps-inspector-section">
              <div className="ps-inspector-title">Color palettes</div>
              <div className="ps-palette-list">
                {COLOR_PALETTES.map((pal) => (
                  <button
                    key={pal.name}
                    type="button"
                    className="ps-palette-btn"
                    onClick={() => onApplyColorPalette(pal)}
                  >
                    <span>{pal.name}</span>
                    <div className="ps-palette-dots">
                      <i style={{ backgroundColor: pal.background }} />
                      <i style={{ backgroundColor: pal.primary }} />
                      <i style={{ backgroundColor: pal.accent }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PROPERTIES */}
        {activeTab === 'properties' && (
          <div className="ps-inspector-scroll">
            {!selectedElement ? (
              <div className="ps-props-empty">
                <Sliders size={18} />
                <strong>No element selected</strong>
                <p>
                  Click any text box, bullet list, shape, chart, table, or image on the slide canvas to inspect and adjust its properties.
                </p>
              </div>
            ) : (
              <>
                <div className="ps-inspector-section">
                  <div className="ps-props-header">
                    <div>
                      <span className="ps-props-type">{selectedElement.type}</span>
                      <strong>{selectedElement.role || 'Element'}</strong>
                    </div>
                    <button
                      type="button"
                      className="ps-mini-icon is-danger"
                      onClick={() => onDeleteElement(selectedElement.id)}
                      title="Delete element"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Position & Size */}
                <div className="ps-inspector-section">
                  <div className="ps-inspector-title">Position & size</div>
                  <div className="ps-grid-2">
                    <label className="ps-num-field">
                      <span>X</span>
                      <input
                        type="number"
                        value={Math.round(selectedElement.x)}
                        onChange={(e) =>
                          onChangeElement(selectedElement.id, { x: Number(e.target.value) || 0 }, true)
                        }
                      />
                    </label>
                    <label className="ps-num-field">
                      <span>Y</span>
                      <input
                        type="number"
                        value={Math.round(selectedElement.y)}
                        onChange={(e) =>
                          onChangeElement(selectedElement.id, { y: Number(e.target.value) || 0 }, true)
                        }
                      />
                    </label>
                    <label className="ps-num-field">
                      <span>Width</span>
                      <input
                        type="number"
                        min={20}
                        value={Math.round(selectedElement.width)}
                        onChange={(e) =>
                          onChangeElement(
                            selectedElement.id,
                            { width: Math.max(20, Number(e.target.value) || 20) },
                            true
                          )
                        }
                      />
                    </label>
                    <label className="ps-num-field">
                      <span>Height</span>
                      <input
                        type="number"
                        min={4}
                        value={Math.round(selectedElement.height)}
                        onChange={(e) =>
                          onChangeElement(
                            selectedElement.id,
                            { height: Math.max(4, Number(e.target.value) || 4) },
                            true
                          )
                        }
                      />
                    </label>
                  </div>

                  <label className="ps-num-field" style={{ marginTop: 8 }}>
                    <span>Rotation ({Math.round(selectedElement.rotation || 0)}°)</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={Math.round(selectedElement.rotation || 0)}
                      onChange={(e) =>
                        onChangeElement(
                          selectedElement.id,
                          { rotation: Number(e.target.value) || 0 },
                          true
                        )
                      }
                    />
                  </label>

                  <div className="ps-align-row">
                    <button type="button" onClick={() => onAlignElement(selectedElement.id, 'left')} title="Align left">
                      Left
                    </button>
                    <button type="button" onClick={() => onAlignElement(selectedElement.id, 'center')} title="Center horizontally">
                      Center
                    </button>
                    <button type="button" onClick={() => onAlignElement(selectedElement.id, 'right')} title="Align right">
                      Right
                    </button>
                    <button type="button" onClick={() => onAlignElement(selectedElement.id, 'middle')} title="Center vertically">
                      Middle
                    </button>
                  </div>
                </div>

                {/* Typography */}
                {['text', 'bullets', 'shape', 'table'].includes(selectedElement.type) && (
                  <div className="ps-inspector-section">
                    <div className="ps-inspector-title">Typography</div>
                    <div className="ps-prop-stack">
                      <label className="ps-field">
                        <span>Font family</span>
                        <select
                          value={selectedElement.style?.fontFamily || 'Calibri'}
                          onChange={(e) => updateElStyle({ fontFamily: e.target.value })}
                        >
                          {FONT_FAMILIES.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="ps-grid-2">
                        <label className="ps-field">
                          <span>Size (px)</span>
                          <input
                            type="number"
                            min={9}
                            max={96}
                            value={Math.round(selectedElement.style?.fontSize || 16)}
                            onChange={(e) =>
                              updateElStyle({ fontSize: Math.max(9, Number(e.target.value) || 14) })
                            }
                          />
                        </label>
                        <label className="ps-field">
                          <span>Weight</span>
                          <select
                            value={selectedElement.style?.fontWeight || 'normal'}
                            onChange={(e) => updateElStyle({ fontWeight: e.target.value })}
                          >
                            <option value="normal">Regular</option>
                            <option value="500">Medium</option>
                            <option value="600">Semi-Bold</option>
                            <option value="bold">Bold</option>
                          </select>
                        </label>
                      </div>

                      <div className="ps-grid-2">
                        <label className="ps-field">
                          <span>Text color</span>
                          <input
                            type="color"
                            value={selectedElement.style?.color || '#1C2420'}
                            onChange={(e) => updateElStyle({ color: e.target.value })}
                          />
                        </label>
                        <div className="ps-field">
                          <span>Alignment</span>
                          <div className="ps-seg-group">
                            {[
                              { v: 'left', icon: AlignLeft },
                              { v: 'center', icon: AlignCenter },
                              { v: 'right', icon: AlignRight },
                            ].map(({ v, icon: Icon }) => (
                              <button
                                key={v}
                                type="button"
                                className={selectedElement.style?.textAlign === v ? 'is-active' : ''}
                                onClick={() => updateElStyle({ textAlign: v })}
                              >
                                <Icon size={13} />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {selectedElement.type === 'bullets' && (
                        <label className="ps-checkbox">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.ordered)}
                            onChange={(e) =>
                              onChangeElement(selectedElement.id, { ordered: e.target.checked }, true)
                            }
                          />
                          <span>Numbered list</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                {/* Appearance: Fill, Border, Opacity, Layering */}
                <div className="ps-inspector-section">
                  <div className="ps-inspector-title">Appearance & layers</div>
                  <div className="ps-prop-stack">
                    <div className="ps-grid-2">
                      <label className="ps-field">
                        <span>Fill color</span>
                        <div className="ps-color-mini">
                          <input
                            type="color"
                            value={
                              selectedElement.style?.backgroundColor &&
                              selectedElement.style.backgroundColor !== 'transparent'
                                ? selectedElement.style.backgroundColor
                                : '#FFFFFF'
                            }
                            onChange={(e) => updateElStyle({ backgroundColor: e.target.value })}
                          />
                          <button
                            type="button"
                            onClick={() => updateElStyle({ backgroundColor: 'transparent' })}
                          >
                            Clear
                          </button>
                        </div>
                      </label>

                      <label className="ps-field">
                        <span>Border color</span>
                        <input
                          type="color"
                          value={
                            selectedElement.style?.borderColor &&
                            selectedElement.style.borderColor !== 'transparent'
                              ? selectedElement.style.borderColor
                              : '#DCE4DC'
                          }
                          onChange={(e) =>
                            updateElStyle({
                              borderColor: e.target.value,
                              borderWidth: Math.max(1, selectedElement.style?.borderWidth || 1),
                            })
                          }
                        />
                      </label>
                    </div>

                    <div className="ps-grid-2">
                      <label className="ps-field">
                        <span>Border width</span>
                        <input
                          type="number"
                          min={0}
                          max={12}
                          value={selectedElement.style?.borderWidth || 0}
                          onChange={(e) =>
                            updateElStyle({ borderWidth: Math.max(0, Number(e.target.value) || 0) })
                          }
                        />
                      </label>
                      <label className="ps-field">
                        <span>Corner radius</span>
                        <input
                          type="number"
                          min={0}
                          max={48}
                          value={selectedElement.style?.borderRadius || 0}
                          onChange={(e) =>
                            updateElStyle({ borderRadius: Math.max(0, Number(e.target.value) || 0) })
                          }
                        />
                      </label>
                    </div>

                    <label className="ps-field">
                      <span>Opacity ({Math.round((selectedElement.opacity ?? 1) * 100)}%)</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={selectedElement.opacity ?? 1}
                        onChange={(e) =>
                          onChangeElement(
                            selectedElement.id,
                            { opacity: Number(e.target.value) },
                            true
                          )
                        }
                      />
                    </label>

                    <div className="ps-layer-row">
                      <button
                        type="button"
                        onClick={() => onReorderLayer(selectedElement.id, 'front')}
                        title="Bring to front"
                      >
                        <ArrowUpToLine size={13} /> Front
                      </button>
                      <button
                        type="button"
                        onClick={() => onReorderLayer(selectedElement.id, 'up')}
                        title="Bring forward"
                      >
                        <Layers size={13} /> +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onReorderLayer(selectedElement.id, 'down')}
                        title="Send backward"
                      >
                        <Layers size={13} /> -1
                      </button>
                      <button
                        type="button"
                        onClick={() => onReorderLayer(selectedElement.id, 'back')}
                        title="Send to back"
                      >
                        <ArrowDownToLine size={13} /> Back
                      </button>
                    </div>
                  </div>
                </div>

                {/* Chart Data Editor */}
                {selectedElement.type === 'chart' && selectedElement.chart && (
                  <div className="ps-inspector-section">
                    <div className="ps-inspector-title">Chart configuration</div>
                    <div className="ps-prop-stack">
                      <label className="ps-field">
                        <span>Chart type</span>
                        <select
                          value={selectedElement.chart.chartType || 'bar'}
                          onChange={(e) => updateElChart({ chartType: e.target.value })}
                        >
                          <option value="bar">Bar Chart</option>
                          <option value="line">Line Chart</option>
                          <option value="pie">Pie Chart</option>
                        </select>
                      </label>
                      <label className="ps-field">
                        <span>Chart title</span>
                        <input
                          type="text"
                          value={selectedElement.chart.title || ''}
                          onChange={(e) => updateElChart({ title: e.target.value })}
                        />
                      </label>
                      <div className="ps-chart-data-editor">
                        <span>Categories & values</span>
                        {(selectedElement.chart.categories || []).map((cat, cIdx) => (
                          <div key={cIdx} className="ps-chart-data-row">
                            <input
                              type="text"
                              value={cat}
                              placeholder="Label"
                              onChange={(e) => {
                                const cats = [...selectedElement.chart.categories];
                                cats[cIdx] = e.target.value;
                                updateElChart({ categories: cats });
                              }}
                            />
                            <input
                              type="number"
                              value={selectedElement.chart.series?.[0]?.values?.[cIdx] ?? 0}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                const nextSeries = (selectedElement.chart.series || []).map(
                                  (ser, sIdx) =>
                                    sIdx === 0
                                      ? {
                                          ...ser,
                                          values: ser.values.map((v, i) =>
                                            i === cIdx ? (Number.isFinite(val) ? val : 0) : v
                                          ),
                                        }
                                      : ser
                                );
                                updateElChart({ series: nextSeries });
                              }}
                            />
                            {selectedElement.chart.categories.length > 2 && (
                              <button
                                type="button"
                                className="ps-mini-icon"
                                onClick={() => {
                                  const cats = selectedElement.chart.categories.filter(
                                    (_, i) => i !== cIdx
                                  );
                                  const nextSeries = selectedElement.chart.series.map((ser) => ({
                                    ...ser,
                                    values: ser.values.filter((_, i) => i !== cIdx),
                                  }));
                                  updateElChart({ categories: cats, series: nextSeries });
                                }}
                                aria-label="Remove data point"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          className="ps-btn-secondary ps-full-btn"
                          onClick={() => {
                            const cats = [
                              ...(selectedElement.chart.categories || []),
                              `Item ${(selectedElement.chart.categories?.length || 0) + 1}`,
                            ];
                            const nextSeries = (selectedElement.chart.series || []).map((ser) => ({
                              ...ser,
                              values: [...(ser.values || []), 10],
                            }));
                            updateElChart({ categories: cats, series: nextSeries });
                          }}
                        >
                          <Plus size={13} /> Add data point
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Table Structure Controls */}
                {selectedElement.type === 'table' && selectedElement.table && (
                  <div className="ps-inspector-section">
                    <div className="ps-inspector-title">Table structure</div>
                    <div className="ps-align-row">
                      <button
                        type="button"
                        onClick={() => {
                          const cols = selectedElement.table.headers.length;
                          updateElTable({
                            rows: [...selectedElement.table.rows, Array(cols).fill('')],
                          });
                        }}
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        disabled={selectedElement.table.rows.length <= 1}
                        onClick={() =>
                          updateElTable({
                            rows: selectedElement.table.rows.slice(0, -1),
                          })
                        }
                      >
                        - Row
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateElTable({
                            headers: [
                              ...selectedElement.table.headers,
                              `Col ${selectedElement.table.headers.length + 1}`,
                            ],
                            rows: selectedElement.table.rows.map((r) => [...r, '']),
                          })
                        }
                      >
                        + Col
                      </button>
                      <button
                        type="button"
                        disabled={selectedElement.table.headers.length <= 2}
                        onClick={() =>
                          updateElTable({
                            headers: selectedElement.table.headers.slice(0, -1),
                            rows: selectedElement.table.rows.map((r) => r.slice(0, -1)),
                          })
                        }
                      >
                        - Col
                      </button>
                    </div>
                  </div>
                )}

                {/* Image Controls */}
                {selectedElement.type === 'image' && (
                  <div className="ps-inspector-section">
                    <div className="ps-inspector-title">Image media</div>
                    <div className="ps-prop-stack">
                      <button
                        type="button"
                        className="ps-btn-primary ps-full-btn"
                        onClick={() => onUploadElementImage(selectedElement.id)}
                      >
                        <Upload size={14} />
                        {selectedElement.image?.src && !selectedElement.image?.isPlaceholder
                          ? 'Replace image'
                          : 'Upload image from device'}
                      </button>
                      <label className="ps-field">
                        <span>Image fit</span>
                        <select
                          value={selectedElement.image?.fit || 'cover'}
                          onChange={(e) =>
                            onChangeElement(
                              selectedElement.id,
                              { image: { ...(selectedElement.image || {}), fit: e.target.value } },
                              true
                            )
                          }
                        >
                          <option value="cover">Cover (fill frame)</option>
                          <option value="contain">Contain (show full image)</option>
                        </select>
                      </label>
                      <label className="ps-field">
                        <span>Caption / Alt text</span>
                        <input
                          type="text"
                          value={selectedElement.image?.caption || ''}
                          onChange={(e) =>
                            onChangeElement(
                              selectedElement.id,
                              {
                                image: {
                                  ...(selectedElement.image || {}),
                                  caption: e.target.value,
                                  alt: e.target.value,
                                },
                              },
                              true
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: SPEAKER NOTES */}
        {activeTab === 'notes' && (
          <div className="ps-notes-tab">
            <div className="ps-notes-head">
              <div>
                <strong>Speaker notes</strong>
                <small>
                  {notesWords} words · ~{estSeconds}s speaking time
                </small>
              </div>
            </div>

            <textarea
              className="ps-notes-textarea"
              value={activeSlide?.speakerNotes || ''}
              onChange={(e) => onChangeSpeakerNotes(e.target.value)}
              placeholder="Write talking points, transitions, or cues for presenting this slide..."
              aria-label="Slide speaker notes"
            />

            <div className="ps-notes-actions">
              <button
                type="button"
                className="ps-btn-secondary ps-full-btn"
                disabled={notesBusy}
                onClick={() => onGenerateNotes('current')}
              >
                {notesBusy ? <LoaderCircle size={14} className="ps-spin" /> : <Sparkles size={14} />}
                Generate notes for this slide
              </button>
              <button
                type="button"
                className="ps-btn-secondary ps-full-btn"
                disabled={notesBusy}
                onClick={() => onGenerateNotes('all')}
              >
                {notesBusy ? <LoaderCircle size={14} className="ps-spin" /> : <Sparkles size={14} />}
                Generate notes for all slides
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}

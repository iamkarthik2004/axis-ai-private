import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileDown,
  Image as ImageIcon,
  Keyboard,
  LoaderCircle,
  Maximize2,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Presentation,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react';

export default function EditorToolbar({
  title,
  onChangeTitle,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onBack,
  onPreview,
  onFullscreen,
  onSave,
  onExportPptx,
  onExportPdf,
  onExportJson,
  onExportSlidePng,
  onDuplicateDeck,
  onOpenShortcuts,
  exportBusy,
  leftPanelOpen,
  setLeftPanelOpen,
  rightPanelOpen,
  setRightPanelOpen,
}) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title || '');
  const exportRef = useRef(null);
  const moreRef = useRef(null);

  useEffect(() => {
    setDraftTitle(title || '');
  }, [title]);

  useEffect(() => {
    const closeMenus = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== title) {
      onChangeTitle(trimmed);
    } else {
      setDraftTitle(title || '');
    }
  };

  return (
    <header className="ps-editor-toolbar">
      <div className="ps-toolbar-left">
        <button
          type="button"
          className="ps-tb-btn ps-back-btn"
          onClick={onBack}
          title="Back to Presentation AI"
        >
          <ArrowLeft size={15} />
          <span>Presentation AI</span>
        </button>

        <span className="ps-tb-divider" />

        <button
          type="button"
          className={`ps-tb-icon ${leftPanelOpen ? 'is-active' : ''}`}
          onClick={() => setLeftPanelOpen((v) => !v)}
          title={leftPanelOpen ? 'Hide slide panel' : 'Show slide panel'}
          aria-label={leftPanelOpen ? 'Hide slide panel' : 'Show slide panel'}
        >
          <PanelLeft size={16} />
        </button>

        {editingTitle ? (
          <input
            className="ps-title-input"
            autoFocus
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(title || '');
                setEditingTitle(false);
              }
            }}
            aria-label="Presentation title"
          />
        ) : (
          <button
            type="button"
            className="ps-title-button"
            onClick={() => setEditingTitle(true)}
            title="Click to rename presentation"
          >
            {title || 'Untitled Presentation'}
          </button>
        )}

        <span className={`ps-save-badge is-${saveStatus}`}>
          {saveStatus === 'saving' && <LoaderCircle size={12} className="ps-spin" />}
          {saveStatus === 'saved' && <Check size={12} />}
          {saveStatus === 'saving'
            ? 'Saving…'
            : saveStatus === 'saved'
            ? 'Saved'
            : saveStatus === 'error'
            ? 'Save failed'
            : 'Unsaved'}
        </span>
      </div>

      <div className="ps-toolbar-right">
        <div className="ps-tb-group">
          <button
            type="button"
            className="ps-tb-icon"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="ps-tb-icon"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 size={15} />
          </button>
        </div>

        <span className="ps-tb-divider" />

        <button type="button" className="ps-tb-btn" onClick={onPreview} title="Preview presentation">
          <Eye size={15} />
          <span>Preview</span>
        </button>

        <button
          type="button"
          className="ps-tb-btn"
          onClick={onFullscreen}
          title="Start full-screen slideshow"
        >
          <Maximize2 size={15} />
          <span>Slideshow</span>
        </button>

        <div className="ps-dropdown-wrap" ref={exportRef}>
          <button
            type="button"
            className="ps-tb-btn"
            disabled={Boolean(exportBusy)}
            onClick={() => setExportMenuOpen((v) => !v)}
            aria-expanded={exportMenuOpen}
          >
            {exportBusy ? <LoaderCircle size={15} className="ps-spin" /> : <Download size={15} />}
            <span>{exportBusy || 'Export'}</span>
            <ChevronDown size={13} />
          </button>

          {exportMenuOpen && (
            <div className="ps-dropdown-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportPptx();
                }}
              >
                <Presentation size={15} />
                <div>
                  <strong>PowerPoint (.pptx)</strong>
                  <small>Editable slides, charts, tables & notes</small>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportPdf();
                }}
              >
                <FileDown size={15} />
                <div>
                  <strong>PDF Document (.pdf)</strong>
                  <small>High-resolution slide deck PDF</small>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportJson();
                }}
              >
                <FileCode2 size={15} />
                <div>
                  <strong>Presentation JSON (.json)</strong>
                  <small>Structured presentation data</small>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onExportSlidePng();
                }}
              >
                <ImageIcon size={15} />
                <div>
                  <strong>Current Slide Image (.png)</strong>
                  <small>Export active slide as crisp PNG</small>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="ps-btn-primary ps-tb-save"
          onClick={onSave}
          disabled={saveStatus === 'saving'}
        >
          <Save size={14} />
          <span>Save</span>
        </button>

        <div className="ps-dropdown-wrap" ref={moreRef}>
          <button
            type="button"
            className="ps-tb-icon"
            onClick={() => setMoreMenuOpen((v) => !v)}
            aria-label="More options"
            title="More options"
          >
            <MoreHorizontal size={16} />
          </button>
          {moreMenuOpen && (
            <div className="ps-dropdown-menu ps-dropdown-compact" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onDuplicateDeck();
                }}
              >
                <Copy size={14} />
                <span>Duplicate presentation</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setLeftPanelOpen((v) => !v);
                }}
              >
                <PanelLeft size={14} />
                <span>{leftPanelOpen ? 'Collapse slides panel' : 'Expand slides panel'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setRightPanelOpen((v) => !v);
                }}
              >
                <PanelRight size={14} />
                <span>{rightPanelOpen ? 'Collapse Ask AXIS panel' : 'Expand Ask AXIS panel'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenShortcuts?.();
                }}
              >
                <Keyboard size={14} />
                <span>Keyboard shortcuts (?)</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`ps-tb-icon ${rightPanelOpen ? 'is-active' : ''}`}
          onClick={() => setRightPanelOpen((v) => !v)}
          title={rightPanelOpen ? 'Hide Ask AXIS panel' : 'Show Ask AXIS panel'}
          aria-label={rightPanelOpen ? 'Hide Ask AXIS panel' : 'Show Ask AXIS panel'}
        >
          <PanelRight size={16} />
        </button>
      </div>
    </header>
  );
}

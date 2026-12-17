import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  duplicatePresentation,
  extractReferenceFiles,
  generateSpeakerNotes,
  requestAIEdit,
  savePresentation,
} from '../api';
import {
  exportPresentationJson,
  exportPresentationPdf,
  exportPresentationPptx,
  exportSingleSlidePng,
} from '../exporters';
import {
  MAX_HISTORY,
  applyAIOperations,
  applyThemeToSlide,
  clearLocalDraft,
  clonePresentation,
  createElementTemplate,
  createNewSlide,
  saveLocalDraft,
  switchSlideLayout,
  uid,
} from '../presentationState';
import EditorToolbar from './EditorToolbar';
import KeyboardShortcutsModal from './KeyboardShortcutsModal';
import RightAssistantPanel from './RightAssistantPanel';
import SlideCanvas from './SlideCanvas';
import SlideNavPanel from './SlideNavPanel';
import SlideRenderer from './SlideRenderer';
import SlideshowModal from './SlideshowModal';

export default function PresentationStudio({
  initialPresentation,
  onBack,
  onPresentationSaved,
}) {
  const [history, setHistory] = useState(() => ({
    present: clonePresentation(initialPresentation),
    past: [],
    future: [],
  }));
  const presentation = history.present;
  const past = history.past;
  const future = history.future;
  const [activeSlideId, setActiveSlideId] = useState(
    () => initialPresentation?.slides?.[0]?.id || ''
  );
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [editingElementId, setEditingElementId] = useState(null);
  const [clipboardElement, setClipboardElement] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'unsaved' | 'saving' | 'error'
  const [toast, setToast] = useState(null);
  const [aiFocusTick, setAiFocusTick] = useState(0);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [zoomCommand, setZoomCommand] = useState({ type: 'fit', tick: 0 });

  // Panels
  const [leftPanelOpen, setLeftPanelOpen] = useState(() => window.innerWidth > 980);
  const [rightPanelOpen, setRightPanelOpen] = useState(() => window.innerWidth > 1120);
  const [leftPanelWidth, setLeftPanelWidth] = useState(224);
  const [rightTab, setRightTab] = useState('ask');

  // Ask AXIS state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiScope, setAiScope] = useState('current_slide');
  const [selectedSlideIds, setSelectedSlideIds] = useState([]);
  const [pendingMajorEdit, setPendingMajorEdit] = useState(null);
  const [notesBusy, setNotesBusy] = useState(false);

  // Preview & Export
  const [slideshowState, setSlideshowState] = useState(null); // null | { fullscreen: boolean }
  const [exportBusy, setExportBusy] = useState('');

  // Image upload target
  const imageInputRef = useRef(null);
  const imageTargetElIdRef = useRef(null);
  const historyRef = useRef(history);
  const presentationRef = useRef(presentation);
  const dragSnapshotRef = useRef(null);
  const autosaveTimerRef = useRef(null);

  useEffect(() => {
    historyRef.current = history;
    presentationRef.current = history.present;
  }, [history]);

  const showToast = useCallback((text, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const slides = presentation?.slides || [];
  const activeSlideIndex = Math.max(
    0,
    slides.findIndex((s) => s.id === activeSlideId)
  );
  const activeSlide = slides[activeSlideIndex] || slides[0];
  const selectedElement =
    (activeSlide?.elements || []).find((el) => el.id === selectedElementId) || null;
  const dims = presentation?.dimensions || { width: 960, height: 540 };

  // Keep selectedSlideIds synced with at least activeSlideId when user switches to selected_slides
  useEffect(() => {
    if (aiScope === 'selected_slides' && selectedSlideIds.length === 0 && activeSlide?.id) {
      setSelectedSlideIds([activeSlide.id]);
    }
  }, [aiScope, selectedSlideIds.length, activeSlide?.id]);

  // Commit a mutation with atomic undo/redo history (safe in React 18 StrictMode)
  const commitPresentation = useCallback((updater) => {
    const cur = historyRef.current;
    const next = typeof updater === 'function' ? updater(clonePresentation(cur.present)) : updater;
    const nextHistory = {
      present: next,
      past: [...cur.past.slice(-(MAX_HISTORY - 1)), cur.present],
      future: [],
    };
    historyRef.current = nextHistory;
    presentationRef.current = next;
    setHistory(nextHistory);
    setSaveStatus('unsaved');
    saveLocalDraft(next);
  }, []);

  // Live update without pushing to history on every pointer pixel; snapshot taken once per drag/edit
  const updatePresentationLive = useCallback((updater) => {
    const cur = historyRef.current;
    if (!dragSnapshotRef.current) {
      dragSnapshotRef.current = cur.present;
    }
    const next = typeof updater === 'function' ? updater(clonePresentation(cur.present)) : updater;
    const nextHistory = { ...cur, present: next };
    historyRef.current = nextHistory;
    presentationRef.current = next;
    setHistory(nextHistory);
    setSaveStatus('unsaved');
  }, []);

  const commitLiveUpdate = useCallback(() => {
    if (dragSnapshotRef.current) {
      const snap = dragSnapshotRef.current;
      dragSnapshotRef.current = null;
      const cur = historyRef.current;
      const nextHistory = {
        present: cur.present,
        past: [...cur.past.slice(-(MAX_HISTORY - 1)), snap],
        future: [],
      };
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      saveLocalDraft(cur.present);
    }
  }, []);

  const handleUndo = useCallback(() => {
    if (dragSnapshotRef.current) {
      const snap = dragSnapshotRef.current;
      dragSnapshotRef.current = null;
      const cur = historyRef.current;
      const nextHistory = {
        present: snap,
        past: cur.past,
        future: [cur.present, ...cur.future.slice(0, MAX_HISTORY - 1)],
      };
      historyRef.current = nextHistory;
      presentationRef.current = snap;
      setHistory(nextHistory);
      setSaveStatus('unsaved');
      saveLocalDraft(snap);
      return;
    }
    const cur = historyRef.current;
    if (!cur.past.length) return;
    const previous = cur.past[cur.past.length - 1];
    const nextHistory = {
      present: previous,
      past: cur.past.slice(0, -1),
      future: [cur.present, ...cur.future.slice(0, MAX_HISTORY - 1)],
    };
    historyRef.current = nextHistory;
    presentationRef.current = previous;
    setHistory(nextHistory);
    setSaveStatus('unsaved');
    saveLocalDraft(previous);

    const curSlideIds = new Set((cur.present.slides || []).map((s) => s.id));
    const restoredSlide = (previous.slides || []).find((s) => !curSlideIds.has(s.id));
    if (restoredSlide) {
      setActiveSlideId(restoredSlide.id);
      setSelectedElementId(null);
      setEditingElementId(null);
    } else if (!previous.slides?.some((s) => s.id === activeSlideId)) {
      setActiveSlideId(previous.slides?.[0]?.id || '');
      setSelectedElementId(null);
      setEditingElementId(null);
    }
  }, [activeSlideId]);

  const handleRedo = useCallback(() => {
    const cur = historyRef.current;
    if (!cur.future.length) return;
    const next = cur.future[0];
    const nextHistory = {
      present: next,
      past: [...cur.past.slice(-(MAX_HISTORY - 1)), cur.present],
      future: cur.future.slice(1),
    };
    historyRef.current = nextHistory;
    presentationRef.current = next;
    setHistory(nextHistory);
    setSaveStatus('unsaved');
    saveLocalDraft(next);

    const curSlideIds = new Set((cur.present.slides || []).map((s) => s.id));
    const addedSlide = (next.slides || []).find((s) => !curSlideIds.has(s.id));
    if (addedSlide) {
      setActiveSlideId(addedSlide.id);
      setSelectedElementId(null);
      setEditingElementId(null);
    } else if (!next.slides?.some((s) => s.id === activeSlideId)) {
      const oldIdx = (cur.present.slides || []).findIndex((s) => s.id === activeSlideId);
      const fallback = next.slides?.[Math.max(0, oldIdx - 1)] || next.slides?.[0];
      setActiveSlideId(fallback?.id || '');
      setSelectedElementId(null);
      setEditingElementId(null);
    }
  }, [activeSlideId]);

  // Save to backend
  const handleSave = useCallback(
    async (silent = false) => {
      setSaveStatus('saving');
      try {
        const saved = await savePresentation(presentationRef.current);
        setHistory((prev) => {
          const updatedPresent = { ...prev.present, id: saved.id, updatedAt: saved.updatedAt };
          const nextHistory = { ...prev, present: updatedPresent };
          historyRef.current = nextHistory;
          presentationRef.current = updatedPresent;
          return nextHistory;
        });
        clearLocalDraft(saved.id);
        setSaveStatus('saved');
        onPresentationSaved?.(saved);
        if (!silent) showToast('Presentation saved.');
      } catch (err) {
        setSaveStatus('error');
        if (!silent) showToast(err.message || 'Could not save presentation.', true);
      }
    },
    [onPresentationSaved, showToast]
  );

  // Debounced autosave (3.5s after last change)
  useEffect(() => {
    if (saveStatus !== 'unsaved') return undefined;
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      handleSave(true);
    }, 3500);
    return () => clearTimeout(autosaveTimerRef.current);
  }, [saveStatus, presentation, handleSave]);

  // Keyboard shortcuts (full presentation studio key bindings)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (slideshowState) return; // SlideshowModal handles its own keys
      const activeEl = document.activeElement;
      const tag = activeEl?.tagName?.toLowerCase();
      const inputType =
        tag === 'input' ? (activeEl.getAttribute('type') || 'text').toLowerCase() : '';
      const isNonTextInput =
        tag === 'input' &&
        ['button', 'checkbox', 'radio', 'color', 'range', 'file', 'submit', 'reset'].includes(
          inputType
        );
      const inTextInput =
        (tag === 'input' && !isNonTextInput) ||
        tag === 'textarea' ||
        Boolean(activeEl?.isContentEditable);
      const inEditable = inTextInput || tag === 'select';
      const mod = e.metaKey || e.ctrlKey;
      const keyLower = (e.key || '').toLowerCase();
      const isZKey = keyLower === 'z' || e.code === 'KeyZ';
      const isYKey = keyLower === 'y' || e.code === 'KeyY';

      if (mod && keyLower === 's') {
        e.preventDefault();
        handleSave(false);
        return;
      }
      if (e.key === 'F5' || (mod && e.shiftKey && keyLower === 'p')) {
        e.preventDefault();
        setSlideshowState({ fullscreen: true });
        return;
      }
      if (e.altKey && keyLower === 'p') {
        e.preventDefault();
        setSlideshowState({ fullscreen: false });
        return;
      }
      if (e.altKey && e.key === '[') {
        e.preventDefault();
        setLeftPanelOpen((v) => !v);
        return;
      }
      if (e.altKey && e.key === ']') {
        e.preventDefault();
        setRightPanelOpen((v) => !v);
        return;
      }
      if (e.altKey && e.key === '/') {
        e.preventDefault();
        setRightTab('ask');
        setRightPanelOpen(true);
        setAiFocusTick((t) => t + 1);
        return;
      }
      // Undo (Ctrl+Z) & Redo (Ctrl+Shift+Z / Ctrl+Y) — works anywhere outside text typing
      if (mod && !e.altKey && isZKey) {
        if (inTextInput) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && !e.altKey && isYKey) {
        if (inTextInput) return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if (inEditable) return;

      // Shortcuts help modal (?)
      if (e.key === '?' && !mod && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (editingElementId) {
          setEditingElementId(null);
        } else if (selectedElementId) {
          setSelectedElementId(null);
        }
        return;
      }

      if (shortcutsOpen) return;

      // Slide navigation: PageDown/PageUp, Alt+Arrows (always), and plain Arrows / Home / End when no element is selected
      if (
        e.key === 'PageDown' ||
        (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowRight')) ||
        (!selectedElementId && !mod && !e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowRight'))
      ) {
        e.preventDefault();
        if (activeSlideIndex < slides.length - 1) {
          setActiveSlideId(slides[activeSlideIndex + 1].id);
          setSelectedElementId(null);
        }
        return;
      }
      if (
        e.key === 'PageUp' ||
        (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowLeft')) ||
        (!selectedElementId && !mod && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowLeft'))
      ) {
        e.preventDefault();
        if (activeSlideIndex > 0) {
          setActiveSlideId(slides[activeSlideIndex - 1].id);
          setSelectedElementId(null);
        }
        return;
      }
      if (!selectedElementId && !mod && !e.altKey && e.key === 'Home' && slides.length > 0) {
        e.preventDefault();
        setActiveSlideId(slides[0].id);
        return;
      }
      if (!selectedElementId && !mod && !e.altKey && e.key === 'End' && slides.length > 0) {
        e.preventDefault();
        setActiveSlideId(slides[slides.length - 1].id);
        return;
      }

      // Duplicate current slide (Ctrl+Shift+D)
      if (mod && e.shiftKey && keyLower === 'd' && activeSlide?.id) {
        e.preventDefault();
        const copy = JSON.parse(JSON.stringify(activeSlide));
        copy.id = uid('slide');
        copy.elements = (copy.elements || []).map((el) => ({ ...el, id: uid('el') }));
        commitPresentation((draft) => {
          draft.slides.splice(activeSlideIndex + 1, 0, copy);
          return draft;
        });
        setActiveSlideId(copy.id);
        setSelectedElementId(null);
        showToast('Slide duplicated.');
        return;
      }

      // Canvas Zoom: Ctrl+= / Ctrl+- / Ctrl+0
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoomCommand((z) => ({ type: 'in', tick: z.tick + 1 }));
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setZoomCommand((z) => ({ type: 'out', tick: z.tick + 1 }));
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setZoomCommand((z) => ({ type: 'fit', tick: z.tick + 1 }));
        return;
      }

      // Tab / Shift+Tab: cycle elements on current slide
      if (e.key === 'Tab' && !mod && !e.altKey && (activeSlide?.elements || []).length > 0) {
        e.preventDefault();
        const els = activeSlide.elements;
        const curIdx = els.findIndex((x) => x.id === selectedElementId);
        const nextIdx = e.shiftKey
          ? curIdx <= 0
            ? els.length - 1
            : curIdx - 1
          : curIdx < 0 || curIdx >= els.length - 1
          ? 0
          : curIdx + 1;
        setSelectedElementId(els[nextIdx].id);
        return;
      }

      // Text formatting shortcuts: Ctrl+B / Ctrl+I / Ctrl+U
      if (mod && selectedElementId && ['b', 'i', 'u'].includes(keyLower)) {
        const el = (activeSlide?.elements || []).find((x) => x.id === selectedElementId);
        if (el && ['text', 'bullets', 'shape'].includes(el.type)) {
          e.preventDefault();
          const st = el.style || {};
          const patch =
            keyLower === 'b'
              ? { fontWeight: st.fontWeight === 'bold' ? 'normal' : 'bold' }
              : keyLower === 'i'
              ? { fontStyle: st.fontStyle === 'italic' ? 'normal' : 'italic' }
              : { textDecoration: st.textDecoration === 'underline' ? 'none' : 'underline' };
          commitPresentation((draft) => {
            const s = draft.slides.find((x) => x.id === activeSlide?.id);
            if (!s) return draft;
            s.elements = (s.elements || []).map((item) =>
              item.id === selectedElementId
                ? { ...item, style: { ...(item.style || {}), ...patch } }
                : item
            );
            return draft;
          });
        }
        return;
      }

      // Layer ordering: Ctrl+] / Ctrl+[ (with Shift for front/back)
      if (mod && selectedElementId && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        const dir =
          e.key === ']' ? (e.shiftKey ? 'front' : 'up') : e.shiftKey ? 'back' : 'down';
        commitPresentation((draft) => {
          const s = draft.slides.find((x) => x.id === activeSlide?.id);
          if (!s) return draft;
          const zValues = (s.elements || []).map((item) => item.zIndex || 1);
          const maxZ = Math.max(1, ...zValues);
          const minZ = Math.min(1, ...zValues);
          s.elements = s.elements.map((item) => {
            if (item.id !== selectedElementId) return item;
            let z = item.zIndex || 1;
            if (dir === 'front') z = maxZ + 1;
            else if (dir === 'back') z = Math.max(0, minZ - 1);
            else if (dir === 'up') z += 1;
            else z = Math.max(0, z - 1);
            return { ...item, zIndex: z };
          });
          return draft;
        });
        return;
      }

      // Quick insert: T (Text), L (Bullet List), R (Rounded Shape)
      if (!mod && !e.altKey && !e.shiftKey && ['t', 'l', 'r'].includes(keyLower)) {
        e.preventDefault();
        const type = keyLower === 't' ? 'text' : keyLower === 'l' ? 'bullets' : 'shape';
        const maxZ = Math.max(0, ...(activeSlide?.elements || []).map((item) => item.zIndex || 1));
        const newEl = createElementTemplate(type, presentationRef.current.theme, dims, maxZ);
        commitPresentation((draft) => {
          const s = draft.slides.find((x) => x.id === activeSlide?.id);
          if (s) s.elements.push(newEl);
          return draft;
        });
        setSelectedElementId(newEl.id);
        if (type === 'text' || type === 'bullets') setEditingElementId(newEl.id);
        return;
      }

      if (e.key === 'Enter' && selectedElementId && !editingElementId) {
        const el = (activeSlide?.elements || []).find((x) => x.id === selectedElementId);
        if (el && ['text', 'bullets', 'shape', 'table'].includes(el.type)) {
          e.preventDefault();
          setEditingElementId(el.id);
        }
        return;
      }

      if (mod && keyLower === 'c' && selectedElementId) {
        const el = (activeSlide?.elements || []).find((x) => x.id === selectedElementId);
        if (el) {
          e.preventDefault();
          setClipboardElement(JSON.parse(JSON.stringify(el)));
          showToast('Element copied.');
        }
        return;
      }

      if (mod && keyLower === 'v' && clipboardElement) {
        e.preventDefault();
        const pasted = JSON.parse(JSON.stringify(clipboardElement));
        pasted.id = uid('el');
        pasted.x = Math.min(dims.width - 40, (pasted.x || 0) + 24);
        pasted.y = Math.min(dims.height - 40, (pasted.y || 0) + 24);
        pasted.zIndex = Math.max(1, ...(activeSlide?.elements || []).map((x) => x.zIndex || 1)) + 1;
        commitPresentation((draft) => {
          const s = draft.slides.find((x) => x.id === activeSlide?.id);
          if (s) s.elements.push(pasted);
          return draft;
        });
        setSelectedElementId(pasted.id);
        return;
      }

      if (mod && keyLower === 'd' && selectedElementId) {
        e.preventDefault();
        const src = (activeSlide?.elements || []).find((x) => x.id === selectedElementId);
        if (src) {
          const copy = JSON.parse(JSON.stringify(src));
          copy.id = uid('el');
          copy.x = Math.min(dims.width - 40, (copy.x || 0) + 22);
          copy.y = Math.min(dims.height - 40, (copy.y || 0) + 22);
          copy.zIndex = Math.max(1, ...(activeSlide?.elements || []).map((x) => x.zIndex || 1)) + 1;
          commitPresentation((draft) => {
            const s = draft.slides.find((x) => x.id === activeSlide?.id);
            if (s) s.elements.push(copy);
            return draft;
          });
          setSelectedElementId(copy.id);
        }
        return;
      }

      if (mod && keyLower === 'm') {
        e.preventDefault();
        const newSlide = createNewSlide('title_content', presentationRef.current.theme, dims);
        commitPresentation((draft) => {
          draft.slides.splice(activeSlideIndex + 1, 0, newSlide);
          return draft;
        });
        setActiveSlideId(newSlide.id);
        setSelectedElementId(null);
        return;
      }

      if (
        selectedElementId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commitPresentation((draft) => {
          const s = draft.slides.find((x) => x.id === activeSlide?.id);
          if (!s) return draft;
          s.elements = (s.elements || []).map((el) =>
            el.id === selectedElementId ? { ...el, x: el.x + dx, y: el.y + dy } : el
          );
          return draft;
        });
        return;
      }

      // Force-delete active slide (Ctrl+Shift+Backspace or Alt+Delete) even if an element is selected
      if (
        (mod && e.shiftKey && e.key === 'Backspace') ||
        (e.altKey && e.key === 'Delete')
      ) {
        if (e.repeat || !activeSlide?.id) return;
        e.preventDefault();
        if (slides.length <= 1) {
          showToast('A presentation must have at least 1 slide.', true);
          return;
        }
        const delId = activeSlide.id;
        const nextSlides = slides.filter((s) => s.id !== delId);
        commitPresentation((draft) => {
          draft.slides = draft.slides.filter((s) => s.id !== delId);
          return draft;
        });
        const fallback = nextSlides[Math.max(0, activeSlideIndex - 1)] || nextSlides[0];
        setActiveSlideId(fallback?.id || '');
        setSelectedElementId(null);
        setEditingElementId(null);
        showToast('Slide deleted. Press Ctrl+Z to undo.');
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !mod && !e.altKey) {
        e.preventDefault();
        if (selectedElementId) {
          commitPresentation((draft) => {
            const s = draft.slides.find((x) => x.id === activeSlide?.id);
            if (s) s.elements = (s.elements || []).filter((el) => el.id !== selectedElementId);
            return draft;
          });
          setSelectedElementId(null);
          setEditingElementId(null);
          return;
        }
        // No element selected -> delete current active slide
        if (e.repeat || !activeSlide?.id) return;
        if (slides.length <= 1) {
          showToast('A presentation must have at least 1 slide.', true);
          return;
        }
        const delId = activeSlide.id;
        const nextSlides = slides.filter((s) => s.id !== delId);
        commitPresentation((draft) => {
          draft.slides = draft.slides.filter((s) => s.id !== delId);
          return draft;
        });
        const fallback = nextSlides[Math.max(0, activeSlideIndex - 1)] || nextSlides[0];
        setActiveSlideId(fallback?.id || '');
        setSelectedElementId(null);
        setEditingElementId(null);
        showToast('Slide deleted. Press Ctrl+Z to undo.');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    slideshowState,
    shortcutsOpen,
    handleSave,
    handleUndo,
    handleRedo,
    selectedElementId,
    editingElementId,
    clipboardElement,
    activeSlide,
    activeSlideIndex,
    slides,
    dims,
    commitPresentation,
    showToast,
  ]);

  // Element mutations
  const handleChangeElement = useCallback(
    (elementId, patch, commitImmediately = true) => {
      const apply = (draft) => {
        const s = draft.slides.find((x) => x.id === activeSlide?.id);
        if (!s) return draft;
        s.elements = (s.elements || []).map((el) =>
          el.id === elementId ? { ...el, ...patch } : el
        );
        const titleEl = s.elements.find((e) => e.role === 'title');
        if (titleEl && titleEl.id === elementId && patch.text !== undefined) {
          s.title = patch.text.trim() || s.title;
        }
        return draft;
      };
      if (commitImmediately) {
        commitPresentation(apply);
      } else {
        updatePresentationLive(apply);
      }
    },
    [activeSlide?.id, commitPresentation, updatePresentationLive]
  );

  const handleInsertElement = (type, options = {}) => {
    const maxZ = Math.max(0, ...(activeSlide?.elements || []).map((e) => e.zIndex || 1));
    const newEl = createElementTemplate(type, presentation.theme, dims, maxZ, options);
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (s) s.elements.push(newEl);
      return draft;
    });
    setSelectedElementId(newEl.id);
    if (type === 'text' || type === 'bullets') {
      setEditingElementId(newEl.id);
    }
    if (type === 'image') {
      imageTargetElIdRef.current = newEl.id;
      imageInputRef.current?.click();
    }
  };

  const handleCopyElement = (elementId) => {
    const src = (activeSlide?.elements || []).find((e) => e.id === elementId);
    if (!src) return;
    setClipboardElement(JSON.parse(JSON.stringify(src)));
    showToast('Element copied. Press Ctrl+V to paste on any slide.');
  };

  const handlePasteElement = () => {
    if (!clipboardElement) return;
    const pasted = JSON.parse(JSON.stringify(clipboardElement));
    pasted.id = uid('el');
    pasted.x = Math.min(dims.width - 40, (pasted.x || 0) + 24);
    pasted.y = Math.min(dims.height - 40, (pasted.y || 0) + 24);
    pasted.zIndex = Math.max(1, ...(activeSlide?.elements || []).map((e) => e.zIndex || 1)) + 1;
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (s) s.elements.push(pasted);
      return draft;
    });
    setSelectedElementId(pasted.id);
  };

  const handleAskAxisAboutElement = (elementId) => {
    setSelectedElementId(elementId);
    setAiScope('element');
    setRightTab('ask');
    setRightPanelOpen(true);
    setAiFocusTick((t) => t + 1);
  };

  const handleDeleteElement = (elementId) => {
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (s) s.elements = (s.elements || []).filter((el) => el.id !== elementId);
      return draft;
    });
    if (selectedElementId === elementId) setSelectedElementId(null);
  };

  const handleDuplicateElement = (elementId) => {
    const src = (activeSlide?.elements || []).find((e) => e.id === elementId);
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = uid('el');
    copy.x = Math.min(dims.width - 40, (copy.x || 0) + 22);
    copy.y = Math.min(dims.height - 40, (copy.y || 0) + 22);
    copy.zIndex = Math.max(1, ...(activeSlide?.elements || []).map((e) => e.zIndex || 1)) + 1;
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (s) s.elements.push(copy);
      return draft;
    });
    setSelectedElementId(copy.id);
  };

  const handleReorderLayer = (elementId, dir) => {
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (!s) return draft;
      const zValues = (s.elements || []).map((e) => e.zIndex || 1);
      const maxZ = Math.max(1, ...zValues);
      const minZ = Math.min(1, ...zValues);
      s.elements = s.elements.map((el) => {
        if (el.id !== elementId) return el;
        let z = el.zIndex || 1;
        if (dir === 'front') z = maxZ + 1;
        else if (dir === 'back') z = Math.max(0, minZ - 1);
        else if (dir === 'up') z += 1;
        else if (dir === 'down') z = Math.max(0, z - 1);
        return { ...el, zIndex: z };
      });
      return draft;
    });
  };

  const handleAlignElement = (elementId, pos) => {
    const el = (activeSlide?.elements || []).find((e) => e.id === elementId);
    if (!el) return;
    const patch = {};
    if (pos === 'left') patch.x = 48;
    if (pos === 'center') patch.x = Math.round((dims.width - el.width) / 2);
    if (pos === 'right') patch.x = Math.round(dims.width - el.width - 48);
    if (pos === 'middle') patch.y = Math.round((dims.height - el.height) / 2);
    handleChangeElement(elementId, patch, true);
  };

  const handleFitOverflow = () => {
    commitPresentation((draft) => {
      const s = draft.slides.find((x) => x.id === activeSlide?.id);
      if (!s) return draft;
      s.elements = (s.elements || []).map((el) => {
        if (el.role === 'accent' && el.x === 0 && el.y === 0) return el;
        const w = Math.min(el.width, dims.width - 24);
        const h = Math.min(el.height, dims.height - 24);
        const x = Math.max(12, Math.min(dims.width - w - 12, el.x));
        const y = Math.max(12, Math.min(dims.height - h - 12, el.y));
        return { ...el, x, y, width: w, height: h };
      });
      return draft;
    });
  };

  // Image file upload -> base64 Data URL
  const triggerElementImageUpload = (elementId) => {
    imageTargetElIdRef.current = elementId;
    imageInputRef.current?.click();
  };

  const handleImageFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = imageTargetElIdRef.current;
    if (!file || !targetId) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WEBP, GIF).', true);
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Image must be 4 MB or smaller.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      commitPresentation((draft) => {
        const s = draft.slides.find((x) => x.id === activeSlide?.id);
        if (!s) return draft;
        s.elements = s.elements.map((el) =>
          el.id === targetId
            ? {
                ...el,
                image: {
                  ...(el.image || {}),
                  src: dataUrl,
                  alt: file.name,
                  caption: file.name,
                  isPlaceholder: false,
                },
              }
            : el
        );
        return draft;
      });
      showToast('Image added to slide.');
    };
    reader.readAsDataURL(file);
  };

  // Slide management
  const handleAddSlide = (layout = 'title_content', insertAfterIndex = activeSlideIndex) => {
    const newSlide = createNewSlide(layout, presentation.theme, dims);
    commitPresentation((draft) => {
      draft.slides.splice(insertAfterIndex + 1, 0, newSlide);
      return draft;
    });
    setActiveSlideId(newSlide.id);
    setSelectedElementId(null);
  };

  const handleDuplicateSlide = (slideId) => {
    const idx = slides.findIndex((s) => s.id === slideId);
    if (idx < 0) return;
    const copy = JSON.parse(JSON.stringify(slides[idx]));
    copy.id = uid('slide');
    copy.elements = (copy.elements || []).map((el) => ({ ...el, id: uid('el') }));
    commitPresentation((draft) => {
      draft.slides.splice(idx + 1, 0, copy);
      return draft;
    });
    setActiveSlideId(copy.id);
    setSelectedElementId(null);
  };

  const handleDeleteSlide = (slideId) => {
    if (slides.length <= 1) return;
    const idx = slides.findIndex((s) => s.id === slideId);
    const nextSlides = slides.filter((s) => s.id !== slideId);
    commitPresentation((draft) => {
      draft.slides = draft.slides.filter((s) => s.id !== slideId);
      return draft;
    });
    if (activeSlideId === slideId) {
      const fallback = nextSlides[Math.max(0, idx - 1)] || nextSlides[0];
      setActiveSlideId(fallback?.id || '');
      setSelectedElementId(null);
    }
  };

  const handleReorderSlides = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    commitPresentation((draft) => {
      const [moved] = draft.slides.splice(fromIdx, 1);
      draft.slides.splice(toIdx, 0, moved);
      return draft;
    });
  };

  // Design controls
  const handleApplyThemeAll = (themeObj) => {
    commitPresentation((draft) => {
      draft.theme = { ...themeObj };
      draft.config = { ...(draft.config || {}), theme: themeObj.id };
      draft.slides = draft.slides.map((s) => applyThemeToSlide(s, themeObj));
      return draft;
    });
    showToast(`Applied "${themeObj.name}" theme to all slides.`);
  };

  const handleApplyThemeCurrentSlide = (themeObj) => {
    commitPresentation((draft) => {
      draft.slides = draft.slides.map((s) =>
        s.id === activeSlide?.id ? applyThemeToSlide(s, themeObj) : s
      );
      return draft;
    });
    showToast(`Applied "${themeObj.name}" styling to Slide ${activeSlideIndex + 1}.`);
  };

  const handleSwitchLayout = (layoutId) => {
    if (!activeSlide) return;
    commitPresentation((draft) => {
      draft.slides = draft.slides.map((s) =>
        s.id === activeSlide.id ? switchSlideLayout(s, layoutId, draft.theme, dims) : s
      );
      return draft;
    });
    setSelectedElementId(null);
  };

  const handleChangeSlideBackground = (color) => {
    commitPresentation((draft) => {
      draft.slides = draft.slides.map((s) =>
        s.id === activeSlide?.id ? { ...s, backgroundColor: color } : s
      );
      return draft;
    });
  };

  const handleChangeAllSlidesBackground = (color) => {
    commitPresentation((draft) => {
      draft.theme = { ...(draft.theme || {}), background: color };
      draft.slides = draft.slides.map((s) => ({ ...s, backgroundColor: color }));
      return draft;
    });
    showToast(`Applied background ${color.toUpperCase()} to all slides.`);
  };

  const handleApplyFontCombo = (combo) => {
    commitPresentation((draft) => {
      draft.theme = {
        ...draft.theme,
        headingFont: combo.headingFont,
        bodyFont: combo.bodyFont,
      };
      draft.slides = draft.slides.map((s) => ({
        ...s,
        elements: (s.elements || []).map((el) => ({
          ...el,
          style: {
            ...(el.style || {}),
            fontFamily: ['title', 'column_title', 'metric'].includes(el.role)
              ? combo.headingFont
              : combo.bodyFont,
          },
        })),
      }));
      return draft;
    });
    showToast(`Updated fonts to ${combo.headingFont} / ${combo.bodyFont}.`);
  };

  const handleApplyColorPalette = (pal) => {
    const mergedTheme = {
      ...(presentation.theme || {}),
      background: pal.background,
      surface: pal.surface,
      primary: pal.primary,
      accent: pal.accent,
      text: pal.text,
    };
    handleApplyThemeAll(mergedTheme);
  };

  // Ask AXIS scoped AI editing
  const handleSendAiInstruction = async (instruction, attachedFiles = []) => {
    setAiBusy(true);
    setPendingMajorEdit(null);
    try {
      let refText = '';
      let sourceNames = [];
      if (attachedFiles.length > 0) {
        const extRes = await extractReferenceFiles(attachedFiles);
        refText = extRes.extractedText || '';
        sourceNames = attachedFiles.map((f) => f.name);
      }

      const res = await requestAIEdit({
        instruction,
        scope: aiScope,
        presentation: presentationRef.current,
        currentSlideId: activeSlide?.id || '',
        selectedSlideIds: aiScope === 'selected_slides' ? selectedSlideIds : [],
        selectedElementId: aiScope === 'element' ? selectedElementId || '' : '',
        referenceText: refText,
        sourceFiles: sourceNames,
      });

      const userEntry = {
        id: uid('msg'),
        role: 'user',
        content: instruction,
        scope: aiScope,
        timestamp: Date.now() / 1000,
      };

      if (res.requiresConfirmation && res.actionType !== 'advice_only') {
        // Store user message in history and wait for human confirmation before mutating
        commitPresentation((draft) => {
          draft.aiHistory = [...(draft.aiHistory || []), userEntry];
          return draft;
        });
        setPendingMajorEdit(res);
        return;
      }

      const applied = res.actionType !== 'advice_only';
      const assistantEntry = {
        id: uid('msg'),
        role: 'assistant',
        content: res.assistantReply,
        summary: res.summaryOfChanges,
        scope: aiScope,
        applied,
        timestamp: Date.now() / 1000,
      };

      if (applied) {
        const { presentation: nextPres, activeSlideId: nextActiveId } = applyAIOperations(
          presentationRef.current,
          res
        );
        nextPres.aiHistory = [...(nextPres.aiHistory || []), userEntry, assistantEntry];
        commitPresentation(nextPres);
        if (nextActiveId) setActiveSlideId(nextActiveId);
        showToast(res.summaryOfChanges || 'Applied AXIS AI update.');
      } else {
        commitPresentation((draft) => {
          draft.aiHistory = [...(draft.aiHistory || []), userEntry, assistantEntry];
          return draft;
        });
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleConfirmMajorEdit = () => {
    if (!pendingMajorEdit) return;
    const { presentation: nextPres, activeSlideId: nextActiveId } = applyAIOperations(
      presentationRef.current,
      pendingMajorEdit
    );
    nextPres.aiHistory = [
      ...(nextPres.aiHistory || []),
      {
        id: uid('msg'),
        role: 'assistant',
        content: pendingMajorEdit.assistantReply,
        summary: pendingMajorEdit.summaryOfChanges,
        scope: pendingMajorEdit.scope,
        applied: true,
        timestamp: Date.now() / 1000,
      },
    ];
    commitPresentation(nextPres);
    if (nextActiveId) setActiveSlideId(nextActiveId);
    setPendingMajorEdit(null);
    showToast('Presentation-wide changes applied. You can Undo anytime.');
  };

  const handleCancelMajorEdit = () => {
    setPendingMajorEdit(null);
    showToast('Cancelled presentation-wide update.');
  };

  // Speaker Notes
  const handleChangeSpeakerNotes = (text) => {
    commitPresentation((draft) => {
      draft.slides = draft.slides.map((s) =>
        s.id === activeSlide?.id ? { ...s, speakerNotes: text } : s
      );
      return draft;
    });
  };

  const handleGenerateNotes = async (mode) => {
    setNotesBusy(true);
    try {
      const targetSlides = mode === 'all' ? slides : activeSlide ? [activeSlide] : [];
      const notesList = await generateSpeakerNotes({
        presentationTitle: presentation.title,
        presentationDescription: presentation.description,
        language: presentation.config?.language || 'English',
        audience: presentation.config?.targetAudience || 'General audience',
        slides: targetSlides,
      });
      const map = new Map(notesList.map((n) => [n.slideId, n.speakerNotes]));
      commitPresentation((draft) => {
        draft.slides = draft.slides.map((s) =>
          map.has(s.id) ? { ...s, speakerNotes: map.get(s.id) } : s
        );
        return draft;
      });
      showToast(
        mode === 'all'
          ? `Generated speaker notes for ${notesList.length} slide(s).`
          : 'Generated speaker notes for this slide.'
      );
    } catch (err) {
      showToast(err.message || 'Could not generate speaker notes.', true);
    } finally {
      setNotesBusy(false);
    }
  };

  // Offscreen exact-dimension slide renderer for PDF & PNG export
  const renderSlideOffscreen = useCallback(
    (slideToRender) =>
      new Promise((resolve) => {
        const host = document.createElement('div');
        host.style.position = 'fixed';
        host.style.left = '-10000px';
        host.style.top = '0';
        host.style.width = `${dims.width}px`;
        host.style.height = `${dims.height}px`;
        host.style.zIndex = '-1';
        host.style.pointerEvents = 'none';
        document.body.appendChild(host);

        const root = createRoot(host);
        const idx = slides.findIndex((s) => s.id === slideToRender.id);
        root.render(
          <SlideRenderer
            slide={slideToRender}
            theme={presentation.theme}
            dimensions={dims}
            scale={1}
            interactive={false}
            slideNumber={idx + 1}
            showSlideNumber={slideToRender.layout !== 'title' && slideToRender.layout !== 'thank_you'}
          />
        );

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const stageNode = host.querySelector('.ps-slide-stage') || host;
            resolve({
              node: stageNode,
              cleanup: () => {
                root.unmount();
                if (host.parentNode) host.parentNode.removeChild(host);
              },
            });
          });
        });
      }),
    [dims, presentation.theme, slides]
  );

  const handleExportPptx = async () => {
    setExportBusy('Exporting PPTX…');
    try {
      await exportPresentationPptx(presentationRef.current);
      showToast('Editable PowerPoint (.pptx) downloaded.');
    } catch (err) {
      showToast(err.message || 'PPTX export failed.', true);
    } finally {
      setExportBusy('');
    }
  };

  const handleExportPdf = async () => {
    setExportBusy('Exporting PDF…');
    try {
      await exportPresentationPdf(
        presentationRef.current,
        renderSlideOffscreen,
        (cur, total) => setExportBusy(`PDF ${cur}/${total}…`)
      );
      showToast('PDF presentation downloaded.');
    } catch (err) {
      showToast(err.message || 'PDF export failed.', true);
    } finally {
      setExportBusy('');
    }
  };

  const handleExportJson = () => {
    exportPresentationJson(presentationRef.current);
    showToast('Presentation JSON downloaded.');
  };

  const handleExportSlidePng = async () => {
    setExportBusy('Exporting PNG…');
    try {
      await exportSingleSlidePng(presentationRef.current, activeSlideIndex, renderSlideOffscreen);
      showToast(`Slide ${activeSlideIndex + 1} image downloaded.`);
    } catch (err) {
      showToast(err.message || 'Slide image export failed.', true);
    } finally {
      setExportBusy('');
    }
  };

  const handleDuplicateDeck = async () => {
    try {
      const saved = await savePresentation(presentationRef.current);
      const dup = await duplicatePresentation(saved.id);
      onPresentationSaved?.(dup);
      showToast(`Duplicated as "${dup.title}".`);
    } catch (err) {
      showToast(err.message || 'Could not duplicate presentation.', true);
    }
  };

  return (
    <div className="presentation-studio-editor">
      <EditorToolbar
        title={presentation.title}
        onChangeTitle={(nextTitle) =>
          commitPresentation((draft) => {
            draft.title = nextTitle;
            return draft;
          })
        }
        saveStatus={saveStatus}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onBack={() => {
          if (saveStatus === 'unsaved') {
            handleSave(true);
          }
          onBack();
        }}
        onPreview={() => setSlideshowState({ fullscreen: false })}
        onFullscreen={() => setSlideshowState({ fullscreen: true })}
        onSave={() => handleSave(false)}
        onExportPptx={handleExportPptx}
        onExportPdf={handleExportPdf}
        onExportJson={handleExportJson}
        onExportSlidePng={handleExportSlidePng}
        onDuplicateDeck={handleDuplicateDeck}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        exportBusy={exportBusy}
        leftPanelOpen={leftPanelOpen}
        setLeftPanelOpen={setLeftPanelOpen}
        rightPanelOpen={rightPanelOpen}
        setRightPanelOpen={setRightPanelOpen}
      />

      <div className="ps-editor-body">
        <SlideNavPanel
          slides={slides}
          theme={presentation.theme}
          dimensions={dims}
          activeSlideId={activeSlide?.id}
          onSelectSlide={(id) => {
            setActiveSlideId(id);
            setSelectedElementId(null);
            setEditingElementId(null);
          }}
          onAddSlide={handleAddSlide}
          onDuplicateSlide={handleDuplicateSlide}
          onDeleteSlide={handleDeleteSlide}
          onReorderSlides={handleReorderSlides}
          width={leftPanelWidth}
          setWidth={setLeftPanelWidth}
          open={leftPanelOpen}
          onCloseMobile={() => setLeftPanelOpen(false)}
        />

        <SlideCanvas
          slide={activeSlide}
          slideIndex={activeSlideIndex}
          totalSlides={slides.length}
          theme={presentation.theme}
          dimensions={dims}
          selectedElementId={selectedElementId}
          editingElementId={editingElementId}
          onChangeEditingId={setEditingElementId}
          onSelectElement={(id) => {
            setSelectedElementId(id);
          }}
          onChangeElement={handleChangeElement}
          onCommitElementChange={commitLiveUpdate}
          onInsertElement={handleInsertElement}
          onDeleteElement={handleDeleteElement}
          onDuplicateElement={handleDuplicateElement}
          onCopyElement={handleCopyElement}
          onPasteElement={handlePasteElement}
          hasClipboardElement={Boolean(clipboardElement)}
          onReorderLayer={handleReorderLayer}
          onAlignElement={handleAlignElement}
          onSwitchLayout={handleSwitchLayout}
          onChangeSlideBackground={handleChangeSlideBackground}
          onFitOverflow={handleFitOverflow}
          onUploadElementImage={triggerElementImageUpload}
          onAskAxisAboutElement={handleAskAxisAboutElement}
          onOpenPropertiesTab={() => {
            setRightTab('properties');
            setRightPanelOpen(true);
          }}
          onChangeSpeakerNotes={handleChangeSpeakerNotes}
          onAddSlide={handleAddSlide}
          zoomCommand={zoomCommand}
        />

        <RightAssistantPanel
          activeTab={rightTab}
          setActiveTab={setRightTab}
          open={rightPanelOpen}
          onCloseMobile={() => setRightPanelOpen(false)}
          presentation={presentation}
          activeSlide={activeSlide}
          selectedElement={selectedElement}
          aiHistory={presentation.aiHistory || []}
          aiBusy={aiBusy}
          aiScope={aiScope}
          setAiScope={setAiScope}
          aiFocusTick={aiFocusTick}
          selectedSlideIds={selectedSlideIds}
          setSelectedSlideIds={setSelectedSlideIds}
          pendingMajorEdit={pendingMajorEdit}
          onSendAiInstruction={handleSendAiInstruction}
          onConfirmMajorEdit={handleConfirmMajorEdit}
          onCancelMajorEdit={handleCancelMajorEdit}
          onUndo={handleUndo}
          canUndo={past.length > 0}
          onApplyThemeAll={handleApplyThemeAll}
          onApplyThemeCurrentSlide={handleApplyThemeCurrentSlide}
          onSwitchLayout={handleSwitchLayout}
          onChangeSlideBackground={handleChangeSlideBackground}
          onChangeAllSlidesBackground={handleChangeAllSlidesBackground}
          onApplyFontCombo={handleApplyFontCombo}
          onApplyColorPalette={handleApplyColorPalette}
          onChangeElement={handleChangeElement}
          onReorderLayer={handleReorderLayer}
          onAlignElement={handleAlignElement}
          onDeleteElement={handleDeleteElement}
          onUploadElementImage={triggerElementImageUpload}
          onChangeSpeakerNotes={handleChangeSpeakerNotes}
          onGenerateNotes={handleGenerateNotes}
          notesBusy={notesBusy}
        />
      </div>

      {/* Hidden image upload input */}
      <input
        ref={imageInputRef}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleImageFileSelected}
      />

      {slideshowState && (
        <SlideshowModal
          presentation={presentation}
          startIndex={activeSlideIndex}
          fullscreen={slideshowState.fullscreen}
          onClose={() => setSlideshowState(null)}
        />
      )}

      {shortcutsOpen && (
        <KeyboardShortcutsModal
          mode="studio"
          onClose={() => setShortcutsOpen(false)}
        />
      )}

      {toast && (
        <div
          className={`ps-toast ${toast.isError ? 'is-error' : ''}`}
          role={toast.isError ? 'alert' : 'status'}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

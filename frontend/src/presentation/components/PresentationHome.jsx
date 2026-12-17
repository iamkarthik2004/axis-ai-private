import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutGrid,
  LayoutTemplate,
  Mic,
  Paperclip,
  Pencil,
  Presentation,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALLOWED_REF_EXTENSIONS,
  DETAIL_LEVELS,
  EXAMPLE_PROMPTS,
  HOME_TEMPLATES,
  LANGUAGES,
  PRESENTATION_THEMES,
  PRESENTATION_TYPES,
  SLIDE_COUNT_OPTIONS,
  isSupportedRefFile,
} from '../constants';
import HeroIllustration from './HeroIllustration';
import KeyboardShortcutsModal from './KeyboardShortcutsModal';
import SlideRenderer from './SlideRenderer';
import TemplatePreviewArt from './TemplatePreviewArt';

const AUDIENCE_PRESETS = [
  'General audience',
  'Executive leadership',
  'Clients & stakeholders',
  'Students & faculty',
  'Technical team',
  'Researchers',
];

function formatRelativeDate(ts) {
  if (!ts) return 'Just now';
  const date = new Date(ts * 1000);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function PresentationHome({
  prompt,
  setPrompt,
  files,
  setFiles,
  config,
  setConfig,
  explicitFields,
  markExplicit,
  recentPresentations,
  recentLoading,
  error,
  setError,
  onGenerate,
  onCreateBlank,
  onStartTemplateSelfEdit,
  onOpenPresentation,
  onRenamePresentation,
  onDuplicatePresentation,
  onDeletePresentation,
  onBulkDeletePresentations,
  recoveryDraft,
  onRecoverDraft,
  onDismissRecovery,
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [activeLibraryTab, setActiveLibraryTab] = useState('templates'); // 'templates' | 'recent'
  const [listening, setListening] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [creatingBlank, setCreatingBlank] = useState(false);
  const [promptKeyboardFocus, setPromptKeyboardFocus] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Custom self-choice inline inputs for Slides, Type, and Audience
  const [customSlidesMode, setCustomSlidesMode] = useState(false);
  const [customTypeMode, setCustomTypeMode] = useState(false);
  const [customAudienceMode, setCustomAudienceMode] = useState(false);

  // Multi-select & bulk delete state for Recent Presentations
  const [selectMode, setSelectMode] = useState(false);
  const [selectedRecentIds, setSelectedRecentIds] = useState([]);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const pointerFocusRef = useRef(false);
  const lastSelectedIndexRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 210)}px`;
    }
  }, [prompt]);

  // Keep selectedRecentIds in sync if recent list changes
  useEffect(() => {
    const validIds = new Set(recentPresentations.map((item) => item.id));
    setSelectedRecentIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    if (recentPresentations.length === 0) {
      setSelectMode(false);
      lastSelectedIndexRef.current = null;
    }
  }, [recentPresentations]);

  // Presentation AI Home keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const inEditable = tag === 'input' || tag === 'textarea' || tag === 'select';
      const mod = e.metaKey || e.ctrlKey;
      const keyLower = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          e.preventDefault();
          setShortcutsOpen(false);
        } else if (bulkDeleteConfirm) {
          e.preventDefault();
          if (!bulkDeleting) setBulkDeleteConfirm(false);
        } else if (deleteConfirm) {
          e.preventDefault();
          setDeleteConfirm(null);
        } else if (selectMode || selectedRecentIds.length > 0) {
          e.preventDefault();
          setSelectMode(false);
          setSelectedRecentIds([]);
          lastSelectedIndexRef.current = null;
        } else if (inEditable) {
          document.activeElement?.blur();
        } else if (advancedOpen) {
          setAdvancedOpen(false);
        }
        return;
      }

      if (e.altKey && !mod) {
        if (keyLower === 'n') {
          e.preventDefault();
          if (!creatingBlank) {
            setCreatingBlank(true);
            Promise.resolve(onCreateBlank()).finally(() => setCreatingBlank(false));
          }
          return;
        }
        if (e.key === '1') {
          e.preventDefault();
          setActiveLibraryTab('templates');
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          setActiveLibraryTab('recent');
          return;
        }
        if (keyLower === 'a') {
          e.preventDefault();
          setAdvancedOpen((v) => !v);
          return;
        }
      }

      if (inEditable || mod || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        pointerFocusRef.current = true;
        textareaRef.current?.focus();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsOpen,
    bulkDeleteConfirm,
    bulkDeleting,
    deleteConfirm,
    selectMode,
    selectedRecentIds.length,
    advancedOpen,
    creatingBlank,
    onCreateBlank,
  ]);

  const updateConfigField = (field, value) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
    markExplicit(field);
  };

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    const valid = picked.filter(isSupportedRefFile);
    const rejected = picked.length - valid.length;
    if (valid.length) {
      setFiles((prev) => [...prev, ...valid].slice(0, 5));
      setError('');
    }
    if (rejected > 0) {
      setError(`Skipped ${rejected} unsupported file(s). Supported: ${ALLOWED_REF_EXTENSIONS.join(', ')}.`);
    }
  };

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      setError('Speech recognition is unavailable in this browser. Try Chrome or Edge.');
      return;
    }
    const rec = new Speech();
    recognitionRef.current = rec;
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    rec.onerror = (ev) => {
      setError(`Voice input error: ${ev.error}`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    try {
      rec.start();
    } catch (err) {
      setError(err.message || 'Could not start voice recognition.');
      setListening(false);
    }
  };

  const applyTemplate = (tpl) => {
    setCustomSlidesMode(false);
    setCustomTypeMode(false);
    setConfig((prev) => ({
      ...prev,
      presentationType: tpl.type,
      theme: tpl.theme,
      slideCount: tpl.slideCount,
      templateId: tpl.id,
    }));
    markExplicit('presentationType');
    markExplicit('theme');
    markExplicit('slideCount');
    if (!prompt.trim()) {
      setPrompt(tpl.prompt);
    }
    pointerFocusRef.current = true;
    textareaRef.current?.focus();
  };

  const submitBlank = async () => {
    setCreatingBlank(true);
    try {
      await onCreateBlank();
    } finally {
      setCreatingBlank(false);
    }
  };

  const commitRename = async (id) => {
    if (renameText.trim()) {
      await onRenamePresentation(id, renameText.trim());
    }
    setRenamingId(null);
    setRenameText('');
  };

  const audienceOptions =
    config.targetAudience && !AUDIENCE_PRESETS.includes(config.targetAudience)
      ? [config.targetAudience, ...AUDIENCE_PRESETS]
      : AUDIENCE_PRESETS;

  const presetSlideValues = SLIDE_COUNT_OPTIONS.map((o) => o.value);
  const isCustomSlideValue =
    customSlidesMode ||
    (config.slideCount && !presetSlideValues.includes(String(config.slideCount)));

  const isCustomTypeValue =
    customTypeMode ||
    (Boolean(config.presentationType) && !PRESENTATION_TYPES.includes(config.presentationType));

  const isCustomAudienceValue =
    customAudienceMode ||
    (Boolean(config.targetAudience) && !AUDIENCE_PRESETS.includes(config.targetAudience));

  const isSelectActive = selectMode || selectedRecentIds.length > 0;
  const allRecentSelected =
    recentPresentations.length > 0 && selectedRecentIds.length === recentPresentations.length;

  const toggleRecentSelect = (id, idx, event) => {
    if (event?.shiftKey && lastSelectedIndexRef.current !== null) {
      const start = Math.min(lastSelectedIndexRef.current, idx);
      const end = Math.max(lastSelectedIndexRef.current, idx);
      const rangeIds = recentPresentations.slice(start, end + 1).map((r) => r.id);
      setSelectedRecentIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
    } else {
      setSelectedRecentIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      );
    }
    lastSelectedIndexRef.current = idx;
  };

  const toggleSelectAllRecent = () => {
    if (allRecentSelected) {
      setSelectedRecentIds([]);
    } else {
      setSelectedRecentIds(recentPresentations.map((r) => r.id));
    }
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedRecentIds([]);
    lastSelectedIndexRef.current = null;
  };

  const confirmBulkDelete = async () => {
    if (!selectedRecentIds.length || bulkDeleting) return;
    setBulkDeleting(true);
    try {
      if (onBulkDeletePresentations) {
        await onBulkDeletePresentations(selectedRecentIds);
      } else {
        for (const id of selectedRecentIds) {
          await onDeletePresentation(id);
        }
      }
      setBulkDeleteConfirm(false);
      exitSelectMode();
    } finally {
      setBulkDeleting(false);
    }
  };

  const selectedRecentPreviewTitles = recentPresentations
    .filter((item) => selectedRecentIds.includes(item.id))
    .map((item) => item.title);

  return (
    <div className="presentation-home">
      {/* Unsaved draft recovery banner */}
      {recoveryDraft && (
        <div className="ps-recovery-banner" role="status">
          <div className="ps-recovery-copy">
            <RotateCcw size={16} />
            <div>
              <strong>Unsaved presentation changes available</strong>
              <span>
                Local draft for &ldquo;{recoveryDraft.title}&rdquo; from{' '}
                {new Date(recoveryDraft.savedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                .
              </span>
            </div>
          </div>
          <div className="ps-recovery-actions">
            <button type="button" className="ps-btn-secondary" onClick={onDismissRecovery}>
              Dismiss
            </button>
            <button type="button" className="ps-btn-primary" onClick={onRecoverDraft}>
              Recover draft
            </button>
          </div>
        </div>
      )}

      {/* Full-Width Two-Column Premium Hero Section */}
      <header className="ph-hero">
        {/* Flowing organic mint-green background waves spanning full hero width */}
        <div className="ph-bg-waves" aria-hidden="true">
          <svg viewBox="0 0 1600 320" preserveAspectRatio="none" className="ph-bg-wave-svg">
            <defs>
              <linearGradient id="phBgSoft1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E6F5EC" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#D4EDE0" stopOpacity="0.58" />
                <stop offset="100%" stopColor="#EBF8F0" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="phBgSoft2" x1="1" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#BEE2CE" stopOpacity="0.55" />
                <stop offset="65%" stopColor="#E6F5EC" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 0 L1600 0 L1600 220 C1340 290, 1080 170, 780 235 C510 294, 240 250, 0 198 Z"
              fill="url(#phBgSoft1)"
            />
            <path
              d="M560 0 L1600 0 L1600 295 C1360 325, 1130 235, 900 268 C725 294, 620 155, 560 0 Z"
              fill="url(#phBgSoft2)"
            />
          </svg>
        </div>

        <div className="ph-hero-left">
          {/* YOUR WORKSPACE pill */}
          <div className="ph-workspace-pill">
            <svg className="ph-pill-spark" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 1L9.7 6.3L15 8L9.7 9.7L8 15L6.3 9.7L1 8L6.3 6.3L8 1Z"
                fill="currentColor"
              />
            </svg>
            <span>YOUR WORKSPACE</span>
          </div>

          {/* Premium Italic Display Heading (NO subtitle/description underneath) */}
          <h1 className="ph-hero-title">
            <span className="ph-title-dark">Presentation</span>{' '}
            <span className="ph-title-ai-wrap">
              <span className="ph-title-ai">AI</span>
              {/* Subtle curved green underline beneath AI */}
              <svg
                className="ph-ai-underline"
                viewBox="0 0 88 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 10.5C24 3.5 58 2.5 85 7.5"
                  stroke="#08783E"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
              {/* Two decorative sparkles near upper-right of AI */}
              <svg
                className="ph-title-spark ph-title-spark-lg"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill="#08783E"
                />
              </svg>
              <svg
                className="ph-title-spark ph-title-spark-sm"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                  fill="#5CA880"
                />
              </svg>
            </span>
          </h1>

          {/* Compact Informational Feature Indicators */}
          <div className="ph-feature-pills" role="list" aria-label="Presentation AI capabilities">
            <div className="ph-feature-pill" role="listitem">
              <Sparkles size={14} strokeWidth={2} />
              <span>AI-powered slide generation</span>
            </div>
            <div className="ph-feature-pill" role="listitem">
              <LayoutTemplate size={14} strokeWidth={2} />
              <span>Multiple professional templates</span>
            </div>
            <div className="ph-feature-pill" role="listitem">
              <FileDown size={14} strokeWidth={2} />
              <span>Editable &amp; exportable (PPTX, PDF)</span>
            </div>
          </div>
        </div>

        <div className="ph-hero-right">
          <HeroIllustration />
        </div>
      </header>

      {/* Main Ask AXIS Prompt Composer */}
      <section className="ph-composer-card" aria-label="Presentation prompt composer">
        <div className="ph-composer-head">
          <div className="ph-composer-brand-group">
            <span className="ph-ask-pill">
              <Sparkles size={14} />
              <span>Ask AXIS</span>
            </span>
            <span className="ph-composer-instruction">
              Create a presentation from a topic, document or your own instructions.
            </span>
          </div>

          <button
            type="button"
            className="ph-blank-btn"
            onClick={submitBlank}
            disabled={creatingBlank}
          >
            <FilePlus2 size={15} />
            <span>{creatingBlank ? 'Opening Studio…' : 'Create Blank Presentation'}</span>
          </button>
        </div>

        {/* Clean Prompt Input Box */}
        <div
          className={`ph-input-box ${promptKeyboardFocus ? 'is-keyboard-focus' : ''}`}
          onPointerDown={(e) => {
            pointerFocusRef.current = true;
            setPromptKeyboardFocus(false);
            if (e.target !== textareaRef.current) {
              textareaRef.current?.focus();
            }
          }}
        >
          <textarea
            ref={textareaRef}
            className="ph-prompt-textarea"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onFocus={() => {
              if (pointerFocusRef.current) {
                pointerFocusRef.current = false;
                setPromptKeyboardFocus(false);
              } else {
                setPromptKeyboardFocus(true);
              }
            }}
            onBlur={() => {
              pointerFocusRef.current = false;
              setPromptKeyboardFocus(false);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                onGenerate();
              }
            }}
            placeholder="Describe your topic, goals, key sections, audience, or how to transform your attached files into slides..."
            aria-label="Presentation prompt"
          />
          <div className="ph-input-meta">
            <span>{prompt.length.toLocaleString()} characters</span>
          </div>
        </div>

        {files.length > 0 && (
          <div className="ps-attachment-list ph-attachments">
            {files.map((file, idx) => (
              <div className="ps-attachment-chip" key={`${file.name}-${idx}`}>
                <FileText size={13} />
                <span>{file.name}</span>
                <small>{(file.size / 1024).toFixed(0)} KB</small>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Refined Configuration Dropdowns Row — Normal & Custom Self-Choice */}
        <div className="ph-config-row">
          {/* Slides: Normal (Auto) | Presets | Custom Count */}
          {isCustomSlideValue ? (
            <div className="ph-custom-inline-pill" title="Enter any slide count from 3 to 20">
              <label htmlFor="ps-cfg-slides-custom">Slides</label>
              <input
                id="ps-cfg-slides-custom"
                type="number"
                min={3}
                max={20}
                className="is-number"
                value={config.slideCount === 'auto' ? '' : config.slideCount}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    updateConfigField('slideCount', '');
                    return;
                  }
                  const clamped = Math.max(1, Math.min(20, Number(raw) || 1));
                  updateConfigField('slideCount', String(clamped));
                }}
                onBlur={() => {
                  const num = Number(config.slideCount);
                  if (!num || num < 3) {
                    updateConfigField('slideCount', 'auto');
                    setCustomSlidesMode(false);
                  }
                }}
                placeholder="3–20"
                autoFocus
              />
              <button
                type="button"
                className="ph-custom-clear-btn"
                title="Reset to Normal (Auto)"
                aria-label="Reset slide count to Normal (Auto)"
                onClick={() => {
                  setCustomSlidesMode(false);
                  updateConfigField('slideCount', 'auto');
                }}
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="ph-select-pill">
              <label htmlFor="ps-cfg-slides">Slides</label>
              <select
                id="ps-cfg-slides"
                value={config.slideCount}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomSlidesMode(true);
                    updateConfigField('slideCount', '7');
                  } else {
                    updateConfigField('slideCount', e.target.value);
                  }
                }}
              >
                {SLIDE_COUNT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value="__custom__">Custom slides…</option>
              </select>
              <ChevronDown size={13} className="ph-select-chevron" aria-hidden="true" />
            </div>
          )}

          {/* Type: Normal (Any) | Presets | Custom Type */}
          {isCustomTypeValue ? (
            <div className="ph-custom-inline-pill" title="Enter any custom presentation type">
              <label htmlFor="ps-cfg-type-custom">Type</label>
              <input
                id="ps-cfg-type-custom"
                type="text"
                value={config.presentationType}
                onChange={(e) => updateConfigField('presentationType', e.target.value)}
                placeholder="Any type (e.g. Workshop)…"
                autoFocus
              />
              <button
                type="button"
                className="ph-custom-clear-btn"
                title="Reset to Normal (Any)"
                aria-label="Reset presentation type to Normal"
                onClick={() => {
                  setCustomTypeMode(false);
                  updateConfigField('presentationType', '');
                }}
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="ph-select-pill">
              <label htmlFor="ps-cfg-type">Type</label>
              <select
                id="ps-cfg-type"
                value={config.presentationType}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomTypeMode(true);
                    updateConfigField('presentationType', '');
                  } else {
                    updateConfigField('presentationType', e.target.value);
                  }
                }}
              >
                <option value="">Normal (Any)</option>
                {PRESENTATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="__custom__">Custom type…</option>
              </select>
              <ChevronDown size={13} className="ph-select-chevron" aria-hidden="true" />
            </div>
          )}

          {/* Audience: Normal (General) | Presets | Custom Audience */}
          {isCustomAudienceValue ? (
            <div className="ph-custom-inline-pill" title="Enter any target audience">
              <label htmlFor="ps-cfg-audience-custom">Audience</label>
              <input
                id="ps-cfg-audience-custom"
                type="text"
                value={config.targetAudience}
                onChange={(e) => updateConfigField('targetAudience', e.target.value)}
                placeholder="Any audience…"
                autoFocus
              />
              <button
                type="button"
                className="ph-custom-clear-btn"
                title="Reset to Normal (General)"
                aria-label="Reset audience to Normal"
                onClick={() => {
                  setCustomAudienceMode(false);
                  updateConfigField('targetAudience', '');
                }}
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="ph-select-pill">
              <label htmlFor="ps-cfg-audience-quick">Audience</label>
              <select
                id="ps-cfg-audience-quick"
                value={config.targetAudience}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomAudienceMode(true);
                    updateConfigField('targetAudience', '');
                  } else {
                    updateConfigField('targetAudience', e.target.value);
                  }
                }}
              >
                <option value="">Normal (General)</option>
                {audienceOptions.map((aud) => (
                  <option key={aud} value={aud}>
                    {aud}
                  </option>
                ))}
                <option value="__custom__">Custom audience…</option>
              </select>
              <ChevronDown size={13} className="ph-select-chevron" aria-hidden="true" />
            </div>
          )}

          {/* Theme: Normal (Plain White) | Custom Theme & Background | Curated Themes */}
          <div className="ph-select-pill">
            <label htmlFor="ps-cfg-theme">Theme</label>
            <select
              id="ps-cfg-theme"
              value={config.theme === 'normal' ? '' : config.theme}
              onChange={(e) => updateConfigField('theme', e.target.value)}
            >
              <option value="">Normal (Plain White)</option>
              <option value="custom">Custom theme &amp; color…</option>
              {PRESENTATION_THEMES.filter((t) => t.id !== 'normal').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown size={13} className="ph-select-chevron" aria-hidden="true" />
          </div>

          {config.theme === 'custom' && (
            <>
              <label className="ph-bg-color-pill" title="Pick any slide background color">
                <span>Bg</span>
                <input
                  type="color"
                  aria-label="Custom presentation background color"
                  value={config.customBackground || '#FFFFFF'}
                  onChange={(e) => updateConfigField('customBackground', e.target.value)}
                />
                <code>{(config.customBackground || '#FFFFFF').toUpperCase()}</code>
              </label>

              <div className="ph-custom-inline-pill" title="Optional custom theme or visual style">
                <label htmlFor="ps-cfg-theme-style">Style</label>
                <input
                  id="ps-cfg-theme-style"
                  type="text"
                  value={config.customThemeStyle || ''}
                  onChange={(e) => updateConfigField('customThemeStyle', e.target.value)}
                  placeholder="Optional style (e.g. Minimal pastel)…"
                />
                {config.customThemeStyle && (
                  <button
                    type="button"
                    className="ph-custom-clear-btn"
                    title="Clear custom style"
                    aria-label="Clear custom theme style"
                    onClick={() => updateConfigField('customThemeStyle', '')}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </>
          )}

          {/* Aspect: 16:9 Normal | 4:3 Standard */}
          <div className="ph-select-pill">
            <label htmlFor="ps-cfg-ratio">Aspect</label>
            <select
              id="ps-cfg-ratio"
              value={config.aspectRatio}
              onChange={(e) => updateConfigField('aspectRatio', e.target.value)}
            >
              <option value="16:9">16:9 (Normal)</option>
              <option value="4:3">4:3 (Standard)</option>
            </select>
            <ChevronDown size={13} className="ph-select-chevron" aria-hidden="true" />
          </div>

          <button
            type="button"
            className={`ph-advanced-btn ${advancedOpen ? 'is-open' : ''}`}
            onClick={() => setAdvancedOpen((v) => !v)}
            aria-expanded={advancedOpen}
          >
            <SlidersHorizontal size={13} />
            <span>Advanced options</span>
            {advancedOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>

        {/* Collapsible Advanced Configuration Drawer */}
        {advancedOpen && (
          <div className="ps-advanced-drawer ph-advanced-drawer">
            <div className="ps-advanced-grid">
              <div className="ps-field">
                <label htmlFor="ps-cfg-audience">Custom target audience</label>
                <input
                  id="ps-cfg-audience"
                  type="text"
                  value={config.targetAudience}
                  onChange={(e) => updateConfigField('targetAudience', e.target.value)}
                  placeholder="e.g. Board members, college students..."
                />
              </div>

              <div className="ps-field">
                <label htmlFor="ps-cfg-language">Presentation language</label>
                <select
                  id="ps-cfg-language"
                  value={config.language}
                  onChange={(e) => updateConfigField('language', e.target.value)}
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ps-field">
                <label htmlFor="ps-cfg-detail">Content detail level</label>
                <select
                  id="ps-cfg-detail"
                  value={config.detailLevel}
                  onChange={(e) => updateConfigField('detailLevel', e.target.value)}
                >
                  {DETAIL_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ps-toggle-row">
              <label className="ps-checkbox">
                <input
                  type="checkbox"
                  checked={config.includeCharts}
                  onChange={(e) => updateConfigField('includeCharts', e.target.checked)}
                />
                <span>Include charts (when numerical data is available)</span>
              </label>

              <label className="ps-checkbox">
                <input
                  type="checkbox"
                  checked={config.includeSpeakerNotes}
                  onChange={(e) => updateConfigField('includeSpeakerNotes', e.target.checked)}
                />
                <span>Include speaker notes</span>
              </label>

              <label className="ps-checkbox">
                <input
                  type="checkbox"
                  checked={config.includeVisualSuggestions}
                  onChange={(e) => updateConfigField('includeVisualSuggestions', e.target.checked)}
                />
                <span>Include visual suggestions</span>
              </label>
            </div>
            <p className="ps-precedence-note">
              Explicitly selected options take precedence over conflicting details inferred from your prompt.
            </p>
          </div>
        )}

        {/* Composer Bottom Toolbar */}
        <div className="ph-composer-toolbar">
          <div className="ph-composer-tools">
            <button
              type="button"
              className="ph-tool-btn"
              onClick={() => fileInputRef.current?.click()}
              title="Attach reference documents (PDF, DOCX, PPTX, TXT, MD, CSV, XLSX)"
            >
              <Paperclip size={15} />
              <span>Attach reference</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept=".pdf,.docx,.pptx,.txt,.md,.csv,.xlsx"
              onChange={handleFilePick}
            />

            <button
              type="button"
              className={`ph-tool-btn ${listening ? 'is-listening' : ''}`}
              onClick={toggleVoice}
            >
              <Mic size={15} />
              <span>{listening ? 'Stop voice' : 'Voice'}</span>
            </button>

            <span className="ph-tool-meta">
              {explicitFields.length > 0
                ? `${explicitFields.length} custom option(s) active`
                : 'PDF, DOCX, PPTX, CSV, XLSX, TXT'}
            </span>
          </div>

          <button
            type="button"
            className="ph-generate-btn"
            disabled={!prompt.trim() && files.length === 0}
            onClick={onGenerate}
          >
            <Sparkles size={15} />
            <span>Generate Presentation</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {error && (
        <div className="ps-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Example Prompts Strip */}
      <div className="ph-examples-row">
        <span className="ph-kicker-label">TRY ASKING</span>
        <div className="ph-examples-list">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              type="button"
              key={example}
              className="ph-example-chip"
              onClick={() => {
                setPrompt(example);
                pointerFocusRef.current = true;
                textareaRef.current?.focus();
              }}
            >
              <span>{example}</span>
              <ArrowRight size={12} />
            </button>
          ))}
        </div>
      </div>

      {/* Templates & Recent Presentations Tabbed Section */}
      <section className="ph-library-section" aria-label="Presentation templates and recent decks">
        <div className="ph-library-bar">
          <div className="ph-tabs" role="tablist" aria-label="Presentation library">
            <button
              type="button"
              role="tab"
              aria-selected={activeLibraryTab === 'templates'}
              className={`ph-tab-btn ${activeLibraryTab === 'templates' ? 'is-active' : ''}`}
              onClick={() => setActiveLibraryTab('templates')}
            >
              <LayoutGrid size={15} />
              <span>Templates</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeLibraryTab === 'recent'}
              className={`ph-tab-btn ${activeLibraryTab === 'recent' ? 'is-active' : ''}`}
              onClick={() => setActiveLibraryTab('recent')}
            >
              <Clock3 size={15} />
              <span>Recent Presentations</span>
              {recentPresentations.length > 0 && (
                <span className="ph-tab-count">{recentPresentations.length}</span>
              )}
            </button>
          </div>

          {activeLibraryTab === 'templates' ? (
            <span className="ph-library-meta">
              {HOME_TEMPLATES.length} curated themes ready for Self-Edit or AI
            </span>
          ) : (
            <div className="ph-recent-toolbar">
              {recentPresentations.length > 0 && isSelectActive ? (
                <div className="ph-bulk-bar" role="region" aria-label="Bulk selection actions">
                  <button
                    type="button"
                    className="ph-bulk-toggle-btn"
                    onClick={toggleSelectAllRecent}
                  >
                    {allRecentSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                    <span>{allRecentSelected ? 'Deselect all' : 'Select all'}</span>
                  </button>

                  <span className="ph-bulk-count">
                    {selectedRecentIds.length} of {recentPresentations.length} selected
                  </span>

                  <button
                    type="button"
                    className="ph-bulk-delete-btn"
                    disabled={selectedRecentIds.length === 0 || bulkDeleting}
                    onClick={() => setBulkDeleteConfirm(true)}
                  >
                    <Trash2 size={14} />
                    <span>
                      Delete selected
                      {selectedRecentIds.length > 0 ? ` (${selectedRecentIds.length})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="ph-bulk-cancel-btn"
                    onClick={exitSelectMode}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <span className="ph-library-meta">
                    {recentPresentations.length} saved presentation
                    {recentPresentations.length === 1 ? '' : 's'}
                  </span>
                  {recentPresentations.length > 0 && (
                    <button
                      type="button"
                      className="ph-select-mode-btn"
                      onClick={() => setSelectMode(true)}
                      title="Select multiple presentations to delete at once"
                    >
                      <CheckSquare size={14} />
                      <span>Select multiple</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* TAB PANEL 1: Presentation Template Cards */}
        {activeLibraryTab === 'templates' && (
          <div className="ph-template-grid" role="tabpanel">
            {HOME_TEMPLATES.map((tpl) => {
              const isSelected = config.templateId === tpl.id;
              return (
                <article
                  key={tpl.id}
                  className={`ph-template-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="ph-template-preview-frame">
                    <TemplatePreviewArt templateId={tpl.id} />
                    <span className="ph-tpl-badge">{tpl.type}</span>
                  </div>

                  <div className="ph-template-body">
                    <strong>{tpl.name}</strong>
                    <p>{tpl.description}</p>
                  </div>

                  <div className="ph-template-actions">
                    <button
                      type="button"
                      className="ph-tpl-btn is-primary"
                      onClick={() => onStartTemplateSelfEdit(tpl)}
                    >
                      <Pencil size={12} />
                      <span>Self-Edit</span>
                    </button>
                    <button
                      type="button"
                      className="ph-tpl-btn"
                      onClick={() => applyTemplate(tpl)}
                    >
                      <Sparkles size={12} />
                      <span>Use AI Prompt</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* TAB PANEL 2: Recent Presentations */}
        {activeLibraryTab === 'recent' && (
          <div role="tabpanel">
            {recentLoading ? (
              <div className="ps-recent-skeleton">
                <div />
                <div />
                <div />
              </div>
            ) : recentPresentations.length === 0 ? (
              <div className="ps-recent-empty ph-recent-empty">
                <span className="ps-recent-empty-icon">
                  <Presentation size={20} />
                </span>
                <div>
                  <strong>No saved presentations yet</strong>
                </div>
              </div>
            ) : (
              <div className="ps-recent-grid">
                {recentPresentations.map((item, idx) => {
                  const dims = item.dimensions || { width: 960, height: 540 };
                  const thumbScale = 240 / dims.width;
                  const isSelected = selectedRecentIds.includes(item.id);
                  return (
                    <article
                      className={`ps-recent-card ${isSelected ? 'is-selected' : ''} ${isSelectActive ? 'is-select-mode' : ''}`}
                      key={item.id}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`${isSelected ? 'Deselect' : 'Select'} ${item.title}`}
                        title={
                          isSelected
                            ? 'Click to deselect (Shift+Click for range)'
                            : 'Select presentation (Shift+Click for range)'
                        }
                        className={`ps-recent-checkbox ${isSelected ? 'is-checked' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRecentSelect(item.id, idx, e);
                        }}
                      >
                        {isSelected && <Check size={13} strokeWidth={2.75} />}
                      </button>

                      <button
                        type="button"
                        className="ps-recent-thumb-btn"
                        onClick={(e) => {
                          if (isSelectActive) {
                            toggleRecentSelect(item.id, idx, e);
                          } else {
                            onOpenPresentation(item.id);
                          }
                        }}
                        aria-label={isSelectActive ? `Select ${item.title}` : `Open ${item.title}`}
                      >
                        <div className="ps-recent-thumb-frame">
                          {item.coverSlide ? (
                            <SlideRenderer
                              slide={item.coverSlide}
                              theme={item.theme}
                              dimensions={dims}
                              scale={thumbScale}
                              interactive={false}
                            />
                          ) : (
                            <div className="ps-thumb-fallback">
                              <Presentation size={24} />
                            </div>
                          )}
                        </div>
                      </button>

                      <div className="ps-recent-body">
                        {renamingId === item.id ? (
                          <div className="ps-rename-inline">
                            <input
                              autoFocus
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename(item.id);
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              onBlur={() => commitRename(item.id)}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="ps-recent-title"
                            onClick={(e) => {
                              if (isSelectActive) {
                                toggleRecentSelect(item.id, idx, e);
                              } else {
                                onOpenPresentation(item.id);
                              }
                            }}
                            title={item.title}
                          >
                            {item.title}
                          </button>
                        )}

                        <div className="ps-recent-meta">
                          <span>
                            <Clock3 size={12} /> {formatRelativeDate(item.updatedAt)}
                          </span>
                          <span>
                            {item.slideCount} slide{item.slideCount === 1 ? '' : 's'} · {item.aspectRatio}
                          </span>
                        </div>

                        <div className="ps-recent-actions">
                          <button
                            type="button"
                            className="ps-icon-action"
                            title="Open in Studio"
                            onClick={() => onOpenPresentation(item.id)}
                          >
                            <FolderOpen size={14} />
                            Open
                          </button>
                          <button
                            type="button"
                            className="ps-icon-action"
                            title="Rename"
                            onClick={() => {
                              setRenamingId(item.id);
                              setRenameText(item.title);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="ps-icon-action"
                            title="Duplicate"
                            onClick={() => onDuplicatePresentation(item.id)}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="ps-icon-action is-danger"
                            title="Delete"
                            onClick={() => setDeleteConfirm(item)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Delete confirmation dialog */}
      {deleteConfirm && (
        <div
          className="ps-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-del-title"
        >
          <div className="ps-modal-card">
            <h3 id="ps-del-title">Delete presentation?</h3>
            <p>
              Are you sure you want to permanently delete &ldquo;{deleteConfirm.title}&rdquo;? This
              action cannot be undone.
            </p>
            <div className="ps-modal-actions">
              <button
                type="button"
                className="ps-btn-secondary"
                onClick={() => setDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ps-btn-danger"
                onClick={async () => {
                  const id = deleteConfirm.id;
                  setDeleteConfirm(null);
                  await onDeletePresentation(id);
                }}
              >
                Delete presentation
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Bulk delete confirmation dialog */}
      {bulkDeleteConfirm && selectedRecentIds.length > 0 && (
        <div
          className="ps-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-bulk-del-title"
        >
          <div className="ps-modal-card">
            <h3 id="ps-bulk-del-title">
              Delete {selectedRecentIds.length} presentation
              {selectedRecentIds.length === 1 ? '' : 's'}?
            </h3>
            <p>
              Are you sure you want to permanently delete{' '}
              <strong>
                {selectedRecentIds.length} selected presentation
                {selectedRecentIds.length === 1 ? '' : 's'}
              </strong>
              ? This action cannot be undone.
            </p>
            {selectedRecentPreviewTitles.length > 0 && (
              <ul className="ph-bulk-del-list">
                {selectedRecentPreviewTitles.slice(0, 4).map((title, idx) => (
                  <li key={`${title}-${idx}`}>{title}</li>
                ))}
                {selectedRecentPreviewTitles.length > 4 && (
                  <li className="is-more">
                    +{selectedRecentPreviewTitles.length - 4} more presentation
                    {selectedRecentPreviewTitles.length - 4 === 1 ? '' : 's'}
                  </li>
                )}
              </ul>
            )}
            <div className="ps-modal-actions">
              <button
                type="button"
                className="ps-btn-secondary"
                disabled={bulkDeleting}
                onClick={() => setBulkDeleteConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ps-btn-danger"
                disabled={bulkDeleting}
                onClick={confirmBulkDelete}
              >
                {bulkDeleting
                  ? 'Deleting…'
                  : `Delete ${selectedRecentIds.length} presentation${selectedRecentIds.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <KeyboardShortcutsModal mode="home" onClose={() => setShortcutsOpen(false)} />
      )}
    </div>
  );
}

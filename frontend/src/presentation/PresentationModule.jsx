import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  bulkDeletePresentations,
  createBlankPresentation,
  deletePresentation,
  duplicatePresentation,
  extractReferenceFiles,
  generatePresentationStream,
  getPresentation,
  listPresentations,
  renamePresentation,
  savePresentation,
} from './api';
import { getThemeById, isSupportedRefFile } from './constants';
import {
  clearLocalDraft,
  createStarterDeckFromTemplate,
  getLastLocalDraftMeta,
  loadLocalDraft,
} from './presentationState';
import GenerationScreen from './components/GenerationScreen';
import PresentationHome from './components/PresentationHome';
import PresentationStudio from './components/PresentationStudio';
import './presentation.css';

const DEFAULT_CONFIG = {
  slideCount: 'auto',
  presentationType: '',
  targetAudience: '',
  language: 'English',
  detailLevel: 'Balanced',
  aspectRatio: '16:9',
  theme: '',
  customBackground: '#FFFFFF',
  customThemeStyle: '',
  includeCharts: true,
  includeSpeakerNotes: true,
  includeVisualSuggestions: true,
  templateId: '',
};

function parseStudioIdFromPath(pathname = window.location.pathname) {
  const match = pathname.match(/^\/app\/presentation\/studio\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function isPresentationSubRoute(pathname = window.location.pathname) {
  return (
    pathname.startsWith('/app/presentation/studio') ||
    pathname.startsWith('/app/presentation/generating')
  );
}

export default function PresentationModule({ initialPrompt = '', initialFiles = [] }) {
  const [view, setView] = useState('home'); // 'home' | 'generating' | 'editor'
  const [prompt, setPrompt] = useState(initialPrompt || '');
  const [files, setFiles] = useState(() =>
    Array.isArray(initialFiles) ? initialFiles.filter(isSupportedRefFile) : []
  );
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [explicitFields, setExplicitFields] = useState([]);
  const [error, setError] = useState('');

  const [recentPresentations, setRecentPresentations] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [activePresentation, setActivePresentation] = useState(null);
  const [recoveryDraft, setRecoveryDraft] = useState(() => getLastLocalDraftMeta());

  // Generation progress states
  const [stageStates, setStageStates] = useState({});
  const [genError, setGenError] = useState('');
  const abortRef = useRef(null);
  const pushedSubRouteRef = useRef(false);
  const activePresRef = useRef(null);

  useEffect(() => {
    activePresRef.current = activePresentation;
  }, [activePresentation]);

  const loadRecent = useCallback(async () => {
    setRecentLoading(true);
    try {
      const items = await listPresentations();
      setRecentPresentations(items);
    } catch {
      // Keep quiet if backend is starting up; errors show on action
    } finally {
      setRecentLoading(false);
    }
  }, []);

  const openEditorView = useCallback((pres, { replace = false } = {}) => {
    setActivePresentation(pres);
    setView('editor');
    const targetUrl = `/app/presentation/studio/${encodeURIComponent(pres?.id || 'draft')}`;
    if (window.location.pathname !== targetUrl) {
      if (replace || isPresentationSubRoute()) {
        window.history.replaceState({ psView: 'editor', presId: pres?.id || '' }, '', targetUrl);
      } else {
        window.history.pushState({ psView: 'editor', presId: pres?.id || '' }, '', targetUrl);
        pushedSubRouteRef.current = true;
      }
    }
  }, []);

  const returnToHome = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setGenError('');
    if (pushedSubRouteRef.current && isPresentationSubRoute()) {
      pushedSubRouteRef.current = false;
      window.history.back();
      return;
    }
    if (isPresentationSubRoute()) {
      window.history.replaceState({ psView: 'home' }, '', '/app/presentation');
    }
    setView('home');
    setRecoveryDraft(getLastLocalDraftMeta());
    loadRecent();
  }, [loadRecent]);

  // Initial load + deep-link support if user refreshed on /app/presentation/studio/:id
  useEffect(() => {
    loadRecent();
    const initialStudioId = parseStudioIdFromPath();
    if (initialStudioId && /^[a-f0-9]{32}$/.test(initialStudioId)) {
      getPresentation(initialStudioId)
        .then((pres) => {
          setActivePresentation(pres);
          setView('editor');
        })
        .catch(() => {
          window.history.replaceState({ psView: 'home' }, '', '/app/presentation');
          setView('home');
        });
    } else if (isPresentationSubRoute()) {
      window.history.replaceState({ psView: 'home' }, '', '/app/presentation');
    }
  }, [loadRecent]);

  // Keep browser / mouse Back & Forward buttons strictly aligned with Presentation Home <-> Studio
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      const studioId = parseStudioIdFromPath(path);
      if (studioId) {
        if (activePresRef.current && activePresRef.current.id === studioId) {
          setView('editor');
        } else if (/^[a-f0-9]{32}$/.test(studioId)) {
          getPresentation(studioId)
            .then((pres) => {
              setActivePresentation(pres);
              setView('editor');
            })
            .catch(() => {
              window.history.replaceState({ psView: 'home' }, '', '/app/presentation');
              setView('home');
            });
        }
        return;
      }

      if (path.startsWith('/app/presentation') || new URLSearchParams(window.location.search).get('tool') === 'Presentation') {
        abortRef.current?.abort();
        abortRef.current = null;
        pushedSubRouteRef.current = false;
        setGenError('');
        setView('home');
        setRecoveryDraft(getLastLocalDraftMeta());
        loadRecent();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [loadRecent]);

  const markExplicit = useCallback((field) => {
    setExplicitFields((prev) => (prev.includes(field) ? prev : [...prev, field]));
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() && files.length === 0) {
      setError('Please describe your presentation or attach a reference document.');
      return;
    }

    setError('');
    setGenError('');
    setStageStates({
      requirements: { status: 'in_progress', message: 'Preparing your presentation request...' },
    });
    if (!isPresentationSubRoute()) {
      window.history.pushState({ psView: 'generating' }, '', '/app/presentation/generating');
      pushedSubRouteRef.current = true;
    }
    setView('generating');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let referenceText = '';
      const sourceFiles = files.map((f) => f.name);

      if (files.length > 0) {
        setStageStates((prev) => ({
          ...prev,
          requirements: { status: 'completed', message: 'Prompt and preferences validated.' },
          documents: {
            status: 'in_progress',
            message: `Extracting text from ${files.length} attached file(s)...`,
          },
        }));
        const ext = await extractReferenceFiles(files, controller.signal);
        referenceText = ext.extractedText || '';
        setStageStates((prev) => ({
          ...prev,
          documents: {
            status: 'completed',
            message: referenceText
              ? `Extracted ${referenceText.length.toLocaleString()} characters from ${files.length} file(s).`
              : 'Attached files contained no extractable text; continuing with prompt.',
          },
        }));
      }

      const generated = await generatePresentationStream(
        {
          prompt: prompt.trim(),
          config,
          referenceText,
          sourceFiles,
          explicitFields,
        },
        {
          signal: controller.signal,
          onStage: (evt) => {
            setStageStates((prev) => ({
              ...prev,
              [evt.id]: { status: evt.status, message: evt.message || '' },
            }));
          },
        }
      );

      openEditorView(generated, { replace: true });
      loadRecent();
    } catch (err) {
      if (err.name === 'AbortError') {
        if (isPresentationSubRoute()) {
          window.history.replaceState({ psView: 'home' }, '', '/app/presentation');
          pushedSubRouteRef.current = false;
        }
        setView('home');
        setError('Presentation generation was cancelled.');
        return;
      }
      const msg =
        err instanceof TypeError
          ? 'Cannot reach the presentation backend. Start the backend server and try again.'
          : err.message || 'Presentation generation failed.';
      setGenError(msg);
      setStageStates((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          if (next[key].status === 'in_progress') {
            next[key] = { status: 'failed', message: msg };
          }
        }
        return next;
      });
    } finally {
      abortRef.current = null;
    }
  }, [prompt, files, config, explicitFields, loadRecent, openEditorView]);

  const handleCancelGeneration = () => {
    returnToHome();
  };

  const handleCreateBlank = async () => {
    setError('');
    try {
      const pres = await createBlankPresentation({
        title: prompt.trim().slice(0, 80) || 'Untitled Presentation',
        aspectRatio: config.aspectRatio,
        theme: config.theme || 'normal',
        customBackground: config.theme === 'custom' ? config.customBackground : '',
      });
      openEditorView(pres);
      loadRecent();
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Cannot reach the presentation backend. Start the backend server and try again.'
          : err.message || 'Could not create blank presentation.'
      );
    }
  };

  const handleStartTemplateSelfEdit = async (tpl) => {
    setError('');
    try {
      const themeObj = getThemeById(tpl.theme);
      const starter = createStarterDeckFromTemplate(tpl, themeObj, config.aspectRatio);
      const saved = await savePresentation(starter);
      openEditorView(saved);
      loadRecent();
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Cannot reach the presentation backend. Start the backend server and try again.'
          : err.message || 'Could not open template in Presentation Studio.'
      );
    }
  };

  const handleOpenPresentation = async (id) => {
    setError('');
    try {
      const pres = await getPresentation(id);
      openEditorView(pres);
    } catch (err) {
      setError(err.message || 'Could not open saved presentation.');
    }
  };

  const handleRenamePresentation = async (id, newTitle) => {
    try {
      await renamePresentation(id, newTitle);
      await loadRecent();
    } catch (err) {
      setError(err.message || 'Could not rename presentation.');
    }
  };

  const handleDuplicatePresentation = async (id) => {
    try {
      await duplicatePresentation(id);
      await loadRecent();
    } catch (err) {
      setError(err.message || 'Could not duplicate presentation.');
    }
  };

  const handleDeletePresentation = async (id) => {
    try {
      await deletePresentation(id);
      clearLocalDraft(id);
      setRecoveryDraft(getLastLocalDraftMeta());
      await loadRecent();
    } catch (err) {
      setError(err.message || 'Could not delete presentation.');
    }
  };

  const handleBulkDeletePresentations = async (ids) => {
    if (!ids?.length) return;
    try {
      await bulkDeletePresentations(ids);
      ids.forEach((id) => clearLocalDraft(id));
      setRecoveryDraft(getLastLocalDraftMeta());
      await loadRecent();
    } catch (err) {
      setError(err.message || 'Could not delete selected presentations.');
    }
  };

  const handleRecoverDraft = () => {
    if (!recoveryDraft?.id) return;
    const draft = loadLocalDraft(recoveryDraft.id);
    if (draft?.presentation) {
      openEditorView(draft.presentation);
    } else {
      clearLocalDraft(recoveryDraft.id);
      setRecoveryDraft(null);
    }
  };

  const handleDismissRecovery = () => {
    if (recoveryDraft?.id) {
      clearLocalDraft(recoveryDraft.id);
    }
    setRecoveryDraft(null);
  };

  return (
    <div className={`presentation-ai-root is-view-${view}`}>
      {view === 'home' && (
        <PresentationHome
          prompt={prompt}
          setPrompt={setPrompt}
          files={files}
          setFiles={setFiles}
          config={config}
          setConfig={setConfig}
          explicitFields={explicitFields}
          markExplicit={markExplicit}
          recentPresentations={recentPresentations}
          recentLoading={recentLoading}
          error={error}
          setError={setError}
          onGenerate={handleGenerate}
          onCreateBlank={handleCreateBlank}
          onStartTemplateSelfEdit={handleStartTemplateSelfEdit}
          onOpenPresentation={handleOpenPresentation}
          onRenamePresentation={handleRenamePresentation}
          onDuplicatePresentation={handleDuplicatePresentation}
          onDeletePresentation={handleDeletePresentation}
          onBulkDeletePresentations={handleBulkDeletePresentations}
          recoveryDraft={recoveryDraft}
          onRecoverDraft={handleRecoverDraft}
          onDismissRecovery={handleDismissRecovery}
        />
      )}

      {view === 'generating' && (
        <GenerationScreen
          prompt={prompt}
          config={config}
          files={files}
          stageStates={stageStates}
          error={genError}
          onCancel={handleCancelGeneration}
          onRetry={handleGenerate}
          onBack={returnToHome}
        />
      )}

      {view === 'editor' && activePresentation && (
        <PresentationStudio
          initialPresentation={activePresentation}
          onBack={returnToHome}
          onPresentationSaved={() => {
            setRecoveryDraft(getLastLocalDraftMeta());
            loadRecent();
          }}
        />
      )}
    </div>
  );
}

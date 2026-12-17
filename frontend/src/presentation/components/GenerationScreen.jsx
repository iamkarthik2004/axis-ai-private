import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Circle,
  LoaderCircle,
  Minus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { GENERATION_STAGES } from '../constants';

export default function GenerationScreen({
  prompt,
  config,
  files,
  stageStates,
  error,
  onCancel,
  onRetry,
  onBack,
}) {
  const isFailed = Boolean(error);

  return (
    <div className="ps-generation-screen">
      <div className="ps-generation-card">
        <div className="ps-gen-header">
          <div className="ps-gen-icon">
            {isFailed ? (
              <AlertCircle size={22} />
            ) : (
              <LoaderCircle size={22} className="ps-spin" />
            )}
          </div>
          <div>
            <h2>
              {isFailed
                ? 'Presentation generation could not complete'
                : 'Generating your presentation with AXIS AI'}
            </h2>
            <p>
              {isFailed
                ? 'Your prompt and settings have been preserved below. You can retry or edit your request.'
                : 'AXIS AI is structuring your deck and assembling editable slides in real time.'}
            </p>
          </div>
        </div>

        {/* Preserved prompt & configuration summary */}
        <div className="ps-gen-summary">
          <div className="ps-gen-summary-label">
            <Sparkles size={13} />
            <span>YOUR REQUEST</span>
          </div>
          <p className="ps-gen-prompt-text">
            {prompt.trim() || 'Generate presentation from attached reference documents'}
          </p>
          <div className="ps-gen-badges">
            <span>{config.presentationType || 'General'}</span>
            <span>{config.slideCount === 'auto' ? 'Auto slides' : `${config.slideCount} slides`}</span>
            <span>{config.aspectRatio}</span>
            <span>{config.language}</span>
            <span>
              Theme:{' '}
              {config.theme === 'custom'
                ? `Custom (${config.customBackground || '#FFFFFF'})`
                : config.theme
                ? config.theme.replace('_', ' ')
                : 'Normal (Plain White)'}
            </span>
            {files.length > 0 && <span>{files.length} reference file(s)</span>}
          </div>
        </div>

        {/* Real stage progress checklist (no fabricated percentages) */}
        <ol className="ps-stage-list" aria-label="Generation stages">
          {GENERATION_STAGES.map((stage) => {
            const state = stageStates[stage.id] || { status: 'pending', message: '' };
            return (
              <li key={stage.id} className={`ps-stage-item is-${state.status}`}>
                <span className="ps-stage-icon" aria-hidden="true">
                  {state.status === 'completed' && <Check size={14} />}
                  {state.status === 'in_progress' && <LoaderCircle size={14} className="ps-spin" />}
                  {state.status === 'skipped' && <Minus size={14} />}
                  {state.status === 'failed' && <X size={14} />}
                  {state.status === 'pending' && <Circle size={10} />}
                </span>
                <div className="ps-stage-copy">
                  <strong>{stage.label}</strong>
                  {state.message && <small>{state.message}</small>}
                </div>
              </li>
            );
          })}
        </ol>

        {error && (
          <div className="ps-error-banner" role="alert">
            <span>{error}</span>
          </div>
        )}

        <div className="ps-gen-footer">
          {isFailed ? (
            <>
              <button type="button" className="ps-btn-secondary" onClick={onBack}>
                <ArrowLeft size={15} />
                Edit prompt & settings
              </button>
              <button type="button" className="ps-btn-primary" onClick={onRetry}>
                <RotateCcw size={15} />
                Retry generation
              </button>
            </>
          ) : (
            <button type="button" className="ps-btn-secondary" onClick={onCancel}>
              <X size={15} />
              Cancel generation
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  StickyNote,
  X,
} from 'lucide-react';
import SlideRenderer from './SlideRenderer';

export default function SlideshowModal({
  presentation,
  startIndex = 0,
  fullscreen = false,
  onClose,
}) {
  const [index, setIndex] = useState(startIndex);
  const [showNotes, setShowNotes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState(1);
  const overlayRef = useRef(null);
  const stageRef = useRef(null);

  const slides = presentation?.slides || [];
  const dims = presentation?.dimensions || { width: 960, height: 540 };
  const slide = slides[index] || slides[0];

  useEffect(() => {
    if (fullscreen && overlayRef.current?.requestFullscreen) {
      overlayRef.current.requestFullscreen().catch(() => {});
    }
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [fullscreen]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        setIndex(0);
      } else if (e.key === 'End') {
        setIndex(slides.length - 1);
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else if (overlayRef.current?.requestFullscreen) {
          overlayRef.current.requestFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, onClose]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const recalc = () => {
      const availW = Math.max(300, el.clientWidth - 48);
      const availH = Math.max(200, el.clientHeight - 36);
      setScale(Math.min(availW / dims.width, availH / dims.height));
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dims.width, dims.height, showNotes]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (overlayRef.current?.requestFullscreen) {
      overlayRef.current.requestFullscreen().catch(() => {});
    }
  };

  if (!slide) return null;

  return (
    <div
      className="presentation-slideshow-overlay"
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Presentation slideshow preview"
    >
      <div className="ps-show-topbar">
        <div className="ps-show-title">
          <strong>{presentation.title}</strong>
          <span>
            Slide {index + 1} of {slides.length}
          </span>
        </div>

        <div className="ps-show-controls">
          <button
            type="button"
            className={showNotes ? 'is-active' : ''}
            onClick={() => setShowNotes((v) => !v)}
            title="Toggle speaker notes (N)"
          >
            <StickyNote size={15} />
            <span>Notes</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
          <button type="button" onClick={onClose} title="Exit preview (Esc)">
            <X size={16} />
            <span>Close</span>
          </button>
        </div>
      </div>

      <div className="ps-show-stage" ref={stageRef}>
        <button
          type="button"
          className="ps-show-nav is-prev"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          aria-label="Previous slide"
        >
          <ChevronLeft size={22} />
        </button>

        <div className="ps-show-slide-box">
          <SlideRenderer
            slide={slide}
            theme={presentation.theme}
            dimensions={dims}
            scale={scale}
            interactive={false}
            slideNumber={index + 1}
            showSlideNumber={slide.layout !== 'title' && slide.layout !== 'thank_you'}
          />
        </div>

        <button
          type="button"
          className="ps-show-nav is-next"
          disabled={index === slides.length - 1}
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
          aria-label="Next slide"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      {showNotes && (
        <div className="ps-show-notes">
          <strong>Speaker notes — Slide {index + 1}</strong>
          <p>{slide.speakerNotes || 'No speaker notes for this slide.'}</p>
        </div>
      )}

      <div className="ps-show-progress">
        <div
          className="ps-show-progress-bar"
          style={{ width: `${((index + 1) / Math.max(1, slides.length)) * 100}%` }}
        />
      </div>
    </div>
  );
}

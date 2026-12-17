import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  GripVertical,
  MoreVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SLIDE_LAYOUTS } from '../constants';
import SlideRenderer from './SlideRenderer';

export default function SlideNavPanel({
  slides,
  theme,
  dimensions,
  activeSlideId,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onReorderSlides,
  width,
  setWidth,
  open,
  onCloseMobile,
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [contextSlideId, setContextSlideId] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [dropIndex, setDropIndex] = useState(null);
  const addMenuRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector('.ps-thumb-row.is-active');
    activeEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeSlideId]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddMenuOpen(false);
      }
      if (!e.target.closest?.('.ps-slide-ctx-wrap')) {
        setContextSlideId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const startResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev) => {
      const next = Math.max(176, Math.min(310, startW + (ev.clientX - startX)));
      setWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const dims = dimensions || { width: 960, height: 540 };
  const thumbWidth = Math.max(122, width - 54);
  const thumbScale = thumbWidth / dims.width;

  return (
    <>
      {open && <div className="ps-drawer-backdrop" onClick={onCloseMobile} />}
      <aside
        className={`ps-slide-nav ${open ? 'is-open' : 'is-collapsed'}`}
        style={{ width: open ? `${width}px` : undefined }}
        aria-label="Slide navigation"
      >
        <div className="ps-panel-head">
          <strong>Slides ({slides.length})</strong>
          <div className="ps-panel-head-actions">
            <div className="ps-add-slide-wrap" ref={addMenuRef}>
              <button
                type="button"
                className="ps-add-slide-btn"
                onClick={() => onAddSlide('title_content')}
                title="Add new slide"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
              <button
                type="button"
                className="ps-add-slide-caret"
                onClick={() => setAddMenuOpen((v) => !v)}
                aria-label="Choose new slide layout"
                title="Add slide with layout"
              >
                <ChevronDown size={13} />
              </button>
              {addMenuOpen && (
                <div className="ps-layout-popover" role="menu">
                  <div className="ps-popover-title">Add slide with layout</div>
                  {SLIDE_LAYOUTS.map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAddMenuOpen(false);
                        onAddSlide(layout.id);
                      }}
                    >
                      {layout.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="ps-mobile-drawer-close"
              onClick={onCloseMobile}
              aria-label="Close slide panel"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="ps-slide-list" ref={listRef} role="listbox" aria-label="Presentation slides">
          {slides.map((slide, idx) => {
            const isActive = slide.id === activeSlideId;
            const isDropTarget = dropIndex === idx && dragIndex !== null && dragIndex !== idx;
            return (
              <div
                key={slide.id}
                role="option"
                aria-selected={isActive}
                tabIndex={0}
                draggable
                onDragStart={(e) => {
                  setDragIndex(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIndex(idx);
                }}
                onDragLeave={() => {
                  if (dropIndex === idx) setDropIndex(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    onReorderSlides(dragIndex, idx);
                  }
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDropIndex(null);
                }}
                onClick={() => onSelectSlide(slide.id)}
                className={`ps-thumb-row ${isActive ? 'is-active' : ''} ${
                  isDropTarget ? 'is-drop-target' : ''
                }`}
              >
                <div className="ps-thumb-index">
                  <span>{idx + 1}</span>
                  <GripVertical size={12} className="ps-drag-grip" />
                </div>

                <div className="ps-thumb-preview-wrap">
                  <div className="ps-thumb-card">
                    <SlideRenderer
                      slide={slide}
                      theme={theme}
                      dimensions={dims}
                      scale={thumbScale}
                      interactive={false}
                    />
                  </div>
                  <div className="ps-thumb-caption" title={slide.title}>
                    {slide.title || `Slide ${idx + 1}`}
                  </div>
                </div>

                <div className="ps-slide-ctx-wrap" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="ps-thumb-menu-btn"
                    aria-label={`Slide ${idx + 1} options`}
                    onClick={() =>
                      setContextSlideId((cur) => (cur === slide.id ? null : slide.id))
                    }
                  >
                    <MoreVertical size={14} />
                  </button>

                  {contextSlideId === slide.id && (
                    <div className="ps-slide-ctx-menu" role="menu">
                      <button
                        type="button"
                        onClick={() => {
                          setContextSlideId(null);
                          onDuplicateSlide(slide.id);
                        }}
                      >
                        <Copy size={13} /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setContextSlideId(null);
                          onAddSlide('title_content', idx);
                        }}
                      >
                        <Plus size={13} /> Insert slide after
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          setContextSlideId(null);
                          onReorderSlides(idx, idx - 1);
                        }}
                      >
                        <ArrowUp size={13} /> Move up
                      </button>
                      <button
                        type="button"
                        disabled={idx === slides.length - 1}
                        onClick={() => {
                          setContextSlideId(null);
                          onReorderSlides(idx, idx + 1);
                        }}
                      >
                        <ArrowDown size={13} /> Move down
                      </button>
                      <button
                        type="button"
                        className="is-danger"
                        disabled={slides.length <= 1}
                        onClick={() => {
                          setContextSlideId(null);
                          onDeleteSlide(slide.id);
                        }}
                      >
                        <Trash2 size={13} /> Delete slide
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="ps-panel-resizer"
          onPointerDown={startResize}
          title="Drag to resize slide panel"
          aria-hidden="true"
        />
      </aside>
    </>
  );
}

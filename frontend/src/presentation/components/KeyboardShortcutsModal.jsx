import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

const STUDIO_GROUPS = [
  {
    title: 'Slides & Presentation',
    items: [
      ['↑ / ↓ / ← / →', 'Previous / Next slide (when no element selected)'],
      ['PageUp / PageDown', 'Previous / Next slide (anytime)'],
      ['Home / End', 'Jump to first / last slide'],
      ['Ctrl + M', 'Add new slide'],
      ['Ctrl + Shift + D', 'Duplicate current slide'],
      ['Delete / Backspace', 'Delete active slide (when no element selected)'],
      ['Ctrl + Shift + Backspace', 'Delete active slide anytime'],
      ['F5', 'Start full-screen slideshow'],
      ['Alt + P', 'Open slideshow preview'],
      ['Ctrl + S', 'Save presentation'],
    ],
  },
  {
    title: 'Self-Editing & Canvas',
    items: [
      ['Enter', 'Edit selected text, list, shape, or table'],
      ['Esc', 'Finish editing / deselect element'],
      ['Tab / Shift + Tab', 'Cycle through slide elements'],
      ['Arrow keys', 'Nudge element 2px (Shift = 10px)'],
      ['Ctrl + C / Ctrl + V', 'Copy / Paste element across slides'],
      ['Ctrl + D', 'Duplicate selected element'],
      ['Delete / Backspace', 'Delete selected element'],
      ['Ctrl + ] / Ctrl + [', 'Bring forward / Send backward'],
    ],
  },
  {
    title: 'Quick Insert & Formatting',
    items: [
      ['T / L / R', 'Insert Text / Bullet list / Shape'],
      ['Ctrl + B / I / U', 'Bold / Italic / Underline'],
      ['Ctrl + Z', 'Undo'],
      ['Ctrl + Shift + Z / Ctrl + Y', 'Redo'],
      ['Ctrl + + / - / 0', 'Zoom in / Zoom out / Fit to screen'],
    ],
  },
  {
    title: 'Panels & Ask AXIS',
    items: [
      ['Alt + /', 'Focus Ask AXIS assistant'],
      ['Alt + [ / Alt + ]', 'Toggle Slides / Right assistant panel'],
      ['?', 'Show or hide this shortcuts guide'],
    ],
  },
];

const HOME_GROUPS = [
  {
    title: 'Presentation AI Home',
    items: [
      ['/', 'Focus Ask AXIS prompt input'],
      ['Ctrl + Enter', 'Generate presentation from prompt'],
      ['Alt + N', 'Create Blank Presentation (Self-Edit)'],
      ['Alt + 1 / Alt + 2', 'Switch Templates / Recent Presentations'],
      ['Alt + A', 'Toggle Advanced options'],
      ['Esc', 'Close dialog or blur prompt'],
      ['?', 'Show or hide this shortcuts guide'],
    ],
  },
];

export default function KeyboardShortcutsModal({ mode = 'studio', onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const groups = mode === 'home' ? HOME_GROUPS : STUDIO_GROUPS;

  return (
    <div
      className="ps-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ps-shortcuts-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`ps-modal-card ps-shortcuts-modal ${mode === 'home' ? 'is-compact' : ''}`}>
        <div className="ps-shortcuts-head">
          <div className="ps-shortcuts-title-wrap">
            <span className="ps-shortcuts-icon">
              <Keyboard size={16} />
            </span>
            <div>
              <h3 id="ps-shortcuts-title">Keyboard shortcuts</h3>
              <p>
                {mode === 'home'
                  ? 'Quick navigation for Presentation AI Home'
                  : 'Power controls for Presentation Studio (use ⌘ on macOS)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="ps-tb-icon"
            onClick={onClose}
            aria-label="Close shortcuts"
          >
            <X size={16} />
          </button>
        </div>

        <div className="ps-shortcuts-grid">
          {groups.map((group) => (
            <div key={group.title} className="ps-shortcut-group">
              <h4>{group.title}</h4>
              <ul>
                {group.items.map(([keys, desc]) => (
                  <li key={keys}>
                    <span>{desc}</span>
                    <kbd>{keys}</kbd>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

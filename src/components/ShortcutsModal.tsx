import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useBoardStore } from '../store/boardStore';

const SHORTCUT_GROUPS = [
  {
    title: 'Drawing & Tools',
    items: [
      ['P', 'Pen tool (tap again for settings)'],
      ['H', 'Highlighter (PDF text snapping)'],
      ['L', 'Laser pointer'],
      ['E', 'Eraser (Partial / Whole stroke)'],
      ['V', 'Select / Transform'],
      ['A', 'Freeform Lasso select'],
      ['S', 'STEM & Teaching Shapes'],
      ['T', 'Rich Text'],
      ['N', 'Sticky Note'],
      ['1 – 4', 'Quick 1-Tap Pen/Color Presets'],
    ],
  },
  {
    title: 'Canvas & Navigation',
    items: [
      ['Space + Drag', 'Pan / Move canvas'],
      ['Ctrl/⌘ + / −', 'Zoom in / Zoom out'],
      ['F', 'Full-screen teaching mode'],
      ['G', 'All Pages overview grid'],
      ['← / →', 'Previous / Next page'],
      ['Ctrl/⌘ + V', 'Paste clipboard image'],
      ['Ctrl/⌘ + Z', 'Undo'],
      ['Ctrl/⌘ + Shift + Z', 'Redo'],
      ['Delete / Backspace', 'Delete selected elements'],
      ['?', 'Toggle this shortcuts sheet'],
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const { shortcutsOpen, setShortcutsOpen } = useBoardStore();
  if (!shortcutsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl studio-card shadow-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] flex items-center justify-center">
              <Keyboard className="w-4 h-4 text-[var(--accent)]" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Keyboard Shortcuts</h2>
              <p className="text-xs text-[var(--text-muted)]">Fast controls for live teaching</p>
            </div>
          </div>
          <button
            onClick={() => setShortcutsOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                {group.title}
              </h3>
              <div className="space-y-1">
                {group.items.map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-[var(--bg-surface)] text-xs"
                  >
                    <span className="text-[var(--text-secondary)]">{desc}</span>
                    <kbd className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-[11px] font-medium shrink-0">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

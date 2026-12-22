import React from 'react';
import {
  BookOpen,
  Cloud,
  Download,
  Eraser,
  Hand,
  Highlighter,
  Image as ImageIcon,
  LayoutGrid,
  MousePointer2,
  PenTool,
  Shapes,
  Sparkles,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useBoardStore } from '../store/boardStore';

interface TourStepItem {
  title: string;
  shortcut?: string;
  subtitle: string;
  bullets: string[];
  icon: React.ReactNode;
}

const TOUR_STEPS: TourStepItem[] = [
  {
    title: 'Welcome to Notation+',
    subtitle: "A smart board for teaching. Here's a quick tour of every tool — it takes about a minute.",
    bullets: [
      'Tap Blank board, White board, Infinite board, or open a PDF to write on it.',
      'Everything saves by itself — on this device straight away, and syncs to your cloud account seconds later.',
    ],
    icon: <BookOpen className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Pen',
    shortcut: 'P',
    subtitle: 'Write and draw smoothly. Tap the pen again to customize it.',
    bullets: [
      'Pen, pencil, marker, brush, and dashed pens in any color and size, plus 1-tap Quick Color Presets.',
      'Shape assist: rough lines turn straight, rough circles, boxes, and triangles turn clean (with Hold-to-Snap toggle).',
      "With a stylus, your palm and fingers won't draw — one finger moves the page.",
    ],
    icon: <PenTool className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Highlighter',
    shortcut: 'H',
    subtitle: 'See-through ink that sits neatly under your writing.',
    bullets: [
      'On a PDF, swipe across text and the highlight snaps cleanly onto the text line.',
      'Toggle PDF snap anytime for freehand highlighting.',
    ],
    icon: <Highlighter className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Laser pointer',
    shortcut: 'L',
    subtitle: 'A glowing trail that fades away — point at things while you explain without leaving marks.',
    bullets: [
      'Great for live lectures, screen recordings, and real-time student broadcasts.',
    ],
    icon: <Sparkles className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Eraser',
    shortcut: 'E',
    subtitle: 'Rub out just the part you touch, or switch to Whole stroke.',
    bullets: [
      'Partial mode rubs out parts of pen, shapes, text, and pictures cleanly without harming PDFs.',
      'Back-of-Hand / wide palm touch on touchscreens automatically triggers the eraser.',
      'Clear Page button inside the menu wipes the slide safely with full Undo support.',
    ],
    icon: <Eraser className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Select & Lasso',
    shortcut: 'V',
    subtitle: 'Tap, drag a box, or draw a freeform lasso around packed handwriting.',
    bullets: [
      'Drag to move, pull corners to resize, and grab the top handle to rotate.',
      'Floating bar lets you change color, thickness, fill, group, lock, flip, align, duplicate, or reorder layers.',
    ],
    icon: <MousePointer2 className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'STEM Shapes',
    shortcut: 'S',
    subtitle: 'Lines, arrows, tables, XY axes, graph paper, 3D shapes, logic gates, circuits, and biology diagrams.',
    bullets: [
      'Pick a shape, then drag on the page (or tap once for default size).',
      'The shape stays picked so you can place it repeatedly until switching tools.',
      'Hold Shift for a perfect square or circle.',
    ],
    icon: <Shapes className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Rich Text & Sticky Notes',
    shortcut: 'T',
    subtitle: 'Tap anywhere on the page to type in English or বাংলা. Double-tap later to edit.',
    bullets: [
      'Format with Inter, Hind Siliguri, or Noto Sans Bengali, plus Bold, Italic, Underline, and bullets.',
      'Press N for colorful draggable Sticky Notes for key formulas and definitions.',
    ],
    icon: <Type className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Pictures & Media',
    subtitle: 'Tap the picture button to insert from gallery, files, or camera.',
    bullets: [
      'Drops right in the center of the board, ready to move, resize, rotate, or lock as a background diagram.',
      'On desktop, paste any copied screenshot directly with Ctrl/⌘ + V.',
    ],
    icon: <ImageIcon className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Move, Zoom & Split-Screen',
    shortcut: 'Space',
    subtitle: 'Use the hand tool or hold Space to pan across the board.',
    bullets: [
      'Pinch with two fingers, scroll wheel, or use Ctrl/⌘ + / − buttons. Fit toggles Whole Page and Full Width.',
      'Press F for full-screen teaching mode, or toggle Split-Screen to solve beside a PDF.',
    ],
    icon: <Hand className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Undo & Redo',
    subtitle: 'Made a mistake? Undo anytime with the arrow button or Ctrl/⌘ + Z.',
    bullets: [
      'Redo with Ctrl/⌘ + Shift + Z (or Ctrl + Y). Every stroke, shape, and Clear Page is safely reversible.',
    ],
    icon: <Undo2 className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Pages, Backgrounds & Geometry',
    shortcut: 'G',
    subtitle: 'Use bottom arrows to switch slides, + to add a page, or swipe sideways on tablets.',
    bullets: [
      'All Pages (G) lets you reorder, duplicate, add, or delete slides.',
      'Choose Black, White, Grid, Lined, Dark Grid, Green Board, or Dots — + remembers your last choice.',
      'Open Toolbox for Virtual Ruler, Protractor, Compass, LaTeX Equations, Function Grapher, Spotlight, Curtain & Timer.',
    ],
    icon: <LayoutGrid className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: 'Download, Record & Live Share',
    subtitle: 'Share your teaching effortlessly during and after class.',
    bullets: [
      'Download any note with all annotations as PDF, PNG, SVG, or editable .notation.json backup.',
      'Share a real-time Student View link & QR code, or record your board + voice into a lecture video.',
    ],
    icon: <Download className="w-6 h-6 text-[var(--accent)]" />,
  },
  {
    title: "You're all set!",
    subtitle: 'You can replay this tour anytime from the User Manual in the top menu. Happy teaching!',
    bullets: [
      'Press ? anytime inside a board to open the complete keyboard shortcuts cheat sheet.',
    ],
    icon: <Cloud className="w-6 h-6 text-[var(--accent)]" />,
  },
];

export const OnboardingTourModal: React.FC = () => {
  const { tourOpen, tourStep, setTourOpen, setTourStep } = useBoardStore();
  if (!tourOpen) return null;

  const step = TOUR_STEPS[tourStep] || TOUR_STEPS[0];
  const isFirst = tourStep === 0;
  const isLast = tourStep === TOUR_STEPS.length - 1;

  const closeTour = () => {
    localStorage.setItem('notation_plus_tour_seen', '1');
    setTourOpen(false, 0);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-[440px] rounded-2xl studio-card shadow-2xl p-6 text-[var(--text-primary)]">
        <button
          id="btn-close-tour"
          onClick={closeTour}
          aria-label="Close tour"
          className="absolute top-5 right-5 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] flex items-center justify-center mb-5">
          {step.icon}
        </div>

        <div className="flex items-center gap-2.5 mb-2">
          <h2 className="text-xl font-semibold tracking-tight">{step.title}</h2>
          {step.shortcut && (
            <kbd className="px-2 py-0.5 text-xs font-semibold rounded-md bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-subtle)]">
              {step.shortcut}
            </kbd>
          )}
        </div>

        <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-4">{step.subtitle}</p>

        {step.bullets.length > 0 && (
          <ul className="space-y-2 text-sm text-[var(--text-secondary)] mb-6 list-disc pl-5">
            {step.bullets.map((b, i) => (
              <li key={i} className="leading-relaxed">
                {b}
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-center gap-1.5 mb-6">
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setTourStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === tourStep ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3">
          {!isFirst ? (
            <button
              onClick={() => setTourStep(Math.max(0, tourStep - 1))}
              className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] transition"
            >
              Back
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={() => (isLast ? closeTour() : setTourStep(tourStep + 1))}
            className="px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold transition shadow-sm"
          >
            {isFirst ? 'Show me' : isLast ? 'Start teaching' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

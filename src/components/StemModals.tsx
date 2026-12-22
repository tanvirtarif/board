import React, { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  FileUp,
  FunctionSquare,
  LineChart,
  Plus,
  Radio,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { useBoardStore, makeId } from '../store/boardStore';
import { generatePageThumbnail } from '../lib/canvasRenderer';
import { importPdfFile } from '../lib/pdfAndExport';
import { getStandaloneUrl, signInWithGoogle } from '../lib/firebase';
import type { PageBackground } from '../types/board';

const LATEX_SNIPPETS: Array<[string, string]> = [
  ['Fraction', '\\frac{a}{b}'],
  ['Power', 'x^{2}'],
  ['Subscript', 'a_{n}'],
  ['Sqrt', '\\sqrt{x^2 + y^2}'],
  ['Integral', '\\int_{a}^{b} f(x)\\,dx'],
  ['Sum', '\\sum_{i=1}^{n} i'],
  ['Limit', '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1'],
  ['Matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
  ['Quadratic', 'x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}'],
  ['Reaction', '\\text{2H}_2 + \\text{O}_2 \\xrightarrow{\\Delta} \\text{2H}_2\\text{O}'],
  ['Alpha/Beta/Theta', '\\alpha, \\beta, \\theta, \\pi, \\Delta'],
];

const BG_OPTIONS: Array<{ id: PageBackground; label: string; preview: string }> = [
  { id: 'black', label: 'Black', preview: 'bg-[#0e1116]' },
  { id: 'white', label: 'White', preview: 'bg-white' },
  { id: 'grid', label: 'Light Grid', preview: 'bg-[#f4f6f0]' },
  { id: 'lined', label: 'Lined', preview: 'bg-[#fefdf7]' },
  { id: 'dark-grid', label: 'Dark Grid', preview: 'bg-[#141a12]' },
  { id: 'green', label: 'Green Board', preview: 'bg-[#143326]' },
  { id: 'dots', label: 'Dot Grid', preview: 'bg-[#10130f]' },
];

export const EquationModal: React.FC = () => {
  const { equationModalOpen, setEquationModalOpen, addElement, penColor } = useBoardStore();
  const [latex, setLatex] = useState('x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}');
  const [color, setColor] = useState(penColor || '#3b82f6');
  const [fontSize, setFontSize] = useState(32);

  if (!equationModalOpen) return null;

  const previewHtml = katex.renderToString(latex || '\\text{Type LaTeX}', {
    throwOnError: false,
    displayMode: true,
  });

  const handleInsert = () => {
    if (!latex.trim()) return;
    addElement({
      id: makeId('eq'),
      type: 'equation',
      x: 520,
      y: 260,
      width: 440,
      height: 120,
      rotation: 0,
      opacity: 1,
      latex: latex.trim(),
      color,
      fontSize,
    });
    setEquationModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl studio-card p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FunctionSquare className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-bold">LaTeX Math Equation Editor</h2>
          </div>
          <button
            onClick={() => setEquationModalOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live KaTeX Preview */}
        <div
          className="min-h-[96px] rounded-xl studio-input p-4 flex items-center justify-center overflow-x-auto"
          style={{ color, fontSize: `${Math.min(34, fontSize)}px` }}
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />

        {/* Quick Visual Symbol Bar */}
        <div className="flex flex-wrap gap-1.5">
          {LATEX_SNIPPETS.map(([label, snippet]) => (
            <button
              key={label}
              type="button"
              onClick={() => setLatex((prev) => (prev ? `${prev} ${snippet}` : snippet))}
              className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-[var(--accent)] hover:text-white text-xs font-medium transition"
            >
              {label}
            </button>
          ))}
        </div>

        <textarea
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          rows={3}
          placeholder="Enter LaTeX e.g. \int_0^\pi \sin(x) dx"
          className="w-full p-3 rounded-xl studio-input font-mono text-sm text-[#f3f6f0] focus:outline-none focus:border-[var(--accent)]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              Color:
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              Size:
              <input
                type="range"
                min={18}
                max={54}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-24 accent-[var(--accent)]"
              />
              <span>{fontSize}px</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEquationModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-white/8 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleInsert}
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
            >
              Insert Equation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const GraphPlotterModal: React.FC = () => {
  const { graphModalOpen, setGraphModalOpen, addElement } = useBoardStore();
  const [expression, setExpression] = useState('sin(x) * 2');
  const [xMin, setXMin] = useState(-10);
  const [xMax, setXMax] = useState(10);
  const [yMin, setYMin] = useState(-6);
  const [yMax, setYMax] = useState(6);
  const [color, setColor] = useState('#3b82f6');

  if (!graphModalOpen) return null;

  const presets = ['sin(x)', 'cos(x)', 'x^2 - 3*x + 2', 'x^3 / 6', 'sqrt(abs(x))', '2*x + 1'];

  const handleInsert = () => {
    addElement({
      id: makeId('grp'),
      type: 'graph',
      x: 500,
      y: 220,
      width: 480,
      height: 340,
      rotation: 0,
      opacity: 1,
      expression: expression.trim() || 'sin(x)',
      color,
      xMin,
      xMax,
      yMin,
      yMax,
      showGrid: true,
    });
    setGraphModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl studio-card p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LineChart className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-bold">Function Graph Plotter</h2>
          </div>
          <button
            onClick={() => setGraphModalOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--text-muted)]">Function f(x) =</label>
          <input
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="e.g. sin(x) or x^2 - 4"
            className="w-full px-3.5 py-2.5 rounded-xl studio-input font-mono text-sm text-white focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {presets.map((p) => (
              <button
                key={p}
                onClick={() => setExpression(p)}
                className="px-2 py-1 rounded-lg bg-white/8 hover:bg-[var(--accent)] hover:text-white font-mono text-[11px]"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[var(--text-muted)]">X Min / Max</span>
            <div className="flex gap-2">
              <input
                type="number"
                value={xMin}
                onChange={(e) => setXMin(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg studio-input"
              />
              <input
                type="number"
                value={xMax}
                onChange={(e) => setXMax(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg studio-input"
              />
            </div>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-muted)]">Y Min / Max</span>
            <div className="flex gap-2">
              <input
                type="number"
                value={yMin}
                onChange={(e) => setYMin(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg studio-input"
              />
              <input
                type="number"
                value={yMax}
                onChange={(e) => setYMax(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg studio-input"
              />
            </div>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="flex items-center gap-2 text-xs">
            Curve color:
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-7 h-7 bg-transparent cursor-pointer"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setGraphModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-white/8 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleInsert}
              className="px-5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
            >
              Plot on Board
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AllPagesModal: React.FC = () => {
  const {
    allPagesOpen,
    setAllPagesOpen,
    pages,
    activePageIndex,
    setActivePageIndex,
    addPage,
    duplicatePage,
    deletePage,
    reorderPages,
    setPageBackground,
    appendPdfPagesToActiveNote,
  } = useBoardStore();
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const pdfAppendRef = useRef<HTMLInputElement>(null);

  if (!allPagesOpen) return null;

  const currentBg = pages[activePageIndex]?.background || 'black';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl studio-card flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">All Pages ({pages.length})</h2>
            <p className="text-xs text-[var(--text-muted)]">Drag slides to reorder, duplicate, delete, or pick a page background</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => pdfAppendRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold"
            >
              <FileUp className="w-3.5 h-3.5 text-[var(--accent)]" />
              Insert PDF Pages
            </button>
            <button
              onClick={() => void addPage()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Page
            </button>
            <button
              onClick={() => setAllPagesOpen(false)}
              className="p-2 rounded-xl hover:bg-white/10 text-[var(--text-muted)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Page Background Picker */}
        <div className="px-6 py-3 bg-[var(--bg-surface)] border-b border-white/8 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--text-muted)] mr-2">Current page background:</span>
          {BG_OPTIONS.map((bg) => (
            <button
              key={bg.id}
              onClick={() => void setPageBackground(bg.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                currentBg === bg.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-white/10 bg-white/4 text-[#cfd7ca] hover:bg-white/10'
              }`}
            >
              <span className={`w-3.5 h-3.5 rounded border border-white/25 ${bg.preview}`} />
              <span>{bg.label}</span>
            </button>
          ))}
        </div>

        {/* Pages Thumbnail Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {pages.map((p, idx) => {
            const thumb = generatePageThumbnail(p);
            const isActive = idx === activePageIndex;
            return (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    void reorderPages(dragIdx, idx);
                  }
                  setDragIdx(null);
                }}
                className={`group rounded-xl overflow-hidden border-2 transition cursor-grab active:cursor-grabbing ${
                  isActive ? 'border-[var(--accent)] shadow-[0_0_20px_rgba(200,255,46,0.2)]' : 'border-white/10 hover:border-white/30'
                }`}
              >
                <button
                  onClick={() => {
                    setActivePageIndex(idx);
                    setAllPagesOpen(false);
                  }}
                  className="block w-full aspect-[16/10] bg-[#0e1116] relative"
                >
                  {thumb && <img src={thumb} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />}
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[11px] font-bold">
                    {idx + 1}
                  </span>
                </button>
                <div className="px-2.5 py-2 bg-[var(--bg-surface)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)] capitalize text-[11px]">{p.background}</span>
                  <div className="flex items-center gap-1">
                    <button
                      title="Duplicate page"
                      onClick={() => void duplicatePage(idx)}
                      className="p-1 rounded hover:bg-white/10 text-[#dce3d8]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {pages.length > 1 && (
                      <button
                        title="Delete page"
                        onClick={() => void deletePage(idx)}
                        className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <input
          ref={pdfAppendRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const imported = await importPdfFile(f);
            await appendPdfPagesToActiveNote(imported);
          }}
        />
      </div>
    </div>
  );
};

export const LiveShareModal: React.FC = () => {
  const { shareModalOpen, setShareModalOpen, user, notes, activeNoteId, toggleLiveShare } =
    useBoardStore();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsBrowser, setNeedsBrowser] = useState(false);

  const note = notes.find((n) => n.id === activeNoteId);
  const shareUrl = note?.shareId ? `${window.location.origin}/live/${note.shareId}` : '';

  useEffect(() => {
    if (!shareModalOpen || !shareUrl || !note?.isShared) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareModalOpen, shareUrl, note?.isShared]);

  if (!shareModalOpen || !note) return null;

  const handleToggleShare = async (nextActive: boolean) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (!user) {
        const res = await signInWithGoogle();
        if (!res.ok) {
          setErrorMsg(res.errorMessage || 'Please sign in with Google to start a live broadcast.');
          setNeedsBrowser(Boolean(res.needsExternalBrowser));
          setLoading(false);
          return;
        }
      }
      await toggleLiveShare(nextActive);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update live broadcast.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl studio-card p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="text-base font-bold">Live Student View & QR Share</h2>
          </div>
          <button
            onClick={() => setShareModalOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Students scan the QR code or open the link to watch your board update in real time (read-only) and download the lecture notes as PDF.
        </p>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 space-y-2">
            <p>{errorMsg}</p>
            {needsBrowser && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white font-bold"
              >
                Open in Browser to Sign In <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {note.isShared && shareUrl ? (
          <div className="space-y-4">
            <div className="flex items-center justify-center p-4 rounded-2xl bg-[#0e1116] border border-[var(--accent)]/30">
              {qrDataUrl && <img src={qrDataUrl} alt="Live board QR code" className="w-48 h-48 rounded-xl" />}
            </div>

            <div className="flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 px-3 py-2 rounded-xl studio-input text-xs font-mono text-[#d4dcd0]"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                Live broadcast active
              </span>
              <button
                disabled={loading}
                onClick={() => void handleToggleShare(false)}
                className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold"
              >
                Stop Sharing
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2">
            <button
              disabled={loading}
              onClick={() => void handleToggleShare(true)}
              className="w-full py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <Radio className="w-4 h-4" />
              <span>{loading ? 'Starting live link...' : 'Start Live Student Broadcast'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

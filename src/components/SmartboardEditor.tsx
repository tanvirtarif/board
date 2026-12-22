import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Columns2,
  Compass,
  Download,
  Eraser,
  Eye,
  FileJson,
  FileText,
  FileUp,
  FunctionSquare,
  Hand,
  Highlighter,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Keyboard,
  Lasso,
  LayoutGrid,
  LineChart,
  Maximize2,
  MousePointer2,
  PanelTopClose,
  PenTool,
  Plus,
  Redo2,
  Ruler,
  Shapes,
  Share2,
  Sparkles,
  Square,
  StickyNote,
  Timer,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Video,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useBoardStore, makeId } from '../store/boardStore';
import { SmartboardCanvas } from './SmartboardCanvas';
import { GeometryOverlay } from './GeometryOverlay';
import { ClassroomUtilities } from './ClassroomUtilities';
import { AllPagesModal, EquationModal, GraphPlotterModal, LiveShareModal } from './StemModals';
import { ThemeToggleButton } from './ThemeToggle';
import { SHAPE_CATALOG } from '../lib/stemShapes';
import {
  exportNoteAsPdf,
  exportNoteBackupJson,
  exportPageAsPng,
  exportPageAsSvg,
  importPdfFile,
} from '../lib/pdfAndExport';
import type { BoardPage, PageBackground, PenStyle, ToolType } from '../types/board';

const COLOR_SWATCHES = [
  '#f8fafc',
  '#0f172a',
  '#3b82f6',
  '#10b981',
  '#f43f5e',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
];

const STICKY_COLORS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa'];

const BG_QUICK: Array<{ id: PageBackground; label: string; dot: string }> = [
  { id: 'black', label: 'Dark Board', dot: '#0e1116' },
  { id: 'white', label: 'White Paper', dot: '#ffffff' },
  { id: 'grid', label: 'Light Grid', dot: '#e2e8f0' },
  { id: 'lined', label: 'Lined Sheet', dot: '#fef3c7' },
  { id: 'dark-grid', label: 'Dark Grid', dot: '#1e2430' },
  { id: 'green', label: 'Chalkboard', dot: '#143326' },
  { id: 'dots', label: 'Dot Matrix', dot: '#283142' },
];

export const SmartboardEditor: React.FC = () => {
  const {
    user,
    syncState,
    notes,
    activeNoteId,
    pages,
    activePageIndex,
    closeNote,
    renameNote,
    activeTool,
    setActiveTool,
    penStyle,
    setPenStyle,
    penColor,
    setPenColor,
    penSize,
    setPenSize,
    penPresets,
    activePresetId,
    selectPenPreset,
    updateCurrentPreset,
    shapeAssist,
    setShapeAssist,
    shapeAssistHoldMode,
    setShapeAssistHoldMode,
    strokeSmoothing,
    setStrokeSmoothing,
    highlighterColor,
    setHighlighterColor,
    highlighterSize,
    setHighlighterSize,
    highlighterPdfSnap,
    setHighlighterPdfSnap,
    laserColor,
    setLaserColor,
    eraserMode,
    setEraserMode,
    eraserSize,
    setEraserSize,
    shapeKind,
    setShapeKind,
    shapeFillColor,
    setShapeFillColor,
    shapeTableRows,
    shapeTableCols,
    setShapeTableDims,
    stickyColor,
    setStickyColor,
    zoom,
    panX,
    panY,
    fitMode,
    setViewport,
    setFitMode,
    splitScreen,
    toggleSplitScreen,
    undo,
    redo,
    deleteSelected,
    clearActivePage,
    setActivePageIndex,
    addPage,
    setPageBackground,
    setNoteCanvasMode,
    appendPdfPagesToActiveNote,
    addElement,
    geometry,
    updateGeometry,
    classroom,
    updateClassroom,
    setAllPagesOpen,
    setShortcutsOpen,
    setEquationModalOpen,
    setGraphModalOpen,
    setShareModalOpen,
  } = useBoardStore();

  const note = notes.find((n) => n.id === activeNoteId);
  const page = pages[activePageIndex];

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgUploadRef = useRef<HTMLInputElement>(null);
  const cameraUploadRef = useRef<HTMLInputElement>(null);
  const pdfAppendRef = useRef<HTMLInputElement>(null);

  const [openPopover, setOpenPopover] = useState<
    null | 'pen' | 'highlighter' | 'laser' | 'eraser' | 'shapes' | 'sticky' | 'toolbox' | 'export' | 'bg'
  >(null);
  const [shapeCategory, setShapeCategory] = useState<
    'Basic' | 'Math & Data' | 'Logic Gates' | 'Circuits' | 'Biology'
  >('Basic');
  const [shapeSearch, setShapeSearch] = useState('');
  const [titleDraft, setTitleDraft] = useState(note?.title || '');
  const [toast, setToast] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStreamsRef = useRef<MediaStream[]>([]);

  const [scratchPage, setScratchPage] = useState<BoardPage>({
    id: 'scratch-side',
    noteId: activeNoteId || 'scratch',
    order: 0,
    background: 'dark-grid',
    width: 1200,
    height: 1600,
    elements: [],
    updatedAt: Date.now(),
  });

  useEffect(() => {
    setTitleDraft(note?.title || '');
  }, [note?.title]);

  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const meta = e.ctrlKey || e.metaKey;

      if (e.key === 'Escape') {
        setOpenPopover(null);
        return;
      }
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (meta && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setViewport(Math.min(3.5, zoom * 1.15), panX, panY);
        return;
      }
      if (meta && e.key === '-') {
        e.preventDefault();
        setViewport(Math.max(0.25, zoom * 0.87), panX, panY);
        return;
      }
      if (meta) return;

      const k = e.key.toLowerCase();
      if (k === 'p') setActiveTool('pen');
      else if (k === 'h') setActiveTool('highlighter');
      else if (k === 'l') setActiveTool('laser');
      else if (k === 'e') setActiveTool('eraser');
      else if (k === 'v') setActiveTool('select');
      else if (k === 'a') setActiveTool('lasso');
      else if (k === 's') {
        setActiveTool('shape');
        setOpenPopover('shapes');
      } else if (k === 't') setActiveTool('text');
      else if (k === 'n') setActiveTool('sticky');
      else if (k === 'g') setAllPagesOpen(true);
      else if (k === 'f') {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      } else if (e.key === '?') setShortcutsOpen(true);
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
      else if (e.key === 'ArrowRight') setActivePageIndex(activePageIndex + 1);
      else if (e.key === 'ArrowLeft') setActivePageIndex(activePageIndex - 1);
      else if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (penPresets[idx]) selectPenPreset(penPresets[idx].id);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) insertImageFile(file);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    activePageIndex,
    deleteSelected,
    panX,
    panY,
    penPresets,
    redo,
    selectPenPreset,
    setActivePageIndex,
    setActiveTool,
    setAllPagesOpen,
    setShortcutsOpen,
    setViewport,
    undo,
    zoom,
  ]);

  const insertImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxW = 540;
        const scale = Math.min(1, maxW / (img.naturalWidth || 540));
        const w = (img.naturalWidth || 400) * scale;
        const h = (img.naturalHeight || 300) * scale;
        const cw = page?.width || 1600;
        const ch = page?.height || 900;
        addElement({
          id: makeId('img'),
          type: 'image',
          x: cw / 2 - w / 2,
          y: Math.min(ch / 2, 420) - h / 2,
          width: w,
          height: h,
          rotation: 0,
          opacity: 1,
          src,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
        setActiveTool('select');
        showToast('Picture inserted');
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      for (const st of recordStreamsRef.current) st.getTracks().forEach((t) => t.stop());
      recordStreamsRef.current = [];
      setIsRecording(false);
      return;
    }
    const canvas = mainCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      showToast('Recording is not supported in this browser');
      return;
    }
    try {
      const videoStream = canvas.captureStream(30);
      const combined = new MediaStream([...videoStream.getVideoTracks()]);
      recordStreamsRef.current = [videoStream];
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStream.getAudioTracks().forEach((t) => combined.addTrack(t));
        recordStreamsRef.current.push(audioStream);
      } catch {
        showToast('Recording video without microphone');
      }
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      const recorder = new MediaRecorder(combined, { mimeType: mime });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(note?.title || 'lecture').replace(/[^a-zA-Z0-9_-]+/g, '_')}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showToast('Lecture video saved');
      };
      recorderRef.current = recorder;
      setRecordSeconds(0);
      recorder.start(500);
      setIsRecording(true);
    } catch {
      showToast('Unable to start recording');
    }
  };

  const filteredShapes = useMemo(() => {
    const q = shapeSearch.trim().toLowerCase();
    return SHAPE_CATALOG.filter((s) =>
      q ? s.label.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) : s.category === shapeCategory
    );
  }, [shapeCategory, shapeSearch]);

  if (!note || !page) return null;

  const handleToolClick = (
    tool: ToolType,
    popoverName?: 'pen' | 'highlighter' | 'laser' | 'eraser' | 'shapes' | 'sticky'
  ) => {
    if (activeTool === tool && popoverName) {
      setOpenPopover(openPopover === popoverName ? null : popoverName);
    } else {
      setActiveTool(tool);
      setOpenPopover(popoverName === 'shapes' ? 'shapes' : null);
    }
  };

  return (
    <div className="relative h-screen w-screen flex bg-[var(--bg-canvas-well)] overflow-hidden select-none">
      {/* Full-Bleed Canvas Stage */}
      <div
        onPointerDown={() => openPopover && setOpenPopover(null)}
        className="relative flex-1 flex overflow-hidden"
      >
        <div
          className={`relative flex-1 flex ${
            splitScreen ? 'w-1/2 border-r border-[var(--border-strong)]' : 'w-full'
          }`}
        >
          <SmartboardCanvas
            page={page}
            canvasRefExternal={mainCanvasRef}
            onSwipePage={(dir) =>
              setActivePageIndex(dir === 'next' ? activePageIndex + 1 : activePageIndex - 1)
            }
          />
          <GeometryOverlay />
        </div>

        {splitScreen && (
          <div className="w-1/2 h-full flex flex-col bg-[var(--bg-elevated)]">
            <div className="h-11 px-4 border-b border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">Scratchpad</span>
              <button
                onClick={() => setScratchPage((s) => ({ ...s, elements: [] }))}
                className="text-[11px] text-[var(--text-muted)] hover:text-rose-500 transition"
              >
                Clear
              </button>
            </div>
            <div className="flex-1 relative overflow-hidden">
              <SplitScratchCanvas page={scratchPage} onChange={setScratchPage} color={penColor} size={penSize} />
            </div>
          </div>
        )}
      </div>

      {/* Classroom Presentation Utilities */}
      <ClassroomUtilities />

      {/* Floating Top-Left Pill: Back + Title + Sync */}
      <div className="fixed top-3.5 left-3.5 z-30 flex items-center gap-1 px-1.5 py-1 rounded-xl studio-glass">
        <button
          id="btn-back-dashboard"
          onClick={closeNote}
          title="Back to My Notes"
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <input
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={() => void renameNote(note.id, titleDraft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          className="bg-transparent text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate max-w-[130px] sm:max-w-[220px] px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
        <span
          title={user ? (syncState === 'syncing' ? 'Syncing' : 'Synced to cloud') : 'Saved on device'}
          className="hidden sm:flex items-center px-1.5 text-[var(--text-muted)]"
        >
          {user ? <Cloud className="w-3.5 h-3.5 text-emerald-500" /> : <CloudOff className="w-3.5 h-3.5" />}
        </span>
      </div>

      {/* Floating Top-Right Pill: Mode, Split, Record, Share, Export, Theme */}
      <div className="fixed top-3.5 right-3.5 z-30 flex items-center gap-1 px-1.5 py-1 rounded-xl studio-glass">
        <button
          onClick={() =>
            void setNoteCanvasMode(note.canvasMode === 'infinite' ? 'slides' : 'infinite')
          }
          title={note.canvasMode === 'infinite' ? 'Infinite Canvas (click for Slides)' : 'Fixed Slides (click for Infinite)'}
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
            note.canvasMode === 'infinite'
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <InfinityIcon className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{note.canvasMode === 'infinite' ? 'Infinite' : 'Slides'}</span>
        </button>

        <button
          onClick={toggleSplitScreen}
          title="Split-Screen Board"
          className={`hidden md:inline-flex p-1.5 rounded-lg transition ${
            splitScreen
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <Columns2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => void toggleRecording()}
          title="Record Board + Audio"
          className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition ${
            isRecording
              ? 'bg-rose-500 text-white animate-pulse'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          {isRecording ? <Square className="w-3 h-3 fill-current" /> : <Video className="w-4 h-4 text-rose-500" />}
          {isRecording && (
            <span className="font-mono text-[11px]">
              {Math.floor(recordSeconds / 60)}:{String(recordSeconds % 60).padStart(2, '0')}
            </span>
          )}
        </button>

        <div className="relative">
          <button
            onClick={() => setOpenPopover(openPopover === 'export' ? null : 'export')}
            title="Export & Import"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
          >
            <Download className="w-4 h-4" />
          </button>
          {openPopover === 'export' && (
            <div className="absolute right-0 top-11 z-40 w-48 rounded-xl studio-glass p-1.5 text-xs">
              <button
                onClick={async () => {
                  setOpenPopover(null);
                  showToast('Exporting PDF...');
                  await exportNoteAsPdf(note, pages);
                  showToast('PDF downloaded');
                }}
                className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2 font-medium text-[var(--accent)]"
              >
                <FileText className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                onClick={async () => {
                  setOpenPopover(null);
                  await exportPageAsPng(note.title, page);
                  showToast('PNG downloaded');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2 text-[var(--text-primary)]"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                Export PNG
              </button>
              <button
                onClick={async () => {
                  setOpenPopover(null);
                  await exportPageAsSvg(note.title, page);
                  showToast('SVG downloaded');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2 text-[var(--text-primary)]"
              >
                <Shapes className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                Export SVG
              </button>
              <button
                onClick={() => {
                  setOpenPopover(null);
                  exportNoteBackupJson(note, pages);
                  showToast('Backup saved');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2 text-[var(--text-primary)]"
              >
                <FileJson className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                Backup (.json)
              </button>
              <button
                onClick={() => {
                  setOpenPopover(null);
                  pdfAppendRef.current?.click();
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center gap-2 border-t border-[var(--border-subtle)] mt-1 pt-2 text-[var(--text-primary)]"
              >
                <FileUp className="w-3.5 h-3.5 text-[var(--accent)]" />
                Append PDF
              </button>
            </div>
          )}
        </div>

        <ThemeToggleButton className="p-1.5" />

        <button
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard Shortcuts (?)"
          className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <button
          onClick={() => {
            if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
            else document.exitFullscreen?.().catch(() => {});
          }}
          title="Full screen (F)"
          className="hidden sm:inline-flex p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setShareModalOpen(true)}
          title="Live Student View & QR Share"
          className={`ml-0.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            note.isShared
              ? 'bg-emerald-500 text-white'
              : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]'
          }`}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{note.isShared ? 'Live' : 'Share'}</span>
        </button>
      </div>

      {/* Floating Bottom-Center Studio Tool Dock (Figma / Excalidraw style) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[96vw]">
        {/* Popovers appear cleanly ABOVE the bottom dock */}
        {openPopover === 'pen' && (
          <div className="mb-2.5 w-80 rounded-2xl studio-glass p-4 space-y-3 text-xs">
            <div className="grid grid-cols-5 gap-1">
              {(['pen', 'pencil', 'marker', 'brush', 'dashed'] as PenStyle[]).map((st) => (
                <button
                  key={st}
                  onClick={() => {
                    setPenStyle(st);
                    updateCurrentPreset({ penStyle: st });
                  }}
                  className={`py-1.5 rounded-lg capitalize font-medium transition ${
                    penStyle === st
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-1.5">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setPenColor(c);
                    updateCurrentPreset({ color: c });
                  }}
                  className={`w-6 h-6 rounded-full border border-[var(--border-strong)] transition ${
                    penColor === c ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-elevated)] scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={penColor}
                onChange={(e) => {
                  setPenColor(e.target.value);
                  updateCurrentPreset({ color: e.target.value });
                }}
                className="w-6 h-6 rounded cursor-pointer bg-transparent"
              />
            </div>

            <label className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-muted)]">Stroke ({penSize.toFixed(1)}px)</span>
              <input
                type="range"
                min={1}
                max={22}
                step={0.5}
                value={penSize}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setPenSize(v);
                  updateCurrentPreset({ strokeWidth: v });
                }}
                className="flex-1 accent-[var(--accent)]"
              />
            </label>

            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Shape Assist</span>
                <input
                  type="checkbox"
                  checked={shapeAssist}
                  onChange={(e) => setShapeAssist(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
              </label>
              {shapeAssist && (
                <label className="flex items-center justify-between cursor-pointer text-[var(--text-muted)]">
                  <span>Hold-to-Snap (safe for Bangla)</span>
                  <input
                    type="checkbox"
                    checked={shapeAssistHoldMode}
                    onChange={(e) => setShapeAssistHoldMode(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                </label>
              )}
              <label className="flex items-center justify-between cursor-pointer">
                <span>Stroke Smoothing</span>
                <input
                  type="checkbox"
                  checked={strokeSmoothing}
                  onChange={(e) => setStrokeSmoothing(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        )}

        {openPopover === 'highlighter' && (
          <div className="mb-2.5 w-72 rounded-2xl studio-glass p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2">
              {['#facc15', '#38bdf8', '#4ade80', '#fb7185', '#c084fc'].map((c) => (
                <button
                  key={c}
                  onClick={() => setHighlighterColor(c)}
                  className={`w-6 h-6 rounded-full border border-[var(--border-strong)] ${
                    highlighterColor === c ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-elevated)]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <label className="flex items-center gap-2">
              <span className="text-[var(--text-muted)]">Width</span>
              <input
                type="range"
                min={14}
                max={56}
                value={highlighterSize}
                onChange={(e) => setHighlighterSize(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
              <span>{highlighterSize}px</span>
            </label>
            <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <span>Snap to PDF text lines</span>
              <input
                type="checkbox"
                checked={highlighterPdfSnap}
                onChange={(e) => setHighlighterPdfSnap(e.target.checked)}
                className="accent-[var(--accent)]"
              />
            </label>
          </div>
        )}

        {openPopover === 'laser' && (
          <div className="mb-2.5 w-56 rounded-2xl studio-glass p-3 flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Laser color</span>
            <div className="flex gap-2">
              {['#ef4444', '#3b82f6', '#10b981', '#ec4899'].map((c) => (
                <button
                  key={c}
                  onClick={() => setLaserColor(c)}
                  className={`w-5 h-5 rounded-full ${laserColor === c ? 'ring-2 ring-[var(--text-primary)]' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        )}

        {openPopover === 'eraser' && (
          <div className="mb-2.5 w-72 rounded-2xl studio-glass p-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setEraserMode('partial')}
                className={`py-1.5 rounded-lg font-medium ${
                  eraserMode === 'partial'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                Partial
              </button>
              <button
                onClick={() => setEraserMode('whole')}
                className={`py-1.5 rounded-lg font-medium ${
                  eraserMode === 'whole'
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                Whole stroke
              </button>
            </div>
            <label className="flex items-center gap-2">
              <span className="text-[var(--text-muted)]">Size</span>
              <input
                type="range"
                min={10}
                max={80}
                value={eraserSize}
                onChange={(e) => setEraserSize(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]"
              />
              <span>{eraserSize}px</span>
            </label>
            <button
              onClick={() => {
                if (window.confirm('Clear all ink and objects on this page? (Undoable with Ctrl+Z)')) {
                  clearActivePage();
                  setOpenPopover(null);
                }
              }}
              className="w-full py-2 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-500 font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Page
            </button>
          </div>
        )}

        {openPopover === 'shapes' && (
          <div className="mb-2.5 w-[420px] max-w-[94vw] rounded-2xl studio-glass p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <input
                value={shapeSearch}
                onChange={(e) => setShapeSearch(e.target.value)}
                placeholder="Search shapes, logic gates, circuits, biology..."
                className="flex-1 px-3 py-1.5 rounded-lg studio-input text-xs"
              />
              <button
                onClick={() =>
                  setShapeFillColor(shapeFillColor === 'transparent' ? `${penColor}30` : 'transparent')
                }
                className={`px-2.5 py-1.5 rounded-lg font-medium border ${
                  shapeFillColor !== 'transparent'
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                Fill: {shapeFillColor === 'transparent' ? 'Off' : 'On'}
              </button>
            </div>

            {!shapeSearch && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {(['Basic', 'Math & Data', 'Logic Gates', 'Circuits', 'Biology'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setShapeCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg whitespace-nowrap font-medium ${
                      shapeCategory === cat
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {shapeKind === 'table' && (
              <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[var(--bg-surface)]">
                <span className="text-[var(--text-muted)]">Table size:</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={shapeTableRows}
                  onChange={(e) => setShapeTableDims(Number(e.target.value) || 3, shapeTableCols)}
                  className="w-12 px-2 py-1 rounded studio-input"
                />
                <span>×</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={shapeTableCols}
                  onChange={(e) => setShapeTableDims(shapeTableRows, Number(e.target.value) || 3)}
                  className="w-12 px-2 py-1 rounded studio-input"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 max-h-52 overflow-y-auto pr-1">
              {filteredShapes.map((s) => (
                <button
                  key={s.kind}
                  onClick={() => {
                    setShapeKind(s.kind);
                    setActiveTool('shape');
                    setOpenPopover(null);
                    showToast(`${s.label} selected`);
                  }}
                  className={`px-2.5 py-2 rounded-lg text-left font-medium border transition ${
                    shapeKind === s.kind
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="truncate">{s.label}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {openPopover === 'sticky' && (
          <div className="mb-2.5 w-56 rounded-2xl studio-glass p-3 flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Note color</span>
            <div className="flex gap-1.5">
              {STICKY_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setStickyColor(c);
                    setOpenPopover(null);
                  }}
                  className={`w-6 h-6 rounded-md ${stickyColor === c ? 'ring-2 ring-[var(--accent)]' : ''}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        )}

        {openPopover === 'toolbox' && (
          <div className="mb-2.5 w-[350px] max-w-[94vw] rounded-2xl studio-glass p-4 space-y-3 text-xs">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Geometry Instruments
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <ToolboxItem
                  active={geometry.ruler.active}
                  icon={<Ruler className="w-3.5 h-3.5" />}
                  label="Ruler"
                  onClick={() => {
                    updateGeometry('ruler', { active: !geometry.ruler.active });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={geometry.protractor.active}
                  icon={<Compass className="w-3.5 h-3.5" />}
                  label="Protractor"
                  onClick={() => {
                    updateGeometry('protractor', { active: !geometry.protractor.active });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={geometry.compass.active}
                  icon={<Compass className="w-3.5 h-3.5" />}
                  label="Compass"
                  onClick={() => {
                    updateGeometry('compass', { active: !geometry.compass.active });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={geometry.setSquare.active}
                  icon={<Triangle className="w-3.5 h-3.5" />}
                  label="Set Square"
                  onClick={() => {
                    updateGeometry('setSquare', { active: !geometry.setSquare.active });
                    setOpenPopover(null);
                  }}
                />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Math & STEM
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <ToolboxItem
                  active={false}
                  icon={<FunctionSquare className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  label="LaTeX Equation"
                  onClick={() => {
                    setOpenPopover(null);
                    setEquationModalOpen(true);
                  }}
                />
                <ToolboxItem
                  active={false}
                  icon={<LineChart className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  label="Graph Plotter"
                  onClick={() => {
                    setOpenPopover(null);
                    setGraphModalOpen(true);
                  }}
                />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Classroom Tools
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <ToolboxItem
                  active={classroom.curtain.active}
                  icon={<PanelTopClose className="w-3.5 h-3.5" />}
                  label="Screen Shade"
                  onClick={() => {
                    updateClassroom({ curtain: { ...classroom.curtain, active: !classroom.curtain.active } });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={classroom.spotlight.active}
                  icon={<Eye className="w-3.5 h-3.5" />}
                  label="Spotlight"
                  onClick={() => {
                    updateClassroom({ spotlight: { ...classroom.spotlight, active: !classroom.spotlight.active } });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={classroom.timerOpen}
                  icon={<Timer className="w-3.5 h-3.5" />}
                  label="Timer"
                  onClick={() => {
                    updateClassroom({ timerOpen: !classroom.timerOpen });
                    setOpenPopover(null);
                  }}
                />
                <ToolboxItem
                  active={classroom.calculatorOpen}
                  icon={<Calculator className="w-3.5 h-3.5" />}
                  label="Calculator"
                  onClick={() => {
                    updateClassroom({ calculatorOpen: !classroom.calculatorOpen });
                    setOpenPopover(null);
                  }}
                />
                <button
                  onClick={() => {
                    setOpenPopover(null);
                    cameraUploadRef.current?.click();
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--accent)]" /> Camera Photo
                </button>
              </div>
            </div>
          </div>
        )}

        {/* The Floating Dock Pill */}
        <div className="flex items-center gap-0.5 px-2 py-1.5 rounded-2xl studio-glass overflow-x-auto max-w-[96vw]">
          <ToolBtn active={activeTool === 'select'} label="Select (V)" onClick={() => handleToolClick('select')} icon={<MousePointer2 className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'lasso'} label="Lasso (A)" onClick={() => handleToolClick('lasso')} icon={<Lasso className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'hand'} label="Hand / Pan (Space)" onClick={() => handleToolClick('hand')} icon={<Hand className="w-4 h-4" />} />

          <div className="w-px h-5 bg-[var(--border-subtle)] mx-1 shrink-0" />

          <ToolBtn active={activeTool === 'pen'} label="Pen (P)" onClick={() => handleToolClick('pen', 'pen')} icon={<PenTool className="w-4 h-4" />} />

          {/* Compact 4 Quick Color Preset Dots */}
          <div className="flex items-center gap-1 px-1">
            {penPresets.map((pr, idx) => (
              <button
                key={pr.id}
                onClick={() => selectPenPreset(pr.id)}
                title={`${pr.label} (${idx + 1})`}
                className={`w-5 h-5 rounded-full flex items-center justify-center transition ${
                  activeTool === 'pen' && activePresetId === pr.id
                    ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)] scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full border border-black/25" style={{ backgroundColor: pr.color }} />
              </button>
            ))}
          </div>

          <ToolBtn active={activeTool === 'highlighter'} label="Highlighter (H)" onClick={() => handleToolClick('highlighter', 'highlighter')} icon={<Highlighter className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'eraser'} label="Eraser (E)" onClick={() => handleToolClick('eraser', 'eraser')} icon={<Eraser className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'laser'} label="Laser (L)" onClick={() => handleToolClick('laser', 'laser')} icon={<Sparkles className="w-4 h-4" />} />

          <div className="w-px h-5 bg-[var(--border-subtle)] mx-1 shrink-0" />

          <ToolBtn active={activeTool === 'shape'} label="STEM Shapes (S)" onClick={() => handleToolClick('shape', 'shapes')} icon={<Shapes className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'text'} label="Rich Text (T)" onClick={() => handleToolClick('text')} icon={<Type className="w-4 h-4" />} />
          <ToolBtn active={activeTool === 'sticky'} label="Sticky Note (N)" onClick={() => handleToolClick('sticky', 'sticky')} icon={<StickyNote className="w-4 h-4" />} />
          <ToolBtn active={false} label="Insert Picture" onClick={() => imgUploadRef.current?.click()} icon={<ImageIcon className="w-4 h-4" />} />
          <ToolBtn active={openPopover === 'toolbox'} label="Geometry & Classroom Toolbox" onClick={() => setOpenPopover(openPopover === 'toolbox' ? null : 'toolbox')} icon={<Wrench className="w-4 h-4" />} />

          <div className="w-px h-5 bg-[var(--border-subtle)] mx-1 shrink-0" />

          <ToolBtn active={false} label="Undo (Ctrl+Z)" onClick={undo} icon={<Undo2 className="w-4 h-4" />} />
          <ToolBtn active={false} label="Redo (Ctrl+Shift+Z)" onClick={redo} icon={<Redo2 className="w-4 h-4" />} />
        </div>
      </div>

      {/* Floating Bottom-Left Pill: Page Switcher + Background */}
      <div className="fixed bottom-4 left-3.5 z-20 hidden lg:flex items-center gap-1 px-1.5 py-1 rounded-xl studio-glass text-xs">
        <div className="relative">
          <button
            onClick={() => setOpenPopover(openPopover === 'bg' ? null : 'bg')}
            title="Page Background"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] flex items-center"
          >
            <span
              className="w-4 h-4 rounded-full border border-[var(--border-strong)]"
              style={{
                backgroundColor: BG_QUICK.find((b) => b.id === page.background)?.dot || '#0e1116',
              }}
            />
          </button>
          {openPopover === 'bg' && (
            <div className="absolute bottom-11 left-0 z-40 w-40 rounded-xl studio-glass p-1 space-y-0.5">
              {BG_QUICK.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    void setPageBackground(b.id);
                    setOpenPopover(null);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 ${
                    page.background === b.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full border border-[var(--border-strong)]" style={{ backgroundColor: b.dot }} />
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        <button
          disabled={activePageIndex === 0}
          onClick={() => setActivePageIndex(activePageIndex - 1)}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-30"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setAllPagesOpen(true)}
          title="All Pages (G)"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] font-medium text-[var(--text-primary)]"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>
            {activePageIndex + 1}/{pages.length}
          </span>
        </button>
        <button
          disabled={activePageIndex >= pages.length - 1}
          onClick={() => setActivePageIndex(activePageIndex + 1)}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-30"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => void addPage()}
          title="Add Page"
          className="p-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Floating Bottom-Right Pill: Zoom & Fit */}
      <div className="fixed bottom-4 right-3.5 z-20 hidden lg:flex items-center gap-0.5 px-1.5 py-1 rounded-xl studio-glass text-xs">
        <button
          onClick={() => setViewport(Math.max(0.25, zoom * 0.87), panX, panY)}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="w-10 text-center font-mono text-[11px] text-[var(--text-secondary)]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setViewport(Math.min(3.5, zoom * 1.15), panX, panY)}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => setFitMode(fitMode === 'page' ? 'width' : 'page')}
          className="ml-0.5 px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)] font-medium text-[var(--accent)]"
        >
          {fitMode === 'page' ? 'Fit' : 'Width'}
        </button>
      </div>

      {/* Compact Mobile Page Switcher Pill (visible < lg) */}
      <div className="fixed top-16 left-3.5 z-20 flex lg:hidden items-center gap-1 px-1.5 py-1 rounded-xl studio-glass text-xs">
        <button onClick={() => setAllPagesOpen(true)} className="px-2 py-0.5 font-medium">
          {activePageIndex + 1}/{pages.length}
        </button>
        <button onClick={() => void addPage()} className="p-1 rounded-lg text-[var(--accent)]">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <EquationModal />
      <GraphPlotterModal />
      <AllPagesModal />
      <LiveShareModal />

      <input ref={imgUploadRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) insertImageFile(f); }} />
      <input ref={cameraUploadRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) insertImageFile(f); }} />
      <input
        ref={pdfAppendRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          showToast('Importing PDF...');
          const imported = await importPdfFile(f);
          await appendPdfPagesToActiveNote(imported);
          showToast(`Added ${imported.length} pages`);
        }}
      />

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl studio-glass text-xs font-medium text-[var(--text-primary)]">
          {toast}
        </div>
      )}
    </div>
  );
};

const ToolBtn: React.FC<{
  active: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}> = ({ active, label, onClick, icon }) => (
  <button
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center transition ${
      active
        ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
    }`}
  >
    {icon}
  </button>
);

const ToolboxItem: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({ active, icon, label, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-3 py-2 rounded-lg border font-medium transition ${
      active
        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)]'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const SplitScratchCanvas: React.FC<{
  page: BoardPage;
  onChange: (p: BoardPage) => void;
  color: string;
  size: number;
}> = ({ page, onChange, color, size }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#11151d';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = 'rgba(148,163,184,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < c.width; x += 32) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
    }
    for (let y = 0; y < c.height; y += 32) {
      ctx.moveTo(0, y);
      ctx.lineTo(c.width, y);
    }
    ctx.stroke();

    for (const el of page.elements) {
      if (el.type !== 'stroke') continue;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      el.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }
  }, [page]);

  return (
    <canvas
      ref={ref}
      width={1000}
      height={1400}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 1000;
        const y = ((e.clientY - r.top) / r.height) * 1400;
        drawing.current = [{ x, y }];
      }}
      onPointerMove={(e) => {
        if (drawing.current.length === 0) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 1000;
        const y = ((e.clientY - r.top) / r.height) * 1400;
        drawing.current.push({ x, y });
        const ctx = ref.current?.getContext('2d');
        if (ctx && drawing.current.length > 1) {
          const prev = drawing.current[drawing.current.length - 2];
          ctx.strokeStyle = color;
          ctx.lineWidth = size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }}
      onPointerUp={() => {
        if (drawing.current.length === 0) return;
        const pts = [...drawing.current];
        drawing.current = [];
        onChange({
          ...page,
          elements: [
            ...page.elements,
            {
              id: makeId('sc'),
              type: 'stroke',
              x: 0,
              y: 0,
              width: 1000,
              height: 1400,
              rotation: 0,
              opacity: 1,
              color,
              strokeWidth: size,
              penStyle: 'pen',
              points: pts,
            },
          ],
        });
      }}
      className="w-full h-full object-contain canvas-touch-none cursor-crosshair"
    />
  );
};

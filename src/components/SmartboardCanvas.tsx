import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  FlipHorizontal,
  FlipVertical,
  Group,
  Italic,
  List,
  Lock,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { useBoardStore, makeId } from '../store/boardStore';
import type {
  BoardElement,
  BoardPage,
  ShapeElement,
  StickyElement,
  StrokeElement,
  StrokePoint,
  TextElement,
} from '../types/board';
import { renderPageToCanvas } from '../lib/canvasRenderer';
import {
  getPointsBounds,
  pointInPolygon,
  recognizeShapeAssist,
  smoothPoints,
} from '../lib/shapeAssist';
import { SHAPE_CATALOG } from '../lib/stemShapes';

interface LaserPoint {
  x: number;
  y: number;
  t: number;
}

interface SmartboardCanvasProps {
  page: BoardPage;
  canvasRefExternal?: React.RefObject<HTMLCanvasElement | null>;
  readOnly?: boolean;
  onSwipePage?: (dir: 'next' | 'prev') => void;
}

const QUICK_COLORS = ['#f3f6f0', '#0e1116', '#3b82f6', '#38bdf8', '#fb7185', '#facc15', '#a78bfa', '#34d399'];
const FONT_FAMILIES = [
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Hind Siliguri (বাংলা)', value: '"Hind Siliguri", sans-serif' },
  { label: 'Noto Sans Bengali', value: '"Noto Sans Bengali", sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
];

export const SmartboardCanvas: React.FC<SmartboardCanvasProps> = ({
  page,
  canvasRefExternal,
  readOnly = false,
  onSwipePage,
}) => {
  const {
    activeTool,
    penStyle,
    penColor,
    penSize,
    shapeAssist,
    shapeAssistHoldMode,
    strokeSmoothing,
    highlighterColor,
    highlighterSize,
    highlighterPdfSnap,
    laserColor,
    eraserMode,
    eraserSize,
    shapeKind,
    shapeFillColor,
    shapeTableRows,
    shapeTableCols,
    textFontFamily,
    textFontSize,
    stickyColor,
    selectedIds,
    zoom,
    panX,
    panY,
    fitMode,
    geometry,
    setSelectedIds,
    setViewport,
    addElement,
    updateElements,
    deleteSelected,
    duplicateSelected,
    bringSelectedToFront,
    sendSelectedToBack,
    toggleLockSelected,
    groupSelected,
    ungroupSelected,
    flipSelected,
    alignSelected,
  } = useBoardStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const internalCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = canvasRefExternal || internalCanvasRef;
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  // Mutable high-frequency refs for 60fps zero-lag drawing
  const activeStrokeRef = useRef<StrokeElement | null>(null);
  const draftShapeRef = useRef<ShapeElement | null>(null);
  const marqueeRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const lassoRef = useRef<StrokePoint[] | null>(null);
  const laserTrailRef = useRef<LaserPoint[]>([]);
  const stylusSeenRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdSnappedRef = useRef(false);
  const lastMovePosRef = useRef<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    mode: 'pan' | 'move' | 'resize' | 'rotate' | 'none';
    handle?: 'nw' | 'ne' | 'sw' | 'se';
    startScreenX: number;
    startScreenY: number;
    startCanvasX: number;
    startCanvasY: number;
    origPanX: number;
    origPanY: number;
    origElements: BoardElement[];
    origBox?: { x: number; y: number; w: number; h: number };
    centerX?: number;
    centerY?: number;
    startAngle?: number;
    hasMoved?: boolean;
  }>({
    mode: 'none',
    startScreenX: 0,
    startScreenY: 0,
    startCanvasX: 0,
    startCanvasY: 0,
    origPanX: 0,
    origPanY: 0,
    origElements: [],
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const touchSwipeStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  // Auto-fit viewport on page/fitMode change
  const fitPageToContainer = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const padX = 48;
    const padY = 88;
    const availW = Math.max(200, rect.width - padX);
    const availH = Math.max(200, rect.height - padY);
    const z =
      fitMode === 'width'
        ? availW / page.width
        : Math.min(availW / page.width, availH / page.height, 1.15);
    const clampedZ = Math.max(0.25, Math.min(2.5, z));
    const px = (rect.width - page.width * clampedZ) / 2;
    const py =
      page.height > 1200
        ? 24
        : Math.max(16, (rect.height - page.height * clampedZ) / 2);
    setViewport(clampedZ, px, py);
  }, [fitMode, page.width, page.height, setViewport]);

  useEffect(() => {
    fitPageToContainer();
    const onResize = () => fitPageToContainer();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitPageToContainer]);

  // Spacebar pan listener
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingId && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [editingId]);

  // Screen -> Page coordinate converter
  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - panX) / zoom,
        y: (clientY - rect.top - panY) / zoom,
      };
    },
    [panX, panY, zoom]
  );

  // Snap point to active virtual ruler top edge when drawing within 18px
  const snapToRulerIfNear = useCallback(
    (pt: StrokePoint): StrokePoint => {
      if (!geometry.ruler.active) return pt;
      const r = geometry.ruler;
      const dx = pt.x - r.x;
      const dy = pt.y - r.y;
      const cos = Math.cos(-r.rotation);
      const sin = Math.sin(-r.rotation);
      const localX = dx * cos - dy * sin;
      const localY = dx * sin + dy * cos;
      if (localX >= -20 && localX <= r.length + 20 && Math.abs(localY) <= 18) {
        const clampedX = Math.max(0, Math.min(r.length, localX));
        const cosFwd = Math.cos(r.rotation);
        const sinFwd = Math.sin(r.rotation);
        return {
          x: r.x + clampedX * cosFwd,
          y: r.y + clampedX * sinFwd,
          p: pt.p,
        };
      }
      return pt;
    },
    [geometry.ruler]
  );

  // Selection bounding box helper
  const getSelectionBox = useCallback(() => {
    if (selectedIds.length === 0) return null;
    const setIds = new Set(selectedIds);
    const els = page.elements.filter((e) => setIds.has(e.id));
    if (els.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const e of els) {
      minX = Math.min(minX, e.x);
      minY = Math.min(minY, e.y);
      maxX = Math.max(maxX, e.x + e.width);
      maxY = Math.max(maxY, e.y + e.height);
    }
    return { x: minX, y: minY, w: Math.max(20, maxX - minX), h: Math.max(20, maxY - minY), els };
  }, [page.elements, selectedIds]);

  // Main Canvas Render Loop
  const paintMainCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== page.width || canvas.height !== page.height) {
      canvas.width = page.width;
      canvas.height = page.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const liveElements = draftShapeRef.current
      ? { ...page, elements: [...page.elements, draftShapeRef.current] }
      : page;

    renderPageToCanvas(ctx, liveElements, activeStrokeRef.current, () => {
      setRenderTick((t) => t + 1);
    });
  }, [canvasRef, page]);

  useEffect(() => {
    paintMainCanvas();
  }, [paintMainCanvas, renderTick]);

  // Overlay Canvas Render Loop (Selection box, Lasso, Marquee, Laser Pointer at 60fps)
  const paintOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    if (canvas.width !== page.width || canvas.height !== page.height) {
      canvas.width = page.width;
      canvas.height = page.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Marquee box
    if (marqueeRef.current) {
      const m = marqueeRef.current;
      const x = Math.min(m.x1, m.x2);
      const y = Math.min(m.y1, m.y2);
      const w = Math.abs(m.x2 - m.x1);
      const h = Math.abs(m.y2 - m.y1);
      ctx.save();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    // 2. Lasso polygon
    if (lassoRef.current && lassoRef.current.length > 1) {
      const pts = lassoRef.current;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Selection bounding box + resize & rotate handles
    if (!readOnly && selectedIds.length > 0 && !editingId) {
      const box = getSelectionBox();
      if (box) {
        const pad = 6 / zoom;
        const bx = box.x - pad;
        const by = box.y - pad;
        const bw = box.w + pad * 2;
        const bh = box.h + pad * 2;
        const anyLocked = box.els.some((e) => e.locked);

        ctx.save();
        ctx.strokeStyle = anyLocked ? '#f59e0b' : '#3b82f6';
        ctx.lineWidth = 1.8 / zoom;
        if (anyLocked) ctx.setLineDash([5 / zoom, 4 / zoom]);
        ctx.strokeRect(bx, by, bw, bh);

        if (!anyLocked) {
          const hs = 9 / zoom;
          const handles = [
            [bx, by],
            [bx + bw, by],
            [bx, by + bh],
            [bx + bw, by + bh],
          ];
          ctx.fillStyle = '#0e1116';
          ctx.setLineDash([]);
          for (const [hx, hy] of handles) {
            ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
            ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
          }

          // Top rotation handle
          const rx = bx + bw / 2;
          const ry = by - 26 / zoom;
          ctx.beginPath();
          ctx.moveTo(bx + bw / 2, by);
          ctx.lineTo(rx, ry);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(rx, ry, 6 / zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 4. Fading glowing laser pointer trail
    const now = performance.now();
    laserTrailRef.current = laserTrailRef.current.filter((p) => now - p.t < 1500);
    if (laserTrailRef.current.length > 1) {
      const pts = laserTrailRef.current;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const age = (now - p1.t) / 1500;
        const alpha = Math.max(0, 1 - age);
        ctx.beginPath();
        ctx.strokeStyle = laserColor;
        ctx.shadowColor = laserColor;
        ctx.shadowBlur = 16;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(2, 9 * alpha);
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      // Bright laser tip
      const tip = pts[pts.length - 1];
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = laserColor;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [editingId, getSelectionBox, laserColor, page.height, page.width, readOnly, selectedIds.length, zoom]);

  // Continuous RAF only when laser trail is fading
  useEffect(() => {
    let rafId = 0;
    const loop = () => {
      paintOverlay();
      if (laserTrailRef.current.length > 0) {
        rafId = requestAnimationFrame(loop);
      }
    };
    paintOverlay();
    const kick = () => {
      if (!rafId) rafId = requestAnimationFrame(loop);
    };
    const interval = setInterval(() => {
      if (laserTrailRef.current.length > 0) kick();
    }, 32);
    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(interval);
    };
  }, [paintOverlay]);

  // Hit-test an element at (x, y)
  const hitTestElement = useCallback(
    (x: number, y: number): BoardElement | null => {
      for (let i = page.elements.length - 1; i >= 0; i--) {
        const el = page.elements[i];
        if (el.type === 'eraser-mask') continue;
        const tol = 10 / zoom;
        if (
          x >= el.x - tol &&
          x <= el.x + el.width + tol &&
          y >= el.y - tol &&
          y <= el.y + el.height + tol
        ) {
          return el;
        }
      }
      return null;
    },
    [page.elements, zoom]
  );

  // Whole-stroke eraser sweep
  const eraseWholeAtPoint = useCallback(
    (x: number, y: number) => {
      const r = Math.max(12, eraserSize / 2);
      const toRemove = new Set<string>();
      for (const el of page.elements) {
        if (el.locked || el.type === 'eraser-mask') continue;
        if (el.type === 'stroke' || el.type === 'highlighter') {
          for (const pt of el.points) {
            if (Math.hypot(pt.x - x, pt.y - y) <= r + el.strokeWidth / 2) {
              toRemove.add(el.id);
              break;
            }
          }
        } else {
          if (
            x >= el.x - r &&
            x <= el.x + el.width + r &&
            y >= el.y - r &&
            y <= el.y + el.height + r
          ) {
            toRemove.add(el.id);
          }
        }
      }
      if (toRemove.size > 0) {
        updateElements((els) => els.filter((e) => !toRemove.has(e.id)), true);
      }
    },
    [eraserSize, page.elements, updateElements]
  );

  // Check if pointer hits selection handles
  const hitTestSelectionHandles = useCallback(
    (x: number, y: number): { type: 'rotate' | 'resize' | 'inside'; handle?: 'nw' | 'ne' | 'sw' | 'se' } | null => {
      const box = getSelectionBox();
      if (!box) return null;
      const anyLocked = box.els.some((e) => e.locked);
      const pad = 6 / zoom;
      const bx = box.x - pad;
      const by = box.y - pad;
      const bw = box.w + pad * 2;
      const bh = box.h + pad * 2;
      const hitR = 14 / zoom;

      if (!anyLocked) {
        // Rotate handle
        if (Math.hypot(x - (bx + bw / 2), y - (by - 26 / zoom)) <= hitR) {
          return { type: 'rotate' };
        }
        const corners: Array<['nw' | 'ne' | 'sw' | 'se', number, number]> = [
          ['nw', bx, by],
          ['ne', bx + bw, by],
          ['sw', bx, by + bh],
          ['se', bx + bw, by + bh],
        ];
        for (const [h, cx, cy] of corners) {
          if (Math.hypot(x - cx, y - cy) <= hitR) {
            return { type: 'resize', handle: h };
          }
        }
      }
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
        return { type: 'inside' };
      }
      return null;
    },
    [getSelectionBox, zoom]
  );

  // Trigger Hold-to-Snap Shape Assist
  const triggerHoldShapeSnap = useCallback(() => {
    const stroke = activeStrokeRef.current;
    if (!stroke || stroke.type !== 'stroke') return;
    const assisted = recognizeShapeAssist(stroke.points);
    if (!assisted) return;
    holdSnappedRef.current = true;
    draftShapeRef.current = {
      id: makeId('el'),
      type: 'shape',
      shapeKind: assisted.shapeKind,
      x: assisted.x,
      y: assisted.y,
      width: assisted.width,
      height: assisted.height,
      rotation: 0,
      opacity: 1,
      color: stroke.color,
      fillColor: 'transparent',
      strokeWidth: stroke.strokeWidth,
      flipY: assisted.flipY,
      dashed: stroke.penStyle === 'dashed',
    };
    activeStrokeRef.current = null;
    paintMainCanvas();
  }, [paintMainCanvas]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (readOnly) {
      // Allow panning in read-only student live view
      dragStateRef.current = {
        mode: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: 0,
        startCanvasY: 0,
        origPanX: panX,
        origPanY: panY,
        origElements: [],
      };
      return;
    }

    if (editingId) return;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        zoom,
      };
      activeStrokeRef.current = null;
      return;
    }

    // Track stylus presence for palm rejection
    if (e.pointerType === 'pen') {
      stylusSeenRef.current = true;
    }

    // Back-of-Hand / Wide Palm Eraser detection on touchscreens & interactive flat panels
    const isBackOfHandEraser =
      (e.pointerType === 'touch' && (e.width > 34 || e.height > 34)) ||
      (e.pointerType === 'pen' && e.button === 5);

    // Stylus palm rejection: if stylus has been used, 1 finger pans instead of drawing
    const isStylusPalmPan =
      stylusSeenRef.current &&
      e.pointerType === 'touch' &&
      !isBackOfHandEraser &&
      (activeTool === 'pen' || activeTool === 'highlighter');

    if (e.pointerType === 'touch' && !isBackOfHandEraser) {
      touchSwipeStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    }

    const pt = toCanvasCoords(e.clientX, e.clientY);

    // Pan mode
    if (activeTool === 'hand' || spacePressed || e.button === 1 || isStylusPalmPan) {
      dragStateRef.current = {
        mode: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origPanX: panX,
        origPanY: panY,
        origElements: [],
      };
      return;
    }

    // Back-of-Hand or Active Eraser
    if (isBackOfHandEraser || activeTool === 'eraser') {
      if (!isBackOfHandEraser && eraserMode === 'whole') {
        eraseWholeAtPoint(pt.x, pt.y);
      } else {
        activeStrokeRef.current = {
          id: makeId('er'),
          type: 'eraser-mask',
          x: pt.x,
          y: pt.y,
          width: 1,
          height: 1,
          rotation: 0,
          opacity: 1,
          color: '#000',
          strokeWidth: isBackOfHandEraser ? Math.max(46, eraserSize * 1.6) : eraserSize,
          points: [{ x: pt.x, y: pt.y }],
        };
        paintMainCanvas();
      }
      return;
    }

    // Laser pointer
    if (activeTool === 'laser') {
      laserTrailRef.current.push({ x: pt.x, y: pt.y, t: performance.now() });
      paintOverlay();
      return;
    }

    // Pen or Highlighter
    if (activeTool === 'pen' || activeTool === 'highlighter') {
      holdSnappedRef.current = false;
      const startPt = activeTool === 'pen' ? snapToRulerIfNear({ x: pt.x, y: pt.y, p: e.pressure }) : { x: pt.x, y: pt.y };
      activeStrokeRef.current = {
        id: makeId('st'),
        type: activeTool === 'highlighter' ? 'highlighter' : 'stroke',
        x: startPt.x,
        y: startPt.y,
        width: 1,
        height: 1,
        rotation: 0,
        opacity: activeTool === 'highlighter' ? 0.34 : 1,
        color: activeTool === 'highlighter' ? highlighterColor : penColor,
        strokeWidth: activeTool === 'highlighter' ? highlighterSize : penSize,
        penStyle: activeTool === 'pen' ? penStyle : undefined,
        points: [startPt],
      };
      lastMovePosRef.current = { x: startPt.x, y: startPt.y };
      paintMainCanvas();
      return;
    }

    // Shapes tool (sticky)
    if (activeTool === 'shape') {
      draftShapeRef.current = {
        id: makeId('sh'),
        type: 'shape',
        shapeKind,
        x: pt.x,
        y: pt.y,
        width: 2,
        height: 2,
        rotation: 0,
        opacity: 1,
        color: penColor,
        fillColor: shapeFillColor,
        strokeWidth: Math.max(2, penSize),
        rows: shapeTableRows,
        cols: shapeTableCols,
      };
      dragStateRef.current = {
        mode: 'none',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startCanvasX: pt.x,
        startCanvasY: pt.y,
        origPanX: panX,
        origPanY: panY,
        origElements: [],
      };
      paintMainCanvas();
      return;
    }

    // Text tool
    if (activeTool === 'text') {
      const hit = hitTestElement(pt.x, pt.y);
      if (hit && hit.type === 'text') {
        setSelectedIds([hit.id]);
        setEditingId(hit.id);
        return;
      }
      const newText: TextElement = {
        id: makeId('tx'),
        type: 'text',
        x: pt.x,
        y: pt.y,
        width: 280,
        height: 60,
        rotation: 0,
        opacity: 1,
        text: '',
        color: penColor,
        fontSize: textFontSize,
        fontFamily: textFontFamily,
        align: 'left',
      };
      addElement(newText);
      setSelectedIds([newText.id]);
      setEditingId(newText.id);
      return;
    }

    // Sticky note tool
    if (activeTool === 'sticky') {
      const newSticky: StickyElement = {
        id: makeId('sn'),
        type: 'sticky',
        x: pt.x - 110,
        y: pt.y - 95,
        width: 220,
        height: 190,
        rotation: 0,
        opacity: 1,
        text: '',
        bgColor: stickyColor,
        textColor: '#111410',
        fontSize: 18,
        fontFamily: textFontFamily,
      };
      addElement(newSticky);
      setSelectedIds([newSticky.id]);
      setEditingId(newSticky.id);
      return;
    }

    // Freeform Lasso selection
    if (activeTool === 'lasso') {
      lassoRef.current = [{ x: pt.x, y: pt.y }];
      paintOverlay();
      return;
    }

    // Select & Transform
    if (activeTool === 'select') {
      const handleHit = hitTestSelectionHandles(pt.x, pt.y);
      const box = getSelectionBox();
      if (handleHit && box) {
        if (handleHit.type === 'rotate') {
          const cx = box.x + box.w / 2;
          const cy = box.y + box.h / 2;
          dragStateRef.current = {
            mode: 'rotate',
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origPanX: panX,
            origPanY: panY,
            origElements: JSON.parse(JSON.stringify(page.elements)),
            centerX: cx,
            centerY: cy,
            startAngle: Math.atan2(pt.y - cy, pt.x - cx),
            hasMoved: false,
          };
          return;
        }
        if (handleHit.type === 'resize') {
          dragStateRef.current = {
            mode: 'resize',
            handle: handleHit.handle,
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origPanX: panX,
            origPanY: panY,
            origElements: JSON.parse(JSON.stringify(page.elements)),
            origBox: { x: box.x, y: box.y, w: box.w, h: box.h },
            hasMoved: false,
          };
          return;
        }
        if (handleHit.type === 'inside') {
          dragStateRef.current = {
            mode: 'move',
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            startCanvasX: pt.x,
            startCanvasY: pt.y,
            origPanX: panX,
            origPanY: panY,
            origElements: JSON.parse(JSON.stringify(page.elements)),
            hasMoved: false,
          };
          return;
        }
      }

      const hit = hitTestElement(pt.x, pt.y);
      if (hit) {
        // Expand selection to entire group if grouped
        const groupIds = hit.groupId
          ? page.elements.filter((el) => el.groupId === hit.groupId).map((el) => el.id)
          : [hit.id];
        const nextSel = e.shiftKey
          ? Array.from(new Set([...selectedIds, ...groupIds]))
          : groupIds;
        setSelectedIds(nextSel);
        dragStateRef.current = {
          mode: 'move',
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          startCanvasX: pt.x,
          startCanvasY: pt.y,
          origPanX: panX,
          origPanY: panY,
          origElements: JSON.parse(JSON.stringify(page.elements)),
          hasMoved: false,
        };
      } else {
        setSelectedIds([]);
        marqueeRef.current = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
        paintOverlay();
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch zoom
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const currDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.max(
        0.25,
        Math.min(3, pinchStartRef.current.zoom * (currDist / (pinchStartRef.current.dist || 1)))
      );
      setViewport(nextZoom, panX, panY);
      return;
    }

    const drag = dragStateRef.current;
    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.startScreenX;
      const dy = e.clientY - drag.startScreenY;
      setViewport(zoom, drag.origPanX + dx, drag.origPanY + dy);
      return;
    }

    if (readOnly) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);

    // Whole stroke eraser continuous sweep
    if (activeTool === 'eraser' && eraserMode === 'whole' && e.buttons > 0) {
      eraseWholeAtPoint(pt.x, pt.y);
      return;
    }

    // Laser pointer
    if (activeTool === 'laser' && e.buttons > 0) {
      laserTrailRef.current.push({ x: pt.x, y: pt.y, t: performance.now() });
      paintOverlay();
      return;
    }

    // Active stroke drawing (Pen, Highlighter, Partial Eraser)
    if (activeStrokeRef.current) {
      const st = activeStrokeRef.current;
      const nextPt =
        st.type === 'stroke'
          ? snapToRulerIfNear({ x: pt.x, y: pt.y, p: e.pressure })
          : { x: pt.x, y: pt.y };
      const last = st.points[st.points.length - 1];
      if (!last || Math.hypot(nextPt.x - last.x, nextPt.y - last.y) >= 1.5) {
        st.points.push(nextPt);
        paintMainCanvas();
      }

      // Hold-to-Snap 500ms timer for Pen Shape Assist
      if (st.type === 'stroke' && shapeAssist && shapeAssistHoldMode) {
        const moved =
          lastMovePosRef.current &&
          Math.hypot(nextPt.x - lastMovePosRef.current.x, nextPt.y - lastMovePosRef.current.y);
        if (!moved || moved > 4) {
          lastMovePosRef.current = { x: nextPt.x, y: nextPt.y };
          if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
          holdTimerRef.current = setTimeout(() => {
            triggerHoldShapeSnap();
          }, 500);
        }
      }
      return;
    }

    // Draft Shape resizing
    if (draftShapeRef.current && e.buttons > 0) {
      let dx = pt.x - drag.startCanvasX;
      let dy = pt.y - drag.startCanvasY;
      if (e.shiftKey) {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * side;
        dy = Math.sign(dy || 1) * side;
      }
      const x = dx < 0 ? drag.startCanvasX + dx : drag.startCanvasX;
      const y = dy < 0 ? drag.startCanvasY + dy : drag.startCanvasY;
      const isLineLike =
        shapeKind === 'line' || shapeKind === 'arrow' || shapeKind === 'double-arrow';
      draftShapeRef.current = {
        ...draftShapeRef.current,
        x,
        y,
        width: Math.max(6, Math.abs(dx)),
        height: Math.max(6, Math.abs(dy)),
        flipX: isLineLike ? dx < 0 : false,
        flipY: isLineLike ? dy < 0 : false,
      };
      paintMainCanvas();
      return;
    }

    // Marquee selection
    if (marqueeRef.current) {
      marqueeRef.current.x2 = pt.x;
      marqueeRef.current.y2 = pt.y;
      paintOverlay();
      return;
    }

    // Lasso polygon
    if (lassoRef.current) {
      lassoRef.current.push({ x: pt.x, y: pt.y });
      paintOverlay();
      return;
    }

    // Move selected elements
    if (drag.mode === 'move') {
      const dx = pt.x - drag.startCanvasX;
      const dy = pt.y - drag.startCanvasY;
      if (Math.hypot(dx, dy) > 2) drag.hasMoved = true;
      const selSet = new Set(selectedIds);
      const updated = drag.origElements.map((el) => {
        if (!selSet.has(el.id) || el.locked) return el;
        if (el.type === 'stroke' || el.type === 'highlighter' || el.type === 'eraser-mask') {
          return {
            ...el,
            x: el.x + dx,
            y: el.y + dy,
            points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
          };
        }
        return { ...el, x: el.x + dx, y: el.y + dy };
      });
      updateElements(() => updated, false);
      return;
    }

    // Resize selected elements
    if (drag.mode === 'resize' && drag.origBox) {
      drag.hasMoved = true;
      const ob = drag.origBox;
      let nx = ob.x;
      let ny = ob.y;
      let nw = ob.w;
      let nh = ob.h;
      const dx = pt.x - drag.startCanvasX;
      const dy = pt.y - drag.startCanvasY;
      if (drag.handle === 'se') {
        nw = Math.max(20, ob.w + dx);
        nh = Math.max(20, ob.h + dy);
      } else if (drag.handle === 'sw') {
        nx = ob.x + dx;
        nw = Math.max(20, ob.w - dx);
        nh = Math.max(20, ob.h + dy);
      } else if (drag.handle === 'ne') {
        ny = ob.y + dy;
        nw = Math.max(20, ob.w + dx);
        nh = Math.max(20, ob.h - dy);
      } else if (drag.handle === 'nw') {
        nx = ob.x + dx;
        ny = ob.y + dy;
        nw = Math.max(20, ob.w - dx);
        nh = Math.max(20, ob.h - dy);
      }
      if (e.shiftKey) {
        const ratio = ob.w / (ob.h || 1);
        nh = nw / ratio;
      }
      const sx = nw / (ob.w || 1);
      const sy = nh / (ob.h || 1);
      const selSet = new Set(selectedIds);
      const updated = drag.origElements.map((el) => {
        if (!selSet.has(el.id) || el.locked) return el;
        const ex = nx + (el.x - ob.x) * sx;
        const ey = ny + (el.y - ob.y) * sy;
        const ew = Math.max(8, el.width * sx);
        const eh = Math.max(8, el.height * sy);
        if (el.type === 'stroke' || el.type === 'highlighter' || el.type === 'eraser-mask') {
          return {
            ...el,
            x: ex,
            y: ey,
            width: ew,
            height: eh,
            points: el.points.map((p) => ({
              ...p,
              x: nx + (p.x - ob.x) * sx,
              y: ny + (p.y - ob.y) * sy,
            })),
          };
        }
        return { ...el, x: ex, y: ey, width: ew, height: eh };
      });
      updateElements(() => updated, false);
      return;
    }

    // Rotate selected elements
    if (drag.mode === 'rotate' && drag.centerX !== undefined && drag.centerY !== undefined) {
      drag.hasMoved = true;
      const angle = Math.atan2(pt.y - drag.centerY, pt.x - drag.centerX);
      const delta = angle - (drag.startAngle || 0);
      const selSet = new Set(selectedIds);
      const updated = drag.origElements.map((el) =>
        selSet.has(el.id) && !el.locked ? { ...el, rotation: (el.rotation || 0) + delta } : el
      );
      updateElements(() => updated, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchStartRef.current = null;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    // Quick sideways tablet swipe to switch pages
    if (
      touchSwipeStartRef.current &&
      e.pointerType === 'touch' &&
      dragStateRef.current.mode === 'pan' &&
      onSwipePage
    ) {
      const dt = Date.now() - touchSwipeStartRef.current.t;
      const dx = e.clientX - touchSwipeStartRef.current.x;
      const dy = e.clientY - touchSwipeStartRef.current.y;
      if (dt < 260 && Math.abs(dx) > 95 && Math.abs(dy) < 50) {
        onSwipePage(dx < 0 ? 'next' : 'prev');
      }
      touchSwipeStartRef.current = null;
    }

    // Finish active stroke (Pen, Highlighter, Partial Eraser)
    if (activeStrokeRef.current) {
      const st = activeStrokeRef.current;
      activeStrokeRef.current = null;
      const pts = strokeSmoothing && st.type === 'stroke' ? smoothPoints(st.points) : st.points;
      const bounds = getPointsBounds(pts);

      // Smart PDF Highlighter Text-Line Snapping!
      if (st.type === 'highlighter' && highlighterPdfSnap && page.pdfTextBoxes && page.pdfTextBoxes.length > 0) {
        const overlapping = page.pdfTextBoxes.filter(
          (tb) =>
            tb.x + tb.width >= bounds.minX &&
            tb.x <= bounds.maxX &&
            tb.y + tb.height >= bounds.minY - 8 &&
            tb.y <= bounds.maxY + 8
        );
        if (overlapping.length > 0) {
          const minX = Math.max(bounds.minX, Math.min(...overlapping.map((b) => b.x)));
          const maxX = Math.min(bounds.maxX, Math.max(...overlapping.map((b) => b.x + b.width)));
          const avgMidY =
            overlapping.reduce((acc, b) => acc + (b.y + b.height / 2), 0) / overlapping.length;
          const avgH =
            overlapping.reduce((acc, b) => acc + b.height, 0) / overlapping.length;
          const snapped: StrokeElement = {
            ...st,
            x: minX,
            y: avgMidY - avgH / 2,
            width: Math.max(12, maxX - minX),
            height: avgH,
            strokeWidth: Math.max(14, avgH * 1.05),
            points: [
              { x: minX, y: avgMidY },
              { x: Math.max(minX + 12, maxX), y: avgMidY },
            ],
          };
          addElement(snapped);
          return;
        }
      }

      // Instant Shape Assist (when Hold-to-Snap is disabled)
      if (st.type === 'stroke' && shapeAssist && !shapeAssistHoldMode) {
        const assisted = recognizeShapeAssist(pts);
        if (assisted) {
          addElement({
            id: makeId('sh'),
            type: 'shape',
            shapeKind: assisted.shapeKind,
            x: assisted.x,
            y: assisted.y,
            width: assisted.width,
            height: assisted.height,
            rotation: 0,
            opacity: 1,
            color: st.color,
            fillColor: 'transparent',
            strokeWidth: st.strokeWidth,
            flipY: assisted.flipY,
            dashed: st.penStyle === 'dashed',
          });
          return;
        }
      }

      addElement({
        ...st,
        points: pts,
        x: bounds.minX,
        y: bounds.minY,
        width: bounds.width,
        height: bounds.height,
      });
      return;
    }

    // Finish Shape (either dragged, tapped for default size, or created by Hold-to-Snap)
    if (draftShapeRef.current) {
      const sh = draftShapeRef.current;
      draftShapeRef.current = null;
      if (!holdSnappedRef.current && sh.width < 12 && sh.height < 12) {
        const catalog = SHAPE_CATALOG.find((c) => c.kind === sh.shapeKind);
        const dw = catalog?.defaultW || 160;
        const dh = catalog?.defaultH || 120;
        addElement({ ...sh, x: sh.x - dw / 2, y: sh.y - dh / 2, width: dw, height: dh });
      } else {
        addElement(sh);
      }
      holdSnappedRef.current = false;
      return;
    }

    // Finish Marquee selection
    if (marqueeRef.current) {
      const m = marqueeRef.current;
      marqueeRef.current = null;
      const x1 = Math.min(m.x1, m.x2);
      const y1 = Math.min(m.y1, m.y2);
      const x2 = Math.max(m.x1, m.x2);
      const y2 = Math.max(m.y1, m.y2);
      const hits = page.elements
        .filter(
          (el) =>
            el.type !== 'eraser-mask' &&
            el.x + el.width >= x1 &&
            el.x <= x2 &&
            el.y + el.height >= y1 &&
            el.y <= y2
        )
        .map((el) => el.id);
      setSelectedIds(hits);
      paintOverlay();
      return;
    }

    // Finish Freeform Lasso selection
    if (lassoRef.current) {
      const poly = lassoRef.current;
      lassoRef.current = null;
      if (poly.length > 4) {
        const hits = page.elements
          .filter((el) => {
            if (el.type === 'eraser-mask') return false;
            const cx = el.x + el.width / 2;
            const cy = el.y + el.height / 2;
            return pointInPolygon(cx, cy, poly);
          })
          .map((el) => el.id);
        setSelectedIds(hits);
      }
      paintOverlay();
      return;
    }

    // Commit transform history on move/resize/rotate end
    const drag = dragStateRef.current;
    if ((drag.mode === 'move' || drag.mode === 'resize' || drag.mode === 'rotate') && drag.hasMoved) {
      // Push original snapshot to undo stack cleanly
      const currentEls = useBoardStore.getState().pages[useBoardStore.getState().activePageIndex]?.elements;
      if (currentEls) {
        useBoardStore.setState((s) => {
          const h = s.history[page.id] || { past: [], future: [] };
          return {
            history: {
              ...s.history,
              [page.id]: {
                past: [...h.past.slice(-60), drag.origElements],
                future: [],
              },
            },
          };
        });
      }
    }
    dragStateRef.current.mode = 'none';
  };

  // Mouse wheel zoom (Ctrl/Meta) or vertical scroll in infinite mode
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      const nextZoom = Math.max(0.25, Math.min(3.5, zoom * factor));
      setViewport(nextZoom, panX, panY);
    } else {
      setViewport(zoom, panX - e.deltaX * 0.7, panY - e.deltaY * 0.7);
    }
  };

  // Double-click to edit existing text or sticky note
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    const hit = hitTestElement(pt.x, pt.y);
    if (hit && (hit.type === 'text' || hit.type === 'sticky')) {
      setSelectedIds([hit.id]);
      setEditingId(hit.id);
    }
  };

  // Drag-and-drop image upload directly onto canvas
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (readOnly) return;
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxW = 520;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        const pt = toCanvasCoords(e.clientX, e.clientY);
        addElement({
          id: makeId('img'),
          type: 'image',
          x: pt.x - w / 2,
          y: pt.y - h / 2,
          width: w,
          height: h,
          rotation: 0,
          opacity: 1,
          src,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const editingElement: TextElement | StickyElement | undefined = editingId
    ? page.elements.find(
        (e): e is TextElement | StickyElement =>
          e.id === editingId && (e.type === 'text' || e.type === 'sticky')
      )
    : undefined;

  const selectionBox = !readOnly && selectedIds.length > 0 && !editingId ? getSelectionBox() : null;
  const firstSelected = selectionBox?.els[0];
  const anySelectedLocked = selectionBox?.els.some((e) => e.locked);
  const anySelectedGrouped = selectionBox?.els.some((e) => Boolean(e.groupId));

  const cursorClass =
    readOnly || activeTool === 'hand' || spacePressed
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'text'
      ? 'cursor-text'
      : activeTool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={`relative flex-1 w-full h-full overflow-hidden canvas-touch-none bg-[var(--bg-canvas-well)] ${cursorClass}`}
    >
      {/* Transformed Page Surface */}
      <div
        style={{
          transform: `translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`,
          transformOrigin: '0 0',
          width: page.width,
          height: page.height,
        }}
        className="relative shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/12 rounded-sm"
      >
        <canvas
          ref={canvasRef}
          width={page.width}
          height={page.height}
          className="absolute inset-0 block"
        />
        <canvas
          ref={overlayCanvasRef}
          width={page.width}
          height={page.height}
          className="absolute inset-0 block pointer-events-none"
        />

        {/* Inline Rich Text / Sticky Editor */}
        {editingElement && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: editingElement.x,
              top: editingElement.y,
              width: Math.max(220, editingElement.width),
              minHeight: Math.max(52, editingElement.height),
            }}
            className="absolute z-30"
          >
            {/* Floating Rich Text Formatting Bar */}
            {editingElement.type === 'text' && (
              <div className="absolute -top-12 left-0 flex items-center gap-1 px-2 py-1.5 rounded-xl studio-glass shadow-2xl whitespace-nowrap">
                <select
                  value={editingElement.fontFamily}
                  onChange={(e) =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, fontFamily: e.target.value }
                          : el
                      )
                    )
                  }
                  className="bg-[#0e1116] text-white text-xs rounded-lg px-2 py-1 border border-white/10"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={12}
                  max={96}
                  value={editingElement.fontSize}
                  onChange={(e) =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, fontSize: Number(e.target.value) || 24 }
                          : el
                      )
                    )
                  }
                  className="w-14 bg-[#0e1116] text-white text-xs rounded-lg px-2 py-1 border border-white/10"
                />
                <button
                  onClick={() =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, bold: !el.bold }
                          : el
                      )
                    )
                  }
                  className={`p-1.5 rounded-lg ${editingElement.bold ? 'bg-[var(--accent)] text-white' : 'text-white hover:bg-white/10'}`}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, italic: !el.italic }
                          : el
                      )
                    )
                  }
                  className={`p-1.5 rounded-lg ${editingElement.italic ? 'bg-[var(--accent)] text-white' : 'text-white hover:bg-white/10'}`}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, underline: !el.underline }
                          : el
                      )
                    )
                  }
                  className={`p-1.5 rounded-lg ${editingElement.underline ? 'bg-[var(--accent)] text-white' : 'text-white hover:bg-white/10'}`}
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() =>
                    updateElements((els) =>
                      els.map((el) =>
                        el.id === editingElement.id && el.type === 'text'
                          ? { ...el, bulleted: !el.bulleted }
                          : el
                      )
                    )
                  }
                  className={`p-1.5 rounded-lg ${editingElement.bulleted ? 'bg-[var(--accent)] text-white' : 'text-white hover:bg-white/10'}`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                {(['left', 'center', 'right'] as const).map((al) => (
                  <button
                    key={al}
                    onClick={() =>
                      updateElements((els) =>
                        els.map((el) =>
                          el.id === editingElement.id && el.type === 'text'
                            ? { ...el, align: al }
                            : el
                        )
                      )
                    }
                    className={`p-1.5 rounded-lg ${editingElement.align === al ? 'bg-[var(--accent)] text-white' : 'text-white hover:bg-white/10'}`}
                  >
                    {al === 'left' ? (
                      <AlignLeft className="w-3.5 h-3.5" />
                    ) : al === 'center' ? (
                      <AlignCenter className="w-3.5 h-3.5" />
                    ) : (
                      <AlignRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                ))}
                <button
                  onClick={() => setEditingId(null)}
                  className="ml-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-white text-xs font-bold"
                >
                  Done
                </button>
              </div>
            )}

            <textarea
              autoFocus
              value={editingElement.text}
              placeholder={editingElement.type === 'sticky' ? 'Write a formula or note...' : 'Type here (English / বাংলা)...'}
              onChange={(e) => {
                const val = e.target.value;
                const lines = val.split('\n').length;
                updateElements(
                  (els) =>
                    els.map((el) => {
                      if (el.id !== editingElement.id) return el;
                      if (el.type === 'text') {
                        return {
                          ...el,
                          text: val,
                          height: Math.max(52, lines * el.fontSize * 1.45 + 16),
                        };
                      }
                      if (el.type === 'sticky') {
                        return { ...el, text: val };
                      }
                      return el;
                    }),
                  false
                );
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditingId(null);
              }}
              onBlur={(e) => {
                // Keep open when interacting with formatting controls inside wrapper
                if (e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) return;
                setEditingId(null);
              }}
              style={{
                width: '100%',
                minHeight: editingElement.height,
                fontSize: editingElement.fontSize,
                fontFamily: editingElement.fontFamily,
                color: editingElement.type === 'sticky' ? editingElement.textColor : editingElement.color,
                backgroundColor: editingElement.type === 'sticky' ? editingElement.bgColor : 'rgba(20,23,18,0.65)',
                fontWeight: editingElement.type === 'text' && editingElement.bold ? 700 : 500,
                fontStyle: editingElement.type === 'text' && editingElement.italic ? 'italic' : 'normal',
                textAlign: editingElement.type === 'text' ? editingElement.align || 'left' : 'left',
              }}
              className="p-3 rounded-lg border-2 border-[var(--accent)] focus:outline-none resize"
            />
          </div>
        )}
      </div>

      {/* Floating Contextual Action Bar above Selection */}
      {selectionBox && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: Math.max(
              12,
              Math.min(
                (containerRef.current?.clientWidth || 1000) - 420,
                panX + (selectionBox.x + selectionBox.w / 2) * zoom - 200
              )
            ),
            top: Math.max(12, panY + selectionBox.y * zoom - 62),
          }}
          className="absolute z-30 flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-2xl studio-glass shadow-2xl"
        >
          {/* Color swatches */}
          <div className="flex items-center gap-1 pr-1.5 border-r border-white/10">
            {QUICK_COLORS.slice(0, 5).map((c) => (
              <button
                key={c}
                title={`Color ${c}`}
                onClick={() => {
                  const setIds = new Set(selectedIds);
                  updateElements((els) =>
                    els.map((el) => {
                      if (!setIds.has(el.id) || el.locked) return el;
                      if ('color' in el) return { ...el, color: c };
                      if (el.type === 'sticky') return { ...el, bgColor: c };
                      return el;
                    })
                  );
                }}
                className="w-4 h-4 rounded-full border border-white/25 hover:scale-125 transition"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          {/* Stroke width */}
          {firstSelected && ('strokeWidth' in firstSelected) && (
            <input
              type="range"
              min={1}
              max={18}
              value={firstSelected.strokeWidth}
              title="Stroke thickness"
              onChange={(e) => {
                const v = Number(e.target.value);
                const setIds = new Set(selectedIds);
                updateElements((els) =>
                  els.map((el) =>
                    setIds.has(el.id) && !el.locked && 'strokeWidth' in el
                      ? { ...el, strokeWidth: v }
                      : el
                  )
                );
              }}
              className="w-16 accent-[var(--accent)]"
            />
          )}

          {/* Fill toggle for shapes */}
          {firstSelected?.type === 'shape' && (
            <button
              title="Toggle shape fill"
              onClick={() => {
                const setIds = new Set(selectedIds);
                updateElements((els) =>
                  els.map((el) => {
                    if (!setIds.has(el.id) || el.locked || el.type !== 'shape') return el;
                    const nextFill =
                      el.fillColor && el.fillColor !== 'transparent'
                        ? 'transparent'
                        : `${el.color}33`;
                    return { ...el, fillColor: nextFill };
                  })
                );
              }}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/8 hover:bg-white/15 text-[#e2e8df]"
            >
              Fill
            </button>
          )}

          {/* Layer & Transform Actions */}
          <button
            title="Duplicate"
            onClick={duplicateSelected}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            title="Bring to front"
            onClick={bringSelectedToFront}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
          >
            <ArrowUpToLine className="w-3.5 h-3.5" />
          </button>
          <button
            title="Send to back"
            onClick={sendSelectedToBack}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
          </button>
          <button
            title="Flip horizontal"
            onClick={() => flipSelected('x')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            title="Flip vertical"
            onClick={() => flipSelected('y')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
          >
            <FlipVertical className="w-3.5 h-3.5" />
          </button>
          {selectedIds.length > 1 && (
            <>
              <button
                title={anySelectedGrouped ? 'Ungroup' : 'Group'}
                onClick={anySelectedGrouped ? ungroupSelected : groupSelected}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--accent)]"
              >
                {anySelectedGrouped ? <Ungroup className="w-3.5 h-3.5" /> : <Group className="w-3.5 h-3.5" />}
              </button>
              <button
                title="Align center"
                onClick={() => alignSelected('center')}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#dce3d8]"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            title={anySelectedLocked ? 'Unlock' : 'Lock position'}
            onClick={toggleLockSelected}
            className={`p-1.5 rounded-lg hover:bg-white/10 ${anySelectedLocked ? 'text-amber-400' : 'text-[#dce3d8]'}`}
          >
            {anySelectedLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          </button>
          <button
            title="Delete"
            onClick={deleteSelected}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

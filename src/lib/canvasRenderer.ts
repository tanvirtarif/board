import katex from 'katex';
import type {
  BoardElement,
  BoardPage,
  EquationElement,
  GraphElement,
  ImageElement,
  PageBackground,
  StickyElement,
  StrokeElement,
  TextElement,
} from '../types/board';
import { renderShapeOnCanvas } from './stemShapes';

const imageCache = new Map<string, HTMLImageElement>();
const katexImgCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const existing = imageCache.get(src);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  imageCache.set(src, img);
  return null;
}

export function getBackgroundPalette(bg: PageBackground) {
  switch (bg) {
    case 'white':
      return { fill: '#ffffff', grid: 'rgba(15,23,42,0.08)', line: 'rgba(59,130,246,0.22)', isDark: false };
    case 'grid':
      return { fill: '#fbfcf8', grid: 'rgba(15,23,42,0.1)', line: 'rgba(15,23,42,0.1)', isDark: false };
    case 'lined':
      return { fill: '#fefdf7', grid: 'rgba(59,130,246,0.22)', line: 'rgba(239,68,68,0.28)', isDark: false };
    case 'dark-grid':
      return { fill: '#111410', grid: 'rgba(148, 163, 184, 0.12)', line: 'rgba(255,255,255,0.08)', isDark: true };
    case 'green':
      return { fill: '#143326', grid: 'rgba(255,255,255,0.08)', line: 'rgba(255,255,255,0.08)', isDark: true };
    case 'dots':
      return { fill: '#10130f', grid: 'rgba(148, 163, 184, 0.28)', line: 'rgba(255,255,255,0.12)', isDark: true };
    case 'black':
    default:
      return { fill: '#0e1116', grid: 'rgba(255,255,255,0.06)', line: 'rgba(255,255,255,0.06)', isDark: true };
  }
}

export function drawPageBackground(
  ctx: CanvasRenderingContext2D,
  bg: PageBackground,
  width: number,
  height: number,
  pdfBgDataUrl?: string,
  onImageLoad?: () => void
) {
  const pal = getBackgroundPalette(bg);
  ctx.fillStyle = pal.fill;
  ctx.fillRect(0, 0, width, height);

  if (pdfBgDataUrl) {
    const img = getCachedImage(pdfBgDataUrl, onImageLoad);
    if (img) {
      ctx.drawImage(img, 0, 0, width, height);
      return;
    }
  }

  if (bg === 'grid' || bg === 'dark-grid') {
    const step = 36;
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (bg === 'lined') {
    const step = 38;
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 72; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    // Red margin line
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(110, height);
    ctx.stroke();
  } else if (bg === 'dots') {
    const step = 32;
    ctx.fillStyle = pal.grid;
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.fillRect(x - 1, y - 1, 2.2, 2.2);
      }
    }
  } else if (bg === 'green') {
    // Subtle chalkboard vignette
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.1,
      width / 2,
      height / 2,
      width * 0.72
    );
    grad.addColorStop(0, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

export function drawStrokeElement(ctx: CanvasRenderingContext2D, el: StrokeElement) {
  const pts = el.points;
  if (!pts || pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.type === 'eraser-mask') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = el.strokeWidth;
  } else if (el.type === 'highlighter') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.globalAlpha = el.opacity ?? 0.34;
    ctx.lineCap = 'butt';
  } else {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.globalAlpha = el.opacity ?? 1;
    if (el.penStyle === 'dashed') {
      ctx.setLineDash([el.strokeWidth * 3.2, el.strokeWidth * 2.2]);
    } else if (el.penStyle === 'pencil') {
      ctx.globalAlpha = (el.opacity ?? 1) * 0.72;
      ctx.shadowColor = el.color;
      ctx.shadowBlur = 0.6;
    } else if (el.penStyle === 'marker') {
      ctx.globalAlpha = (el.opacity ?? 1) * 0.86;
      ctx.lineWidth = el.strokeWidth * 1.45;
      ctx.lineCap = 'square';
    }
  }

  // Pressure-tapered brush rendering
  if (el.type === 'stroke' && el.penStyle === 'brush' && pts.length > 2) {
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const pressure = curr.p && curr.p > 0 ? curr.p : 0.5 + 0.35 * Math.sin((i / pts.length) * Math.PI);
      ctx.beginPath();
      ctx.lineWidth = Math.max(1, el.strokeWidth * (0.45 + pressure * 1.25));
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.beginPath();
  if (pts.length === 1) {
    ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = el.type === 'eraser-mask' ? '#000' : el.color;
    ctx.fill();
  } else {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTextElement(ctx: CanvasRenderingContext2D, el: TextElement) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const weight = el.bold ? '700' : '500';
  const style = el.italic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${el.fontSize}px ${el.fontFamily || 'Inter, Hind Siliguri, sans-serif'}`;
  ctx.fillStyle = el.color;
  ctx.textBaseline = 'top';
  ctx.textAlign = el.align || 'left';

  const lines = (el.text || '').split('\n');
  const lineH = el.fontSize * 1.38;
  const startX = el.align === 'center' ? 0 : el.align === 'right' ? hw - 6 : -hw + 6;
  let y = -hh + 6;

  for (const rawLine of lines) {
    const line = el.bulleted && rawLine.trim() ? `• ${rawLine}` : rawLine;
    ctx.fillText(line, startX, y, Math.max(40, el.width - 12));
    if (el.underline && line) {
      const metrics = ctx.measureText(line);
      const uw = Math.min(metrics.width, Math.max(40, el.width - 12));
      const ux =
        el.align === 'center' ? -uw / 2 : el.align === 'right' ? startX - uw : startX;
      ctx.beginPath();
      ctx.strokeStyle = el.color;
      ctx.lineWidth = Math.max(1.2, el.fontSize * 0.06);
      ctx.moveTo(ux, y + el.fontSize + 2);
      ctx.lineTo(ux + uw, y + el.fontSize + 2);
      ctx.stroke();
    }
    y += lineH;
  }
}

function drawStickyElement(ctx: CanvasRenderingContext2D, el: StickyElement) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const fold = 20;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = el.bgColor;
  ctx.beginPath();
  ctx.moveTo(-hw + 8, -hh);
  ctx.lineTo(hw - 8, -hh);
  ctx.quadraticCurveTo(hw, -hh, hw, -hh + 8);
  ctx.lineTo(hw, hh - fold);
  ctx.lineTo(hw - fold, hh);
  ctx.lineTo(-hw + 8, hh);
  ctx.quadraticCurveTo(-hw, hh, -hw, hh - 8);
  ctx.lineTo(-hw, -hh + 8);
  ctx.quadraticCurveTo(-hw, -hh, -hw + 8, -hh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Folded corner
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(hw - fold, hh);
  ctx.lineTo(hw - fold, hh - fold);
  ctx.lineTo(hw, hh - fold);
  ctx.closePath();
  ctx.fill();

  // Wrapped text
  ctx.fillStyle = el.textColor || '#111410';
  ctx.font = `500 ${el.fontSize || 18}px ${el.fontFamily || 'Inter, Hind Siliguri, sans-serif'}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const pad = 16;
  const maxW = Math.max(40, el.width - pad * 2);
  const lineH = (el.fontSize || 18) * 1.4;
  let y = -hh + pad;
  const paragraphs = (el.text || '').split('\n');
  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxW && current) {
        ctx.fillText(current, -hw + pad, y);
        y += lineH;
        current = word;
      } else {
        current = test;
      }
    }
    ctx.fillText(current, -hw + pad, y);
    y += lineH;
    if (y > hh - pad) break;
  }
}

export function evaluateMathExpression(expr: string, x: number): number {
  const cleaned = expr
    .toLowerCase()
    .replace(/^y\s*=\s*/, '')
    .replace(/\s+/g, '')
    .replace(/\bpi\b/g, `(${Math.PI})`)
    .replace(/\be\b/g, `(${Math.E})`)
    .replace(/(\d)(x|\()/g, '$1*$2')
    .replace(/(x|\))(\d|\()/g, '$1*$2')
    .replace(/\^/g, '**')
    .replace(/\bsin\(/g, 'Math.sin(')
    .replace(/\bcos\(/g, 'Math.cos(')
    .replace(/\btan\(/g, 'Math.tan(')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\babs\(/g, 'Math.abs(')
    .replace(/\blog\(/g, 'Math.log10(')
    .replace(/\bln\(/g, 'Math.log(')
    .replace(/\bexp\(/g, 'Math.exp(');

  // Strict whitelist check for safe evaluation
  const stripped = cleaned.replace(/Math\.(sin|cos|tan|sqrt|abs|log10|log|exp)/g, '');
  if (!/^[0-9x+\-*/().,\s]+$/.test(stripped)) return NaN;
  try {
    const fn = new Function('x', `return (${cleaned});`);
    const val = Number(fn(x));
    return Number.isFinite(val) ? val : NaN;
  } catch {
    return NaN;
  }
}

function drawGraphElement(ctx: CanvasRenderingContext2D, el: GraphElement) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const pad = 28;
  const plotW = Math.max(40, el.width - pad * 2);
  const plotH = Math.max(40, el.height - pad * 2);

  // Card background
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-hw, -hh, el.width, el.height, 12);
  ctx.fill();
  ctx.stroke();

  const mapX = (x: number) =>
    -hw + pad + ((x - el.xMin) / (el.xMax - el.xMin || 1)) * plotW;
  const mapY = (y: number) =>
    hh - pad - ((y - el.yMin) / (el.yMax - el.yMin || 1)) * plotH;

  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw + pad, -hh + pad, plotW, plotH);
  ctx.clip();

  // Grid
  if (el.showGrid) {
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    const stepX = Math.max(1, Math.round((el.xMax - el.xMin) / 10));
    const stepY = Math.max(1, Math.round((el.yMax - el.yMin) / 8));
    ctx.beginPath();
    for (let gx = Math.ceil(el.xMin); gx <= el.xMax; gx += stepX) {
      const px = mapX(gx);
      ctx.moveTo(px, -hh + pad);
      ctx.lineTo(px, hh - pad);
    }
    for (let gy = Math.ceil(el.yMin); gy <= el.yMax; gy += stepY) {
      const py = mapY(gy);
      ctx.moveTo(-hw + pad, py);
      ctx.lineTo(hw - pad, py);
    }
    ctx.stroke();
  }

  // Axes
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  const zeroX = mapX(0);
  const zeroY = mapY(0);
  ctx.beginPath();
  if (zeroY >= -hh + pad && zeroY <= hh - pad) {
    ctx.moveTo(-hw + pad, zeroY);
    ctx.lineTo(hw - pad, zeroY);
  }
  if (zeroX >= -hw + pad && zeroX <= hw - pad) {
    ctx.moveTo(zeroX, -hh + pad);
    ctx.lineTo(zeroX, hh - pad);
  }
  ctx.stroke();

  // Curve
  ctx.strokeStyle = el.color || '#3b82f6';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  const samples = 260;
  let penDown = false;
  let prevY = 0;
  for (let i = 0; i <= samples; i++) {
    const x = el.xMin + (i / samples) * (el.xMax - el.xMin);
    const y = evaluateMathExpression(el.expression, x);
    if (!Number.isFinite(y) || Math.abs(y) > 1e5) {
      penDown = false;
      continue;
    }
    const px = mapX(x);
    const py = mapY(y);
    if (penDown && Math.abs(py - prevY) > plotH * 1.4) {
      penDown = false;
    }
    if (!penDown) {
      ctx.moveTo(px, py);
      penDown = true;
    } else {
      ctx.lineTo(px, py);
    }
    prevY = py;
  }
  ctx.stroke();
  ctx.restore();

  // Label
  ctx.fillStyle = el.color || '#3b82f6';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`f(x) = ${el.expression}`, -hw + 12, -hh + 8);
}

function getKatexImage(el: EquationElement, onLoad?: () => void): HTMLImageElement | null {
  const key = `${el.latex}__${el.color}__${el.fontSize}`;
  const cached = katexImgCache.get(key);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  try {
    const html = katex.renderToString(el.latex || 'E = mc^2', {
      throwOnError: false,
      displayMode: true,
      output: 'mathml',
    });
    const w = Math.max(240, Math.round(el.width));
    const h = Math.max(80, Math.round(el.height));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;color:${el.color};font-size:${el.fontSize}px;font-family:KaTeX_Main,Cambria Math,serif;overflow:hidden;">
          ${html}
        </div>
      </foreignObject>
    </svg>`;
    const img = new Image();
    img.onload = () => onLoad?.();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    katexImgCache.set(key, img);
  } catch {
    // fallback handled in drawEquationElement
  }
  return null;
}

function drawEquationElement(
  ctx: CanvasRenderingContext2D,
  el: EquationElement,
  onImageLoad?: () => void
) {
  const hw = el.width / 2;
  const hh = el.height / 2;
  const img = getKatexImage(el, onImageLoad);
  if (img) {
    ctx.drawImage(img, -hw, -hh, el.width, el.height);
    return;
  }
  ctx.fillStyle = el.color;
  ctx.font = `600 ${el.fontSize}px "JetBrains Mono", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(el.latex, 0, 0, el.width - 12);
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  onImageLoad?: () => void
) {
  if (el.type === 'stroke' || el.type === 'highlighter' || el.type === 'eraser-mask') {
    if (el.rotation || el.flipX || el.flipY) {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      ctx.save();
      ctx.translate(cx, cy);
      if (el.rotation) ctx.rotate(el.rotation);
      ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
      ctx.translate(-cx, -cy);
      drawStrokeElement(ctx, el);
      ctx.restore();
    } else {
      drawStrokeElement(ctx, el);
    }
    return;
  }

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  ctx.save();
  ctx.globalAlpha = el.opacity ?? 1;
  ctx.translate(cx, cy);
  if (el.rotation) ctx.rotate(el.rotation);
  ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);

  switch (el.type) {
    case 'shape':
      renderShapeOnCanvas(ctx, el);
      break;
    case 'text':
      drawTextElement(ctx, el);
      break;
    case 'sticky':
      drawStickyElement(ctx, el);
      break;
    case 'image': {
      const img = getCachedImage((el as ImageElement).src, onImageLoad);
      if (img) {
        ctx.drawImage(img, -el.width / 2, -el.height / 2, el.width, el.height);
      } else {
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
        ctx.strokeRect(-el.width / 2, -el.height / 2, el.width, el.height);
      }
      break;
    }
    case 'equation':
      drawEquationElement(ctx, el, onImageLoad);
      break;
    case 'graph':
      drawGraphElement(ctx, el);
      break;
  }
  ctx.restore();
}

let inkOffscreen: HTMLCanvasElement | null = null;

/**
 * Renders a full page with clean layering:
 * 1. Background + PDF
 * 2. Offscreen Ink/Objects layer (Highlighters underneath, then other elements + Partial Eraser masks)
 */
export function renderPageToCanvas(
  ctx: CanvasRenderingContext2D,
  page: BoardPage,
  liveStroke?: StrokeElement | null,
  onImageLoad?: () => void
) {
  drawPageBackground(ctx, page.background, page.width, page.height, page.pdfBgDataUrl, onImageLoad);

  const allElements = liveStroke ? [...page.elements, liveStroke] : page.elements;
  const hasPartialEraser = allElements.some((e) => e.type === 'eraser-mask');

  const drawContent = (target: CanvasRenderingContext2D) => {
    // Pass 1: Highlighter underlay (sits under writing!)
    for (const el of allElements) {
      if (el.type === 'highlighter') {
        drawElement(target, el, onImageLoad);
      }
    }
    // Pass 2: Pen strokes, shapes, text, images, equations, graphs & partial eraser masks in chronological order
    for (const el of allElements) {
      if (el.type !== 'highlighter') {
        drawElement(target, el, onImageLoad);
      }
    }
  };

  if (hasPartialEraser && typeof document !== 'undefined') {
    if (!inkOffscreen) inkOffscreen = document.createElement('canvas');
    if (inkOffscreen.width !== page.width || inkOffscreen.height !== page.height) {
      inkOffscreen.width = page.width;
      inkOffscreen.height = page.height;
    }
    const offCtx = inkOffscreen.getContext('2d');
    if (offCtx) {
      offCtx.clearRect(0, 0, page.width, page.height);
      drawContent(offCtx);
      ctx.drawImage(inkOffscreen, 0, 0);
      return;
    }
  }

  drawContent(ctx);
}

export function generatePageThumbnail(page: BoardPage): string {
  const thumbW = 320;
  const thumbH = Math.round((thumbW * page.height) / (page.width || 1600));
  const canvas = document.createElement('canvas');
  canvas.width = thumbW;
  canvas.height = thumbH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(thumbW / page.width, thumbH / page.height);
  renderPageToCanvas(ctx, page);
  return canvas.toDataURL('image/jpeg', 0.72);
}

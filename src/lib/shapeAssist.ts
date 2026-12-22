import type { ShapeKind, StrokePoint } from '../types/board';

export interface AssistedShapeResult {
  shapeKind: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  flipX?: boolean;
  flipY?: boolean;
}

function dist(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointToLineDist(p: StrokePoint, a: StrokePoint, b: StrokePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function getPointsBounds(points: StrokePoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

/**
 * Recognizes rough hand-drawn straight lines, circles, rectangles, and triangles.
 * Returns null if the stroke looks like natural handwriting.
 */
export function recognizeShapeAssist(points: StrokePoint[]): AssistedShapeResult | null {
  if (points.length < 8) return null;
  const bounds = getPointsBounds(points);
  const diag = Math.hypot(bounds.width, bounds.height);
  if (diag < 32) return null;

  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    totalLen += dist(points[i - 1], points[i]);
  }
  if (totalLen < 32) return null;

  const start = points[0];
  const end = points[points.length - 1];
  const endToEnd = dist(start, end);

  // 1. Straight line check
  if (endToEnd / totalLen > 0.91 && endToEnd > 36) {
    let maxDev = 0;
    for (const p of points) {
      const d = pointToLineDist(p, start, end);
      if (d > maxDev) maxDev = d;
    }
    if (maxDev < Math.max(10, endToEnd * 0.065)) {
      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      const width = Math.max(4, Math.abs(end.x - start.x));
      const height = Math.max(4, Math.abs(end.y - start.y));
      // Track direction via flipY if line slopes up-right
      const slopesUpRight =
        (end.x > start.x && end.y < start.y) || (start.x > end.x && start.y < end.y);
      return {
        shapeKind: 'line',
        x,
        y,
        width,
        height,
        flipY: slopesUpRight,
      };
    }
  }

  // Closed shape check (start and end reasonably close)
  const isClosed = endToEnd < Math.max(38, diag * 0.3);
  if (!isClosed) return null;

  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const rx = bounds.width / 2;
  const ry = bounds.height / 2;

  // 2. Circle / Ellipse check
  if (rx > 12 && ry > 12) {
    let radialErrSum = 0;
    for (const p of points) {
      const nx = (p.x - cx) / rx;
      const ny = (p.y - cy) / ry;
      const r = Math.hypot(nx, ny);
      radialErrSum += Math.abs(r - 1);
    }
    const meanRadialErr = radialErrSum / points.length;
    if (meanRadialErr < 0.145) {
      return {
        shapeKind: 'circle',
        x: bounds.minX,
        y: bounds.minY,
        width: bounds.width,
        height: bounds.height,
      };
    }
  }

  // 3. Simplify corners with Ramer-Douglas-Peucker to distinguish Triangle vs Rectangle
  const simplified = rdpSimplify(points, diag * 0.085);
  // Remove closing duplicate vertex
  const vertices =
    simplified.length > 2 && dist(simplified[0], simplified[simplified.length - 1]) < diag * 0.22
      ? simplified.slice(0, -1)
      : simplified;

  if (vertices.length === 3) {
    return {
      shapeKind: 'triangle',
      x: bounds.minX,
      y: bounds.minY,
      width: bounds.width,
      height: bounds.height,
    };
  }

  if (vertices.length === 4 || vertices.length === 5) {
    // Check perimeter alignment with bounding box edges
    let edgeHits = 0;
    const tol = Math.max(12, diag * 0.12);
    for (const p of points) {
      const nearEdge =
        Math.abs(p.x - bounds.minX) < tol ||
        Math.abs(p.x - bounds.maxX) < tol ||
        Math.abs(p.y - bounds.minY) < tol ||
        Math.abs(p.y - bounds.maxY) < tol;
      if (nearEdge) edgeHits++;
    }
    if (edgeHits / points.length > 0.78) {
      return {
        shapeKind: 'rect',
        x: bounds.minX,
        y: bounds.minY,
        width: bounds.width,
        height: bounds.height,
      };
    }
  }

  return null;
}

function rdpSimplify(points: StrokePoint[], epsilon: number): StrokePoint[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = pointToLineDist(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export function smoothPoints(points: StrokePoint[]): StrokePoint[] {
  if (points.length < 3) return points;
  const out: StrokePoint[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    out.push({
      x: points[i - 1].x * 0.25 + points[i].x * 0.5 + points[i + 1].x * 0.25,
      y: points[i - 1].y * 0.25 + points[i].y * 0.5 + points[i + 1].y * 0.25,
      p: points[i].p,
    });
  }
  out.push(points[points.length - 1]);
  return out;
}

export function pointInPolygon(x: number, y: number, poly: StrokePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

import type { ShapeElement, ShapeKind } from '../types/board';

export interface ShapeCatalogItem {
  kind: ShapeKind;
  label: string;
  category: 'Basic' | 'Math & Data' | 'Logic Gates' | 'Circuits' | 'Biology';
  defaultW: number;
  defaultH: number;
}

export const SHAPE_CATALOG: ShapeCatalogItem[] = [
  // Basic
  { kind: 'line', label: 'Line', category: 'Basic', defaultW: 180, defaultH: 60 },
  { kind: 'arrow', label: 'Arrow', category: 'Basic', defaultW: 180, defaultH: 60 },
  { kind: 'double-arrow', label: 'Double Arrow', category: 'Basic', defaultW: 180, defaultH: 60 },
  { kind: 'curved-arrow', label: 'Curved Arrow', category: 'Basic', defaultW: 160, defaultH: 100 },
  { kind: 'rect', label: 'Rectangle', category: 'Basic', defaultW: 180, defaultH: 120 },
  { kind: 'circle', label: 'Circle / Oval', category: 'Basic', defaultW: 140, defaultH: 140 },
  { kind: 'triangle', label: 'Triangle', category: 'Basic', defaultW: 150, defaultH: 130 },
  { kind: 'diamond', label: 'Diamond', category: 'Basic', defaultW: 140, defaultH: 140 },
  { kind: 'pentagon', label: 'Pentagon', category: 'Basic', defaultW: 140, defaultH: 140 },
  { kind: 'hexagon', label: 'Hexagon', category: 'Basic', defaultW: 150, defaultH: 130 },
  { kind: 'star', label: 'Star', category: 'Basic', defaultW: 140, defaultH: 140 },
  { kind: 'callout', label: 'Callout', category: 'Basic', defaultW: 190, defaultH: 120 },
  // Math & Data
  { kind: 'table', label: 'Table (3×3)', category: 'Math & Data', defaultW: 260, defaultH: 160 },
  { kind: 'xy-axes', label: 'XY Axes', category: 'Math & Data', defaultW: 260, defaultH: 240 },
  { kind: 'graph-paper', label: 'Graph Grid', category: 'Math & Data', defaultW: 280, defaultH: 220 },
  { kind: 'cube-3d', label: '3D Cube', category: 'Math & Data', defaultW: 150, defaultH: 150 },
  { kind: 'cylinder-3d', label: '3D Cylinder', category: 'Math & Data', defaultW: 120, defaultH: 170 },
  { kind: 'cone-3d', label: '3D Cone', category: 'Math & Data', defaultW: 130, defaultH: 170 },
  { kind: 'sphere-3d', label: '3D Sphere', category: 'Math & Data', defaultW: 150, defaultH: 150 },
  { kind: 'pyramid-3d', label: '3D Pyramid', category: 'Math & Data', defaultW: 160, defaultH: 150 },
  { kind: 'prism-3d', label: '3D Prism', category: 'Math & Data', defaultW: 170, defaultH: 140 },
  // Logic Gates
  { kind: 'gate-and', label: 'AND Gate', category: 'Logic Gates', defaultW: 150, defaultH: 90 },
  { kind: 'gate-or', label: 'OR Gate', category: 'Logic Gates', defaultW: 150, defaultH: 90 },
  { kind: 'gate-not', label: 'NOT Gate', category: 'Logic Gates', defaultW: 140, defaultH: 85 },
  { kind: 'gate-nand', label: 'NAND Gate', category: 'Logic Gates', defaultW: 160, defaultH: 90 },
  { kind: 'gate-nor', label: 'NOR Gate', category: 'Logic Gates', defaultW: 160, defaultH: 90 },
  { kind: 'gate-xor', label: 'XOR Gate', category: 'Logic Gates', defaultW: 160, defaultH: 90 },
  { kind: 'gate-xnor', label: 'XNOR Gate', category: 'Logic Gates', defaultW: 170, defaultH: 90 },
  // Circuits
  { kind: 'circuit-resistor', label: 'Resistor', category: 'Circuits', defaultW: 160, defaultH: 60 },
  { kind: 'circuit-capacitor', label: 'Capacitor', category: 'Circuits', defaultW: 140, defaultH: 70 },
  { kind: 'circuit-battery', label: 'Battery Cell', category: 'Circuits', defaultW: 150, defaultH: 80 },
  { kind: 'circuit-switch', label: 'Switch', category: 'Circuits', defaultW: 150, defaultH: 65 },
  { kind: 'circuit-bulb', label: 'Light Bulb', category: 'Circuits', defaultW: 130, defaultH: 90 },
  { kind: 'circuit-diode', label: 'Diode / LED', category: 'Circuits', defaultW: 150, defaultH: 75 },
  { kind: 'circuit-ground', label: 'Ground', category: 'Circuits', defaultW: 80, defaultH: 95 },
  { kind: 'circuit-meter', label: 'Ammeter / V', category: 'Circuits', defaultW: 140, defaultH: 85 },
  // Biology
  { kind: 'bio-animal-cell', label: 'Animal Cell', category: 'Biology', defaultW: 220, defaultH: 180 },
  { kind: 'bio-plant-cell', label: 'Plant Cell', category: 'Biology', defaultW: 220, defaultH: 180 },
  { kind: 'bio-neuron', label: 'Neuron', category: 'Biology', defaultW: 280, defaultH: 120 },
  { kind: 'bio-dna', label: 'DNA Helix', category: 'Biology', defaultW: 130, defaultH: 240 },
  { kind: 'bio-heart', label: 'Heart Outline', category: 'Biology', defaultW: 180, defaultH: 200 },
  { kind: 'bio-chloroplast', label: 'Chloroplast', category: 'Biology', defaultW: 220, defaultH: 130 },
];

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size: number
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle - Math.PI / 6), toY - size * Math.sin(angle - Math.PI / 6));
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle + Math.PI / 6), toY - size * Math.sin(angle + Math.PI / 6));
  ctx.stroke();
}

function drawRegularPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  startAngle = -Math.PI / 2
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i * 2 * Math.PI) / sides;
    const px = cx + rx * Math.cos(a);
    const py = cy + ry * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function renderShapeOnCanvas(
  ctx: CanvasRenderingContext2D,
  el: Pick<ShapeElement, 'shapeKind' | 'width' | 'height' | 'color' | 'fillColor' | 'strokeWidth' | 'rows' | 'cols' | 'dashed'>
) {
  const w = Math.max(4, el.width);
  const h = Math.max(4, el.height);
  const hw = w / 2;
  const hh = h / 2;

  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.fillColor && el.fillColor !== 'transparent' ? el.fillColor : 'transparent';
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (el.dashed) ctx.setLineDash([8, 6]);

  const fillAndStroke = () => {
    if (el.fillColor && el.fillColor !== 'transparent') ctx.fill();
    ctx.stroke();
  };

  switch (el.shapeKind) {
    case 'line': {
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.stroke();
      break;
    }
    case 'arrow': {
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.stroke();
      drawArrowHead(ctx, -hw, -hh, hw, hh, Math.max(12, el.strokeWidth * 4));
      break;
    }
    case 'double-arrow': {
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.stroke();
      const s = Math.max(12, el.strokeWidth * 4);
      drawArrowHead(ctx, -hw, -hh, hw, hh, s);
      drawArrowHead(ctx, hw, hh, -hw, -hh, s);
      break;
    }
    case 'curved-arrow': {
      ctx.beginPath();
      ctx.moveTo(-hw, hh * 0.5);
      ctx.quadraticCurveTo(0, -hh * 1.1, hw, hh * 0.2);
      ctx.stroke();
      drawArrowHead(ctx, 0, -hh * 0.6, hw, hh * 0.2, Math.max(12, el.strokeWidth * 4));
      break;
    }
    case 'rect': {
      ctx.beginPath();
      ctx.rect(-hw, -hh, w, h);
      fillAndStroke();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      fillAndStroke();
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'diamond': {
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'pentagon': {
      drawRegularPolygon(ctx, 0, 0, hw, hh, 5);
      fillAndStroke();
      break;
    }
    case 'hexagon': {
      drawRegularPolygon(ctx, 0, 0, hw, hh, 6, 0);
      fillAndStroke();
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 1 : 0.44;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = hw * r * Math.cos(a);
        const py = hh * r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'callout': {
      const r = Math.min(14, w * 0.12, h * 0.15);
      const bodyBottom = hh * 0.55;
      ctx.beginPath();
      ctx.moveTo(-hw + r, -hh);
      ctx.lineTo(hw - r, -hh);
      ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
      ctx.lineTo(hw, bodyBottom - r);
      ctx.quadraticCurveTo(hw, bodyBottom, hw - r, bodyBottom);
      ctx.lineTo(-hw * 0.15, bodyBottom);
      ctx.lineTo(-hw * 0.45, hh);
      ctx.lineTo(-hw * 0.45, bodyBottom);
      ctx.lineTo(-hw + r, bodyBottom);
      ctx.quadraticCurveTo(-hw, bodyBottom, -hw, bodyBottom - r);
      ctx.lineTo(-hw, -hh + r);
      ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'table': {
      const rows = el.rows || 3;
      const cols = el.cols || 3;
      ctx.beginPath();
      ctx.rect(-hw, -hh, w, h);
      fillAndStroke();
      ctx.beginPath();
      for (let r = 1; r < rows; r++) {
        const y = -hh + (h * r) / rows;
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y);
      }
      for (let c = 1; c < cols; c++) {
        const x = -hw + (w * c) / cols;
        ctx.moveTo(x, -hh);
        ctx.lineTo(x, hh);
      }
      ctx.stroke();
      break;
    }
    case 'xy-axes': {
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(hw, 0);
      ctx.moveTo(0, hh);
      ctx.lineTo(0, -hh);
      ctx.stroke();
      const s = 10;
      drawArrowHead(ctx, -hw, 0, hw, 0, s);
      drawArrowHead(ctx, hw, 0, -hw, 0, s);
      drawArrowHead(ctx, 0, hh, 0, -hh, s);
      drawArrowHead(ctx, 0, -hh, 0, hh, s);
      // Tick marks
      const stepX = w / 8;
      const stepY = h / 8;
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        ctx.moveTo(i * stepX, -4);
        ctx.lineTo(i * stepX, 4);
        ctx.moveTo(-4, i * stepY);
        ctx.lineTo(4, i * stepY);
      }
      ctx.stroke();
      ctx.fillStyle = el.color;
      ctx.font = '600 13px Inter, sans-serif';
      ctx.fillText('X', hw - 14, -8);
      ctx.fillText('Y', 8, -hh + 14);
      break;
    }
    case 'graph-paper': {
      ctx.save();
      ctx.globalAlpha *= 0.45;
      ctx.lineWidth = Math.max(1, el.strokeWidth * 0.55);
      const step = Math.max(16, Math.min(w, h) / 10);
      ctx.beginPath();
      for (let x = -hw; x <= hw + 0.1; x += step) {
        ctx.moveTo(x, -hh);
        ctx.lineTo(x, hh);
      }
      for (let y = -hh; y <= hh + 0.1; y += step) {
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeRect(-hw, -hh, w, h);
      // Center axes
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(hw, 0);
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, hh);
      ctx.stroke();
      break;
    }
    case 'cube-3d': {
      const dx = w * 0.28;
      const dy = h * 0.25;
      const fw = w - dx;
      const fh = h - dy;
      const fx = -hw;
      const fy = -hh + dy;
      ctx.beginPath();
      ctx.rect(fx, fy, fw, fh);
      fillAndStroke();
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + dx, fy - dy);
      ctx.lineTo(fx + dx + fw, fy - dy);
      ctx.lineTo(fx + fw, fy);
      ctx.moveTo(fx + dx + fw, fy - dy);
      ctx.lineTo(fx + dx + fw, fy - dy + fh);
      ctx.lineTo(fx + fw, fy + fh);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.55;
      ctx.beginPath();
      ctx.moveTo(fx + dx, fy - dy);
      ctx.lineTo(fx + dx, fy - dy + fh);
      ctx.lineTo(fx, fy + fh);
      ctx.moveTo(fx + dx, fy - dy + fh);
      ctx.lineTo(fx + dx + fw, fy - dy + fh);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'cylinder-3d': {
      const ry = Math.min(hh * 0.24, 24);
      ctx.beginPath();
      ctx.ellipse(0, -hh + ry, hw, ry, 0, 0, Math.PI * 2);
      fillAndStroke();
      ctx.beginPath();
      ctx.moveTo(-hw, -hh + ry);
      ctx.lineTo(-hw, hh - ry);
      ctx.moveTo(hw, -hh + ry);
      ctx.lineTo(hw, hh - ry);
      ctx.ellipse(0, hh - ry, hw, ry, 0, 0, Math.PI);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.ellipse(0, hh - ry, hw, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'cone-3d': {
      const ry = Math.min(hh * 0.22, 22);
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(-hw, hh - ry);
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh - ry);
      ctx.ellipse(0, hh - ry, hw, ry, 0, 0, Math.PI);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.ellipse(0, hh - ry, hw, ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'sphere-3d': {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      fillAndStroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh * 0.3, 0, 0, Math.PI);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh * 0.3, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'pyramid-3d': {
      const apex = { x: 0, y: -hh };
      const p1 = { x: -hw, y: hh * 0.65 };
      const p2 = { x: hw * 0.25, y: hh };
      const p3 = { x: hw, y: hh * 0.35 };
      const p4 = { x: -hw * 0.25, y: hh * 0.1 };
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(apex.x, apex.y);
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.moveTo(apex.x, apex.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.moveTo(p4.x, p4.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'prism-3d': {
      const dx = w * 0.32;
      const dy = h * 0.2;
      const a1 = { x: -hw, y: hh };
      const b1 = { x: hw - dx, y: hh };
      const c1 = { x: (-hw + hw - dx) / 2, y: -hh + dy };
      const a2 = { x: a1.x + dx, y: a1.y - dy };
      const b2 = { x: b1.x + dx, y: b1.y - dy };
      const c2 = { x: c1.x + dx, y: c1.y - dy };
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(b1.x, b1.y);
      ctx.lineTo(c1.x, c1.y);
      ctx.closePath();
      fillAndStroke();
      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c2.x, c2.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.lineTo(b1.x, b1.y);
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.moveTo(c2.x, c2.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.lineTo(a1.x, a1.y);
      ctx.moveTo(a2.x, a2.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
      ctx.restore();
      break;
    }
    // Logic Gates
    case 'gate-and':
    case 'gate-nand': {
      const isNand = el.shapeKind === 'gate-nand';
      const bodyLeft = -hw * 0.55;
      const bodyRight = isNand ? hw * 0.38 : hw * 0.55;
      // Inputs
      ctx.beginPath();
      ctx.moveTo(-hw, -hh * 0.45);
      ctx.lineTo(bodyLeft, -hh * 0.45);
      ctx.moveTo(-hw, hh * 0.45);
      ctx.lineTo(bodyLeft, hh * 0.45);
      ctx.stroke();
      // Body
      ctx.beginPath();
      ctx.moveTo(bodyLeft, -hh * 0.85);
      ctx.lineTo(0, -hh * 0.85);
      ctx.bezierCurveTo(bodyRight, -hh * 0.85, bodyRight, hh * 0.85, 0, hh * 0.85);
      ctx.lineTo(bodyLeft, hh * 0.85);
      ctx.closePath();
      fillAndStroke();
      if (isNand) {
        ctx.beginPath();
        ctx.arc(bodyRight + 7, 0, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bodyRight + 13, 0);
        ctx.lineTo(hw, 0);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(bodyRight, 0);
        ctx.lineTo(hw, 0);
        ctx.stroke();
      }
      break;
    }
    case 'gate-or':
    case 'gate-nor':
    case 'gate-xor':
    case 'gate-xnor': {
      const hasBubble = el.shapeKind === 'gate-nor' || el.shapeKind === 'gate-xnor';
      const isXor = el.shapeKind === 'gate-xor' || el.shapeKind === 'gate-xnor';
      const bodyLeft = -hw * 0.52;
      const tipX = hasBubble ? hw * 0.44 : hw * 0.62;
      // Inputs
      ctx.beginPath();
      ctx.moveTo(-hw, -hh * 0.45);
      ctx.lineTo(bodyLeft + 10, -hh * 0.45);
      ctx.moveTo(-hw, hh * 0.45);
      ctx.lineTo(bodyLeft + 10, hh * 0.45);
      ctx.stroke();
      if (isXor) {
        ctx.beginPath();
        ctx.moveTo(bodyLeft - 10, -hh * 0.85);
        ctx.quadraticCurveTo(bodyLeft + 8, 0, bodyLeft - 10, hh * 0.85);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(bodyLeft, -hh * 0.85);
      ctx.quadraticCurveTo(hw * 0.15, -hh * 0.85, tipX, 0);
      ctx.quadraticCurveTo(hw * 0.15, hh * 0.85, bodyLeft, hh * 0.85);
      ctx.quadraticCurveTo(bodyLeft + 18, 0, bodyLeft, -hh * 0.85);
      ctx.closePath();
      fillAndStroke();
      if (hasBubble) {
        ctx.beginPath();
        ctx.arc(tipX + 7, 0, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tipX + 13, 0);
        ctx.lineTo(hw, 0);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(tipX, 0);
        ctx.lineTo(hw, 0);
        ctx.stroke();
      }
      break;
    }
    case 'gate-not': {
      const left = -hw * 0.5;
      const tip = hw * 0.42;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(left, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(left, -hh * 0.8);
      ctx.lineTo(tip, 0);
      ctx.lineTo(left, hh * 0.8);
      ctx.closePath();
      fillAndStroke();
      ctx.beginPath();
      ctx.arc(tip + 7, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tip + 13, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      break;
    }
    // Circuits
    case 'circuit-resistor': {
      const segs = 6;
      const startX = -hw * 0.55;
      const endX = hw * 0.55;
      const step = (endX - startX) / segs;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(startX, 0);
      for (let i = 0; i < segs; i++) {
        const x1 = startX + step * (i + 0.5);
        const x2 = startX + step * (i + 1);
        const y = i % 2 === 0 ? -hh * 0.75 : hh * 0.75;
        ctx.lineTo(x1, y);
        ctx.lineTo(x2, i === segs - 1 ? 0 : 0);
      }
      ctx.lineTo(hw, 0);
      ctx.stroke();
      break;
    }
    case 'circuit-capacitor': {
      const gap = Math.max(10, w * 0.12);
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-gap / 2, 0);
      ctx.moveTo(-gap / 2, -hh * 0.85);
      ctx.lineTo(-gap / 2, hh * 0.85);
      ctx.moveTo(gap / 2, -hh * 0.85);
      ctx.lineTo(gap / 2, hh * 0.85);
      ctx.moveTo(gap / 2, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      break;
    }
    case 'circuit-battery': {
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-14, 0);
      ctx.moveTo(-14, -hh * 0.85);
      ctx.lineTo(-14, hh * 0.85);
      ctx.moveTo(14, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      ctx.save();
      ctx.lineWidth = el.strokeWidth * 1.9;
      ctx.beginPath();
      ctx.moveTo(14, -hh * 0.45);
      ctx.lineTo(14, hh * 0.45);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = el.color;
      ctx.font = '700 14px Inter, sans-serif';
      ctx.fillText('+', -32, -hh * 0.45);
      ctx.fillText('−', 22, -hh * 0.45);
      break;
    }
    case 'circuit-switch': {
      const p1 = -hw * 0.4;
      const p2 = hw * 0.4;
      ctx.beginPath();
      ctx.moveTo(-hw, hh * 0.3);
      ctx.lineTo(p1, hh * 0.3);
      ctx.moveTo(p2, hh * 0.3);
      ctx.lineTo(hw, hh * 0.3);
      ctx.moveTo(p1, hh * 0.3);
      ctx.lineTo(p2 - 4, -hh * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p1, hh * 0.3, 4, 0, Math.PI * 2);
      ctx.arc(p2, hh * 0.3, 4, 0, Math.PI * 2);
      ctx.fillStyle = el.color;
      ctx.fill();
      break;
    }
    case 'circuit-bulb': {
      const r = Math.min(hw * 0.55, hh * 0.85);
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-r, 0);
      ctx.moveTo(r, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      fillAndStroke();
      const d = r * 0.65;
      ctx.beginPath();
      ctx.moveTo(-d, -d);
      ctx.lineTo(d, d);
      ctx.moveTo(d, -d);
      ctx.lineTo(-d, d);
      ctx.stroke();
      break;
    }
    case 'circuit-diode': {
      const left = -hw * 0.32;
      const right = hw * 0.32;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(left, 0);
      ctx.moveTo(right, 0);
      ctx.lineTo(hw, 0);
      ctx.moveTo(right, -hh * 0.75);
      ctx.lineTo(right, hh * 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(left, -hh * 0.7);
      ctx.lineTo(right, 0);
      ctx.lineTo(left, hh * 0.7);
      ctx.closePath();
      fillAndStroke();
      break;
    }
    case 'circuit-ground': {
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, 0);
      ctx.moveTo(-hw * 0.9, 0);
      ctx.lineTo(hw * 0.9, 0);
      ctx.moveTo(-hw * 0.6, hh * 0.45);
      ctx.lineTo(hw * 0.6, hh * 0.45);
      ctx.moveTo(-hw * 0.3, hh * 0.9);
      ctx.lineTo(hw * 0.3, hh * 0.9);
      ctx.stroke();
      break;
    }
    case 'circuit-meter': {
      const r = Math.min(hw * 0.55, hh * 0.85);
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-r, 0);
      ctx.moveTo(r, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      fillAndStroke();
      ctx.fillStyle = el.color;
      ctx.font = `700 ${Math.max(14, Math.round(r * 0.9))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', 0, 1);
      break;
    }
    // Biology Diagrams
    case 'bio-animal-cell': {
      // Cell membrane
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      fillAndStroke();
      // Nucleus
      ctx.beginPath();
      ctx.ellipse(-hw * 0.12, -hh * 0.05, hw * 0.32, hh * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Nucleolus
      ctx.beginPath();
      ctx.arc(-hw * 0.12, -hh * 0.05, Math.min(hw, hh) * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = el.color;
      ctx.fill();
      // Mitochondria
      ctx.beginPath();
      ctx.ellipse(hw * 0.46, -hh * 0.28, hw * 0.18, hh * 0.1, 0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(hw * 0.35, hh * 0.42, hw * 0.17, hh * 0.1, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      // Golgi arcs
      ctx.beginPath();
      ctx.arc(-hw * 0.52, hh * 0.3, hw * 0.14, 0.2, 2.3);
      ctx.stroke();
      break;
    }
    case 'bio-plant-cell': {
      // Rigid cell wall (rounded hexagon/rect)
      const r = 18;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, h, r);
      fillAndStroke();
      // Inner plasma membrane
      ctx.beginPath();
      ctx.roundRect(-hw + 10, -hh + 10, w - 20, h - 20, 12);
      ctx.stroke();
      // Large central vacuole
      ctx.beginPath();
      ctx.ellipse(hw * 0.12, 0, hw * 0.44, hh * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Peripheral nucleus
      ctx.beginPath();
      ctx.arc(-hw * 0.52, -hh * 0.22, Math.min(hw, hh) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      // Chloroplasts
      ctx.beginPath();
      ctx.ellipse(-hw * 0.48, hh * 0.42, hw * 0.14, hh * 0.09, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(hw * 0.42, -hh * 0.58, hw * 0.14, hh * 0.09, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'bio-neuron': {
      // Cell body (soma) on left
      const sx = -hw * 0.58;
      ctx.beginPath();
      ctx.arc(sx, 0, hh * 0.45, 0, Math.PI * 2);
      fillAndStroke();
      // Nucleus
      ctx.beginPath();
      ctx.arc(sx, 0, hh * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      // Dendrites
      const angles = [2.2, 2.7, 3.14, 3.6, 4.1];
      ctx.beginPath();
      for (const a of angles) {
        const x1 = sx + Math.cos(a) * hh * 0.45;
        const y1 = Math.sin(a) * hh * 0.45;
        const x2 = sx + Math.cos(a) * hh * 0.92;
        const y2 = Math.sin(a) * hh * 0.92;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      // Axon + myelin sheaths
      ctx.beginPath();
      ctx.moveTo(sx + hh * 0.45, 0);
      ctx.lineTo(hw * 0.72, 0);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const mx = -hw * 0.15 + i * (hw * 0.3);
        ctx.beginPath();
        ctx.roundRect(mx, -hh * 0.18, hw * 0.22, hh * 0.36, 8);
        ctx.stroke();
      }
      // Axon terminals
      ctx.beginPath();
      ctx.moveTo(hw * 0.72, 0);
      ctx.lineTo(hw, -hh * 0.45);
      ctx.moveTo(hw * 0.72, 0);
      ctx.lineTo(hw, 0);
      ctx.moveTo(hw * 0.72, 0);
      ctx.lineTo(hw, hh * 0.45);
      ctx.stroke();
      break;
    }
    case 'bio-dna': {
      const steps = 28;
      const amp = hw * 0.75;
      // Strand 1
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -hh + t * h;
        const x = Math.sin(t * Math.PI * 4) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Strand 2
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -hh + t * h;
        const x = Math.sin(t * Math.PI * 4 + Math.PI) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Base pair rungs
      ctx.beginPath();
      for (let i = 1; i < steps; i += 2) {
        const t = i / steps;
        const y = -hh + t * h;
        const x1 = Math.sin(t * Math.PI * 4) * amp;
        const x2 = Math.sin(t * Math.PI * 4 + Math.PI) * amp;
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
      }
      ctx.stroke();
      break;
    }
    case 'bio-heart': {
      ctx.beginPath();
      ctx.moveTo(0, -hh * 0.35);
      ctx.bezierCurveTo(-hw * 0.25, -hh, -hw, -hh * 0.75, -hw * 0.92, -hh * 0.15);
      ctx.bezierCurveTo(-hw * 0.85, hh * 0.45, -hw * 0.2, hh * 0.72, 0, hh);
      ctx.bezierCurveTo(hw * 0.2, hh * 0.72, hw * 0.85, hh * 0.45, hw * 0.92, -hh * 0.15);
      ctx.bezierCurveTo(hw, -hh * 0.75, hw * 0.25, -hh, 0, -hh * 0.35);
      ctx.closePath();
      fillAndStroke();
      // Septum + chambers
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -hh * 0.3);
      ctx.lineTo(0, hh * 0.85);
      ctx.moveTo(-hw * 0.7, 0);
      ctx.lineTo(hw * 0.7, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'bio-chloroplast': {
      // Outer & inner membrane
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      fillAndStroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 0.88, hh * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Grana stacks (thylakoids)
      const xs = [-hw * 0.45, 0, hw * 0.45];
      for (const gx of xs) {
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.roundRect(gx - hw * 0.13, k * hh * 0.26 - hh * 0.08, hw * 0.26, hh * 0.16, 4);
          ctx.stroke();
        }
      }
      // Stroma lamellae
      ctx.beginPath();
      ctx.moveTo(-hw * 0.32, 0);
      ctx.lineTo(-hw * 0.13, 0);
      ctx.moveTo(hw * 0.13, 0);
      ctx.lineTo(hw * 0.32, 0);
      ctx.stroke();
      break;
    }
  }
}

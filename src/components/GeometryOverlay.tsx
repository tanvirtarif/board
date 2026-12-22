import React, { useRef } from 'react';
import { Circle, RotateCw, X } from 'lucide-react';
import { useBoardStore, makeId } from '../store/boardStore';

export const GeometryOverlay: React.FC = () => {
  const { geometry, updateGeometry, zoom, panX, panY, penColor, penSize, addElement } =
    useBoardStore();

  const dragRef = useRef<{
    tool: 'ruler' | 'protractor' | 'compass' | 'setSquare';
    mode: 'move' | 'rotate' | 'radius';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origRot: number;
    origRadius: number;
  } | null>(null);

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;

    if (d.mode === 'move') {
      updateGeometry(d.tool, { x: d.origX + dx, y: d.origY + dy } as never);
    } else if (d.mode === 'rotate') {
      const nextRot = d.origRot + dx * 0.008;
      updateGeometry(d.tool, { rotation: nextRot } as never);
    } else if (d.mode === 'radius' && d.tool === 'compass') {
      const nextR = Math.max(40, Math.min(340, d.origRadius + dx));
      updateGeometry('compass', { radius: nextR });
    }
  };

  const onUp = () => {
    dragRef.current = null;
  };

  const drawCompassArc = (fullCircle: boolean) => {
    const c = geometry.compass;
    const pts = [];
    const steps = fullCircle ? 72 : 36;
    const sweep = fullCircle ? Math.PI * 2 : Math.PI;
    for (let i = 0; i <= steps; i++) {
      const a = c.angle + (i / steps) * sweep;
      pts.push({
        x: c.x + Math.cos(a) * c.radius,
        y: c.y + Math.sin(a) * c.radius,
      });
    }
    addElement({
      id: makeId('cmp'),
      type: 'stroke',
      x: c.x - c.radius,
      y: c.y - c.radius,
      width: c.radius * 2,
      height: c.radius * 2,
      rotation: 0,
      opacity: 1,
      color: penColor,
      strokeWidth: Math.max(2.5, penSize),
      penStyle: 'pen',
      points: pts,
    });
  };

  if (
    !geometry.ruler.active &&
    !geometry.protractor.active &&
    !geometry.compass.active &&
    !geometry.setSquare.active
  ) {
    return null;
  }

  return (
    <div
      onPointerMove={onMove}
      onPointerUp={onUp}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* 1. Virtual Ruler (snaps pen strokes along top edge!) */}
      {geometry.ruler.active && (
        <div
          style={{
            left: panX + geometry.ruler.x * zoom,
            top: panY + geometry.ruler.y * zoom,
            width: geometry.ruler.length * zoom,
            height: 62 * zoom,
            transform: `rotate(${geometry.ruler.rotation}rad)`,
            transformOrigin: '0 0',
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragRef.current = {
              tool: 'ruler',
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: geometry.ruler.x,
              origY: geometry.ruler.y,
              origRot: geometry.ruler.rotation,
              origRadius: 0,
            };
          }}
          className="pointer-events-auto absolute rounded-b-lg bg-[#e2e8d5]/85 backdrop-blur-sm border-2 border-[var(--accent)] text-[#0e1116] shadow-2xl cursor-move select-none"
        >
          {/* Ruler cm tick marks */}
          <div className="relative w-full h-full overflow-hidden">
            {Array.from({ length: 31 }).map((_, cm) => (
              <div
                key={cm}
                style={{ left: `${(cm / 30) * 100}%` }}
                className="absolute top-0 flex flex-col items-center"
              >
                <div className="w-[1.5px] h-4 bg-[#0e1116]" />
                {cm % 2 === 0 && (
                  <span className="text-[9px] font-bold font-mono leading-none mt-0.5">
                    {cm}
                  </span>
                )}
              </div>
            ))}
            <div className="absolute bottom-1 left-3 text-[10px] font-bold tracking-wide text-[#1a2216]">
              RULER • {Math.round((geometry.ruler.rotation * 180) / Math.PI)}° (Pen snaps to top edge)
            </div>
          </div>

          {/* Rotate handle */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              dragRef.current = {
                tool: 'ruler',
                mode: 'rotate',
                startX: e.clientX,
                startY: e.clientY,
                origX: geometry.ruler.x,
                origY: geometry.ruler.y,
                origRot: geometry.ruler.rotation,
                origRadius: 0,
              };
            }}
            title="Drag left/right to rotate"
            className="absolute -right-8 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shadow-lg cursor-ew-resize"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => updateGeometry('ruler', { active: false })}
            className="absolute right-1.5 bottom-1 p-0.5 rounded bg-black/15 hover:bg-black/30"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Virtual Protractor (চাঁদা) */}
      {geometry.protractor.active && (
        <div
          style={{
            left: panX + (geometry.protractor.x - geometry.protractor.radius) * zoom,
            top: panY + (geometry.protractor.y - geometry.protractor.radius) * zoom,
            width: geometry.protractor.radius * 2 * zoom,
            height: geometry.protractor.radius * zoom,
            transform: `rotate(${geometry.protractor.rotation}rad)`,
            transformOrigin: '50% 100%',
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragRef.current = {
              tool: 'protractor',
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: geometry.protractor.x,
              origY: geometry.protractor.y,
              origRot: geometry.protractor.rotation,
              origRadius: 0,
            };
          }}
          className="pointer-events-auto absolute cursor-move select-none"
        >
          <svg viewBox="0 0 340 175" className="w-full h-full drop-shadow-2xl">
            <path
              d="M 10 170 A 160 160 0 0 1 330 170 Z"
              fill="rgba(59, 130, 246, 0.14)"
              stroke="#3b82f6"
              strokeWidth="2.5"
            />
            <circle cx="170" cy="170" r="5" fill="#3b82f6" />
            {Array.from({ length: 19 }).map((_, idx) => {
              const deg = idx * 10;
              const rad = (deg * Math.PI) / 180;
              const x1 = 170 - Math.cos(rad) * 160;
              const y1 = 170 - Math.sin(rad) * 160;
              const x2 = 170 - Math.cos(rad) * (deg % 30 === 0 ? 136 : 146);
              const y2 = 170 - Math.sin(rad) * (deg % 30 === 0 ? 136 : 146);
              const tx = 170 - Math.cos(rad) * 122;
              const ty = 170 - Math.sin(rad) * 122;
              return (
                <g key={deg}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f3f6f0" strokeWidth={deg % 30 === 0 ? 1.8 : 1} />
                  {deg % 30 === 0 && (
                    <text
                      x={tx}
                      y={ty}
                      fill="#f3f6f0"
                      fontSize="10"
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      {deg}°
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  tool: 'protractor',
                  mode: 'rotate',
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: geometry.protractor.x,
                  origY: geometry.protractor.y,
                  origRot: geometry.protractor.rotation,
                  origRadius: 0,
                };
              }}
              className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center gap-1 cursor-ew-resize"
            >
              <RotateCw className="w-3 h-3" />
              {Math.round((geometry.protractor.rotation * 180) / Math.PI)}°
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => updateGeometry('protractor', { active: false })}
              className="p-1 rounded-full bg-black/70 text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Virtual Compass (draws real circles/arcs onto canvas!) */}
      {geometry.compass.active && (
        <div
          style={{
            left: panX + geometry.compass.x * zoom,
            top: panY + geometry.compass.y * zoom,
          }}
          className="pointer-events-auto absolute select-none"
        >
          {/* Dashed radius guide circle */}
          <div
            style={{
              width: geometry.compass.radius * 2 * zoom,
              height: geometry.compass.radius * 2 * zoom,
              left: -geometry.compass.radius * zoom,
              top: -geometry.compass.radius * zoom,
            }}
            className="absolute rounded-full border border-dashed border-[var(--accent)]/60 pointer-events-none"
          />

          {/* Pivot center handle */}
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              dragRef.current = {
                tool: 'compass',
                mode: 'move',
                startX: e.clientX,
                startY: e.clientY,
                origX: geometry.compass.x,
                origY: geometry.compass.y,
                origRot: 0,
                origRadius: geometry.compass.radius,
              };
            }}
            className="w-6 h-6 -ml-3 -mt-3 rounded-full bg-[var(--accent)] border-2 border-[#0e1116] shadow-lg cursor-move flex items-center justify-center"
            title="Drag compass center"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#0e1116]" />
          </div>

          {/* Radius arm + drag knob */}
          <div
            style={{ width: geometry.compass.radius * zoom }}
            className="absolute top-0 left-0 h-0.5 bg-[var(--accent)] pointer-events-none"
          />
          <button
            style={{ left: geometry.compass.radius * zoom - 12, top: -12 }}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              dragRef.current = {
                tool: 'compass',
                mode: 'radius',
                startX: e.clientX,
                startY: e.clientY,
                origX: geometry.compass.x,
                origY: geometry.compass.y,
                origRot: 0,
                origRadius: geometry.compass.radius,
              };
            }}
            className="absolute w-6 h-6 rounded-full bg-[var(--bg-elevated)] border-2 border-[var(--accent)] text-[var(--accent)] text-[10px] font-bold flex items-center justify-center cursor-ew-resize"
            title="Drag to change radius"
          >
            R
          </button>

          {/* Compass Controls */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-6 -left-24 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl studio-glass shadow-2xl whitespace-nowrap"
          >
            <span className="text-[11px] font-mono text-[var(--accent)] font-bold">
              r={Math.round(geometry.compass.radius)}px
            </span>
            <button
              onClick={() => drawCompassArc(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--accent)] text-white text-[11px] font-bold"
            >
              <Circle className="w-3 h-3" />
              Draw Circle
            </button>
            <button
              onClick={() => drawCompassArc(false)}
              className="px-2 py-1 rounded-lg bg-white/10 text-white text-[11px] font-semibold"
            >
              Arc
            </button>
            <button
              onClick={() => updateGeometry('compass', { active: false })}
              className="p-1 rounded-lg hover:bg-white/10 text-[var(--text-muted)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4. Virtual Set Square (45°/90°) */}
      {geometry.setSquare.active && (
        <div
          style={{
            left: panX + geometry.setSquare.x * zoom,
            top: panY + geometry.setSquare.y * zoom,
            width: geometry.setSquare.size * zoom,
            height: geometry.setSquare.size * zoom,
            transform: `rotate(${geometry.setSquare.rotation}rad)`,
            transformOrigin: '0 100%',
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragRef.current = {
              tool: 'setSquare',
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: geometry.setSquare.x,
              origY: geometry.setSquare.y,
              origRot: geometry.setSquare.rotation,
              origRadius: 0,
            };
          }}
          className="pointer-events-auto absolute cursor-move select-none"
        >
          <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-2xl">
            <polygon
              points="10,10 10,230 230,230"
              fill="rgba(56, 189, 248, 0.16)"
              stroke="#38bdf8"
              strokeWidth="2.5"
            />
            <polygon points="45,95 45,195 145,195" fill="rgba(11, 13, 10, 0.35)" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="20" y="218" fill="#f3f6f0" fontSize="11" fontWeight="700">
              90°
            </text>
            <text x="190" y="218" fill="#f3f6f0" fontSize="11" fontWeight="700">
              45°
            </text>
          </svg>
          <div className="absolute bottom-3 left-10 flex items-center gap-1">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  tool: 'setSquare',
                  mode: 'rotate',
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: geometry.setSquare.x,
                  origY: geometry.setSquare.y,
                  origRot: geometry.setSquare.rotation,
                  origRadius: 0,
                };
              }}
              className="px-2 py-0.5 rounded-full bg-[#38bdf8] text-[#0e1116] text-[10px] font-bold flex items-center gap-1 cursor-ew-resize"
            >
              <RotateCw className="w-3 h-3" />
              Rotate
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => updateGeometry('setSquare', { active: false })}
              className="p-1 rounded-full bg-black/70 text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

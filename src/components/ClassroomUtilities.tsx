import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator as CalcIcon,
  Pause,
  Play,
  RotateCcw,
  Send,
  Timer,
  X,
} from 'lucide-react';
import { useBoardStore, makeId } from '../store/boardStore';
import { evaluateMathExpression } from '../lib/canvasRenderer';

export const ClassroomUtilities: React.FC = () => {
  const { classroom, updateClassroom, addElement, penColor, textFontFamily } = useBoardStore();

  // Timer State
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [stopwatchMode, setStopwatchMode] = useState(false);

  // Calculator State
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');

  const spotlightDragRef = useRef(false);
  const curtainDragRef = useRef(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (stopwatchMode) return s + 1;
        if (s <= 1) {
          setTimerRunning(false);
          try {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            osc.frequency.value = 880;
            osc.connect(ctx.destination);
            osc.start();
            setTimeout(() => osc.stop(), 280);
          } catch {
            // Audio optional
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, stopwatchMode]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const evaluateCalc = (expr: string) => {
    if (!expr.trim()) {
      setCalcResult('0');
      return;
    }
    const val = evaluateMathExpression(expr, 0);
    setCalcResult(Number.isFinite(val) ? String(Number(val.toFixed(6))) : 'Error');
  };

  const pressCalc = (token: string) => {
    if (token === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      return;
    }
    if (token === '⌫') {
      const next = calcExpr.slice(0, -1);
      setCalcExpr(next);
      return;
    }
    if (token === '=') {
      evaluateCalc(calcExpr);
      return;
    }
    const next = calcExpr + token;
    setCalcExpr(next);
  };

  const stampCalcToBoard = () => {
    const text = calcExpr ? `${calcExpr} = ${calcResult}` : calcResult;
    addElement({
      id: makeId('tx'),
      type: 'text',
      x: 560,
      y: 280,
      width: 360,
      height: 54,
      rotation: 0,
      opacity: 1,
      text,
      color: penColor,
      fontSize: 28,
      fontFamily: textFontFamily,
      bold: true,
    });
  };

  return (
    <>
      {/* 1. Screen Curtain / Shade (Reveal step-by-step solutions) */}
      {classroom.curtain.active && (
        <div
          onPointerMove={(e) => {
            if (!curtainDragRef.current) return;
            const w = window.innerWidth;
            const h = window.innerHeight;
            let ratio = 0.45;
            if (classroom.curtain.side === 'top') ratio = e.clientY / h;
            if (classroom.curtain.side === 'bottom') ratio = 1 - e.clientY / h;
            if (classroom.curtain.side === 'left') ratio = e.clientX / w;
            if (classroom.curtain.side === 'right') ratio = 1 - e.clientX / w;
            updateClassroom({
              curtain: {
                ...classroom.curtain,
                ratio: Math.max(0.08, Math.min(0.92, ratio)),
              },
            });
          }}
          onPointerUp={() => {
            curtainDragRef.current = false;
          }}
          className="fixed inset-0 z-30 pointer-events-none"
        >
          <div
            style={
              classroom.curtain.side === 'top'
                ? { top: 0, left: 0, right: 0, height: `${classroom.curtain.ratio * 100}%` }
                : classroom.curtain.side === 'bottom'
                ? { bottom: 0, left: 0, right: 0, height: `${classroom.curtain.ratio * 100}%` }
                : classroom.curtain.side === 'left'
                ? { top: 0, bottom: 0, left: 0, width: `${classroom.curtain.ratio * 100}%` }
                : { top: 0, bottom: 0, right: 0, width: `${classroom.curtain.ratio * 100}%` }
            }
            className="pointer-events-auto absolute bg-[var(--bg-elevated)] border-[var(--accent)]/45 border-2 flex items-center justify-center shadow-2xl"
          >
            <div className="flex flex-wrap items-center gap-2 px-4 py-2 rounded-2xl bg-[#181d15] border border-white/10">
              <span className="text-xs font-semibold text-[var(--accent)]">Screen Shade</span>
              {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  onClick={() => updateClassroom({ curtain: { ...classroom.curtain, side } })}
                  className={`px-2 py-1 rounded-lg text-[11px] capitalize ${
                    classroom.curtain.side === side
                      ? 'bg-[var(--accent)] text-white font-bold'
                      : 'bg-white/8 text-white/80'
                  }`}
                >
                  {side}
                </button>
              ))}
              <button
                onClick={() =>
                  updateClassroom({ curtain: { ...classroom.curtain, active: false } })
                }
                className="p-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Drag edge grip */}
            <div
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                curtainDragRef.current = true;
              }}
              className={`absolute bg-[var(--accent)] rounded-full shadow-lg ${
                classroom.curtain.side === 'top'
                  ? 'bottom-2 left-1/2 -translate-x-1/2 w-24 h-2 cursor-ns-resize'
                  : classroom.curtain.side === 'bottom'
                  ? 'top-2 left-1/2 -translate-x-1/2 w-24 h-2 cursor-ns-resize'
                  : classroom.curtain.side === 'left'
                  ? 'right-2 top-1/2 -translate-y-1/2 h-24 w-2 cursor-ew-resize'
                  : 'left-2 top-1/2 -translate-y-1/2 h-24 w-2 cursor-ew-resize'
              }`}
            />
          </div>
        </div>
      )}

      {/* 2. Spotlight Focus Overlay */}
      {classroom.spotlight.active && (
        <div
          onPointerMove={(e) => {
            if (!spotlightDragRef.current) return;
            updateClassroom({
              spotlight: { ...classroom.spotlight, x: e.clientX, y: e.clientY },
            });
          }}
          onPointerUp={() => {
            spotlightDragRef.current = false;
          }}
          className="fixed inset-0 z-30 pointer-events-none"
        >
          <svg className="w-full h-full">
            <defs>
              <mask id="notation-spotlight-mask">
                <rect width="100%" height="100%" fill="white" />
                {classroom.spotlight.shape === 'circle' ? (
                  <circle
                    cx={classroom.spotlight.x}
                    cy={classroom.spotlight.y}
                    r={classroom.spotlight.radius}
                    fill="black"
                  />
                ) : (
                  <rect
                    x={classroom.spotlight.x - classroom.spotlight.radius * 1.4}
                    y={classroom.spotlight.y - classroom.spotlight.radius * 0.85}
                    width={classroom.spotlight.radius * 2.8}
                    height={classroom.spotlight.radius * 1.7}
                    rx="16"
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="rgba(0,0,0,0.78)"
              mask="url(#notation-spotlight-mask)"
            />
          </svg>

          {/* Draggable spotlight border ring */}
          <div
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              spotlightDragRef.current = true;
            }}
            style={{
              left: classroom.spotlight.x - classroom.spotlight.radius,
              top: classroom.spotlight.y - classroom.spotlight.radius,
              width: classroom.spotlight.radius * 2,
              height: classroom.spotlight.radius * 2,
            }}
            className={`pointer-events-auto absolute border-2 border-[var(--accent)]/80 cursor-move ${
              classroom.spotlight.shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
            }`}
          />

          {/* Spotlight controls pill */}
          <div className="pointer-events-auto fixed top-20 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-full studio-glass shadow-2xl text-xs">
            <span className="text-[var(--accent)] font-bold">Spotlight</span>
            <input
              type="range"
              min={70}
              max={340}
              value={classroom.spotlight.radius}
              onChange={(e) =>
                updateClassroom({
                  spotlight: { ...classroom.spotlight, radius: Number(e.target.value) },
                })
              }
              className="w-24 accent-[var(--accent)]"
            />
            <button
              onClick={() =>
                updateClassroom({
                  spotlight: {
                    ...classroom.spotlight,
                    shape: classroom.spotlight.shape === 'circle' ? 'rect' : 'circle',
                  },
                })
              }
              className="px-2 py-0.5 rounded bg-white/10 text-white"
            >
              {classroom.spotlight.shape === 'circle' ? 'Rect' : 'Circle'}
            </button>
            <button
              onClick={() =>
                updateClassroom({ spotlight: { ...classroom.spotlight, active: false } })
              }
              className="p-1 rounded-full bg-rose-500/20 text-rose-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Countdown Timer / Stopwatch Widget */}
      {classroom.timerOpen && (
        <div className="fixed top-20 right-5 z-40 w-64 rounded-2xl studio-glass shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
              <Timer className="w-4 h-4" />
              <span>{stopwatchMode ? 'Stopwatch' : 'Class Timer'}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setTimerRunning(false);
                  setStopwatchMode(!stopwatchMode);
                  setSecondsLeft(stopwatchMode ? 180 : 0);
                }}
                className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#d0d8cb]"
              >
                {stopwatchMode ? 'Countdown' : 'Stopwatch'}
              </button>
              <button
                onClick={() => updateClassroom({ timerOpen: false })}
                className="p-1 rounded hover:bg-white/10 text-[var(--text-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="text-center font-mono text-4xl font-extrabold tracking-wider text-white py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            {formatTime(secondsLeft)}
          </div>

          {!stopwatchMode && (
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {[60, 180, 300].map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(preset);
                  }}
                  className="py-1 rounded-lg bg-white/8 hover:bg-white/15 font-semibold"
                >
                  {preset / 60}m
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setTimerRunning(!timerRunning)}
              className="flex-1 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{timerRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(stopwatchMode ? 0 : 180);
              }}
              className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-white"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 4. Floating Scientific Calculator */}
      {classroom.calculatorOpen && (
        <div className="fixed bottom-20 right-5 z-40 w-72 rounded-2xl studio-glass shadow-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent)]">
              <CalcIcon className="w-4 h-4" />
              <span>Scientific Calculator</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={stampCalcToBoard}
                title="Stamp result onto board"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold hover:bg-[var(--accent)] hover:text-white"
              >
                <Send className="w-2.5 h-2.5" />
                Stamp
              </button>
              <button
                onClick={() => updateClassroom({ calculatorOpen: false })}
                className="p-1 rounded hover:bg-white/10 text-[var(--text-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-xl studio-input p-2.5 text-right font-mono">
            <div className="text-xs text-[var(--text-muted)] truncate min-h-[16px]">{calcExpr || '0'}</div>
            <div className="text-xl font-bold text-[var(--accent)] truncate">{calcResult}</div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 text-xs font-semibold">
            {[
              'sin(', 'cos(', 'tan(', 'sqrt(',
              'log(', 'ln(', 'pi', '^',
              '(', ')', 'C', '⌫',
              '7', '8', '9', '/',
              '4', '5', '6', '*',
              '1', '2', '3', '-',
              '0', '.', '=', '+',
            ].map((btn) => (
              <button
                key={btn}
                onClick={() => pressCalc(btn)}
                className={`py-2 rounded-lg transition ${
                  btn === '='
                    ? 'bg-[var(--accent)] text-white font-extrabold'
                    : btn === 'C'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-white/8 hover:bg-white/16 text-[#f3f6f0]'
                }`}
              >
                {btn}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

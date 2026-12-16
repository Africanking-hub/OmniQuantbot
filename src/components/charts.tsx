import { useId, useMemo, useState } from 'react';
import type { Candle, Dir } from '../engine/types';
import { TONE } from './ui';

const UP = TONE.up;
const DN = TONE.down;

/* ---------------- candlestick chart ---------------- */
export interface Overlay { entry: number; sl: number; tp: [number, number, number]; dir: Dir; be: boolean }

export function Candles({ candles, dp, overlay = null, n = 92 }: { candles: Candle[]; dp: number; overlay?: Overlay | null; n?: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 1000;
  const H = 400;
  const padT = 14;
  const padB = 64;

  const view = useMemo(() => candles.slice(-n), [candles, n]);
  const { min, max } = useMemo(() => {
    let mn = Infinity, mx = -Infinity;
    for (const c of view) { mn = Math.min(mn, c.l); mx = Math.max(mx, c.h); }
    if (overlay) {
      mn = Math.min(mn, overlay.sl, ...overlay.tp);
      mx = Math.max(mx, overlay.sl, ...overlay.tp);
    }
    const pad = (mx - mn) * 0.06 || 1;
    return { min: mn - pad, max: mx + pad };
  }, [view, overlay]);

  const y = (v: number) => padT + ((max - v) / (max - min)) * (H - padT - padB);
  const cw = W / view.length;
  const bw = Math.max(2.5, cw * 0.58);
  const volMax = Math.max(...view.map((c) => c.v)) || 1;

  const ema = (p: number) => {
    const k = 2 / (p + 1);
    let e = view[0].c;
    return view.map((c, i) => { e = i === 0 ? c.c : c.c * k + e * (1 - k); return { x: i * cw + cw / 2, y: y(e) }; });
  };
  const ema20 = useMemo(() => ema(20), [view, min, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const ema50 = useMemo(() => ema(50), [view, min, max]); // eslint-disable-line react-hooks/exhaustive-deps

  /* structures: order blocks + FVGs (data-derived) */
  const structs = useMemo(() => {
    const obs: { y1: number; y2: number; tone: string }[] = [];
    const fvgs: { y1: number; y2: number; tone: string }[] = [];
    const avg = view.reduce((a, c) => a + (c.h - c.l), 0) / view.length;
    for (let i = view.length - 6; i >= Math.max(2, view.length - 40) && obs.length < 2; i--) {
      const c = view[i];
      if (c.h - c.l > avg * 1.55) obs.push({ y1: y(Math.max(c.o, c.c)), y2: y(Math.min(c.o, c.c)), tone: c.c >= c.o ? UP : DN });
    }
    for (let i = view.length - 4; i >= 2 && fvgs.length < 2; i--) {
      const a = view[i - 1], b = view[i + 1];
      if (b.l > a.h) fvgs.push({ y1: y(b.l), y2: y(a.h), tone: TONE.info });
      else if (b.h < a.l) fvgs.push({ y1: y(a.l), y2: y(b.h), tone: TONE.info });
    }
    return { obs, fvgs };
  }, [view, min, max]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = view[view.length - 1];
  const gridLevels = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4);
  const hc = hov !== null ? view[hov] : null;

  const line = (v: number, color: string, label: string, dash = '5 4') => (
    v >= min && v <= max ? (
      <g>
        <line x1={0} x2={W} y1={y(v)} y2={y(v)} stroke={color} strokeWidth="1" strokeDasharray={dash} opacity="0.85" />
        <rect x={W - 74} y={y(v) - 8} width={72} height={15} fill="#0c1421" stroke={color} strokeWidth="0.6" rx="2" />
        <text x={W - 38} y={y(v) + 3.5} textAnchor="middle" fontSize="9.5" fill={color} fontFamily="IBM Plex Mono">{label}</text>
      </g>
    ) : null
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const idx = Math.floor(((e.clientX - r.left) / r.width) * view.length);
        setHov(Math.max(0, Math.min(view.length - 1, idx)));
      }}
      onMouseLeave={() => setHov(null)}>
      {/* grid */}
      {gridLevels.map((g, i) => (
        <g key={i}>
          <line x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="#16223a" strokeWidth="1" />
          <text x={6} y={y(g) - 4} fontSize="9.5" fill="#5b6d8f" fontFamily="IBM Plex Mono">{g.toFixed(dp)}</text>
        </g>
      ))}

      {/* structures */}
      {structs.fvgs.map((f, i) => (
        <g key={`f${i}`}>
          <rect x={W * 0.25} y={Math.min(f.y1, f.y2)} width={W * 0.75} height={Math.max(2, Math.abs(f.y2 - f.y1))} fill={f.tone} opacity="0.07" />
          <text x={W * 0.26} y={Math.min(f.y1, f.y2) + 10} fontSize="8.5" fill={f.tone} opacity="0.8" fontFamily="Chakra Petch" letterSpacing="1">FVG</text>
        </g>
      ))}
      {structs.obs.map((o, i) => (
        <g key={`o${i}`}>
          <rect x={W * 0.45} y={o.y1} width={W * 0.55} height={Math.max(2, o.y2 - o.y1)} fill={o.tone} opacity="0.08" stroke={o.tone} strokeOpacity="0.25" strokeWidth="0.7" />
          <text x={W * 0.46} y={o.y1 - 3} fontSize="8.5" fill={o.tone} opacity="0.85" fontFamily="Chakra Petch" letterSpacing="1">ORDER BLOCK</text>
        </g>
      ))}

      {/* volume */}
      {view.map((c, i) => (
        <rect key={`v${i}`} x={i * cw + (cw - bw) / 2} y={H - padB + 18 + (1 - c.v / volMax) * 38} width={bw} height={(c.v / volMax) * 38}
          fill={c.c >= c.o ? UP : DN} opacity="0.28" />
      ))}

      {/* candles */}
      {view.map((c, i) => {
        const up = c.c >= c.o;
        const col = up ? UP : DN;
        const x = i * cw + cw / 2;
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth="1" />
            <rect x={x - bw / 2} y={y(Math.max(c.o, c.c))} width={bw} height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))} fill={up ? '#0c1421' : col} stroke={col} strokeWidth="1.1" />
          </g>
        );
      })}

      {/* EMAs */}
      <polyline points={ema20.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={TONE.acc} strokeWidth="1.3" opacity="0.85" />
      <polyline points={ema50.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={TONE.warn} strokeWidth="1.3" opacity="0.7" />

      {/* trade overlay */}
      {overlay && (
        <g>
          {line(overlay.entry, TONE.acc, `ENTRY ${overlay.entry.toFixed(dp)}`, '2 3')}
          {line(overlay.sl, TONE.down, `SL ${overlay.sl.toFixed(dp)}`)}
          {line(overlay.tp[0], TONE.up, `TP1 ${overlay.tp[0].toFixed(dp)}`)}
          {line(overlay.tp[1], TONE.up, `TP2 ${overlay.tp[1].toFixed(dp)}`)}
          {line(overlay.tp[2], TONE.up, `TP3 ${overlay.tp[2].toFixed(dp)}`)}
        </g>
      )}

      {/* last price */}
      <g>
        <line x1={0} x2={W} y1={y(last.c)} y2={y(last.c)} stroke={last.c >= last.o ? UP : DN} strokeWidth="0.8" strokeDasharray="1 4" opacity="0.9" />
        <rect x={W - 74} y={y(last.c) - 9} width={72} height={17} fill={last.c >= last.o ? UP : DN} rx="2" />
        <text x={W - 38} y={y(last.c) + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#06121a" fontFamily="IBM Plex Mono">{last.c.toFixed(dp)}</text>
      </g>

      {/* crosshair */}
      {hc && hov !== null && (
        <g>
          <line x1={hov * cw + cw / 2} x2={hov * cw + cw / 2} y1={padT} y2={H - padB + 12} stroke="#8ea3c4" strokeWidth="0.7" strokeDasharray="3 4" opacity="0.6" />
          <rect x={8} y={8} width={172} height={40} fill="#0c1421" stroke="#28395c" strokeWidth="0.8" rx="3" />
          <text x={16} y={24} fontSize="9.5" fill="#8ea3c4" fontFamily="IBM Plex Mono">O {hc.o.toFixed(dp)}  H {hc.h.toFixed(dp)}</text>
          <text x={16} y={40} fontSize="9.5" fill="#8ea3c4" fontFamily="IBM Plex Mono">L {hc.l.toFixed(dp)}  C {hc.c.toFixed(dp)}</text>
        </g>
      )}

      <text x={6} y={H - 8} fontSize="9" fill="#3c4d6e" fontFamily="Chakra Petch" letterSpacing="2">M15 · {view.length} BARS · JARVIS-Ω FEED</text>
    </svg>
  );
}

/* ---------------- equity area ---------------- */
export function Equity({ points, base, h = 150, compare }: { points: number[]; base?: number; h?: number; compare?: number[] }) {
  const gid = useId().replace(/[:]/g, '');
  const W = 1000;
  const H = 260;
  /* benchmark series normalized so both start at the same level */
  const cmp = compare && compare.length > 1 && compare[0] !== 0
    ? compare.map((v) => v * (points[0] / compare[0]))
    : null;
  const min = Math.min(...points, ...(cmp ?? []));
  const max = Math.max(...points, ...(cmp ?? []));
  const span = max - min || 1;
  const x = (i: number, n: number) => (i / (n - 1)) * W;
  const y = (v: number) => 12 + ((max - v) / span) * (H - 34);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i, points.length).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const cmpPath = cmp ? cmp.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i, cmp.length).toFixed(1)},${y(p).toFixed(1)}`).join(' ') : null;
  const lastP = points[points.length - 1];
  const up = lastP >= (base ?? points[0]);
  const col = up ? TONE.up : TONE.down;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ maxHeight: h * 2 }} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`eg${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={col} stopOpacity="0.28" />
          <stop offset="100%" stopColor={col} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={0} x2={W} y1={12 + f * (H - 34)} y2={12 + f * (H - 34)} stroke="#141f35" strokeWidth="1" />
      ))}
      {base !== undefined && base >= min && base <= max && (
        <line x1={0} x2={W} y1={y(base)} y2={y(base)} stroke="#5b6d8f" strokeWidth="1" strokeDasharray="4 5" opacity="0.7" />
      )}
      <path d={`${path} L${W},${H} L0,${H} Z`} fill={`url(#eg${gid})`} />
      {cmpPath && <path d={cmpPath} fill="none" stroke="#8ea3c4" strokeWidth="1.4" strokeDasharray="6 6" opacity="0.65" />}
      <path d={path} fill="none" stroke={col} strokeWidth="2" style={{ filter: `drop-shadow(0 0 6px ${col}55)` }} />
      <circle cx={W} cy={y(lastP)} r="4" fill={col} className="glow-pulse" />
      <text x={8} y={20} fontSize="11" fill="#8ea3c4" fontFamily="IBM Plex Mono">{max.toFixed(0)}</text>
      <text x={8} y={H - 26} fontSize="11" fill="#8ea3c4" fontFamily="IBM Plex Mono">{min.toFixed(0)}</text>
    </svg>
  );
}

export function Spark({ points, w = 130, h = 34, tone = TONE.acc }: { points: number[]; w?: number; h?: number; tone?: string }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const pts = points.map((p, i) => `${(i / (points.length - 1)) * w},${h - 3 - ((p - min) / span) * (h - 6)}`).join(' ');
  const up = points[points.length - 1] >= points[0];
  const c = tone === 'auto' ? (up ? TONE.up : TONE.down) : tone;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline points={pts} fill="none" stroke={c} strokeWidth="1.5" />
      <circle cx={w} cy={h - 3 - ((points[points.length - 1] - min) / span) * (h - 6)} r="2.4" fill={c} />
    </svg>
  );
}

export function Histo({ bars, tone = TONE.acc, h = 110 }: { bars: number[]; tone?: string; h?: number }) {
  const max = Math.max(...bars) || 1;
  return (
    <div className="flex items-end gap-[3px] w-full" style={{ height: h }}>
      {bars.map((b, i) => (
        <div key={i} className="flex-1 rounded-t-[2px] transition-all duration-500 hover:opacity-100"
          style={{ height: `${Math.max(4, (b / max) * 100)}%`, background: tone, opacity: 0.35 + 0.6 * (b / max) }}
          title={b.toFixed(0)} />
      ))}
    </div>
  );
}

export function HeatGrid({ grid, xLabels, yLabels }: { grid: number[][]; xLabels: string[]; yLabels: string[] }) {
  const flat = grid.flat();
  const maxAbs = Math.max(...flat.map(Math.abs)) || 1;
  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `52px repeat(${xLabels.length}, 1fr)` }}>
      <div />
      {xLabels.map((x) => <div key={x} className="label !text-[8px] text-center pb-1">{x}</div>)}
      {grid.map((row, r) => (
        <FragmentRow key={r} label={yLabels[r]} row={row} maxAbs={maxAbs} />
      ))}
    </div>
  );
}
function FragmentRow({ label, row, maxAbs }: { label: string; row: number[]; maxAbs: number }) {
  return (
    <>
      <div className="label !text-[8px] flex items-center">{label}</div>
      {row.map((v, i) => {
        const t = v / maxAbs;
        const bg = v >= 0 ? `rgba(62,213,152,${0.12 + Math.abs(t) * 0.5})` : `rgba(244,88,107,${0.12 + Math.abs(t) * 0.5})`;
        return (
          <div key={i} className="h-7 rounded-[2px] flex items-center justify-center num text-[9px]" style={{ background: bg, color: Math.abs(t) > 0.5 ? '#06121a' : '#8ea3c4' }}>
            {v > 0 ? '+' : ''}{v.toFixed(2)}
          </div>
        );
      })}
    </>
  );
}

export function MonthStrip({ vals }: { vals: number[] }) {
  const M = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const maxAbs = Math.max(...vals.map(Math.abs)) || 1;
  return (
    <div className="grid grid-cols-12 gap-[3px]">
      {vals.map((v, i) => {
        const t = v / maxAbs;
        return (
          <div key={i} className="rounded-[2px] py-2 flex flex-col items-center gap-1"
            style={{ background: v >= 0 ? `rgba(62,213,152,${0.1 + Math.abs(t) * 0.45})` : `rgba(244,88,107,${0.1 + Math.abs(t) * 0.45})` }}>
            <span className="label !text-[8px]">{M[i]}</span>
            <span className="num text-[9px]" style={{ color: v >= 0 ? TONE.up : TONE.down }}>{v > 0 ? '+' : ''}{v.toFixed(1)}%</span>
          </div>
        );
      })}
    </div>
  );
}

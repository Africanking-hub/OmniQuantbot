import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/* ---------------- icons ---------------- */
const P: Record<string, ReactNode> = {
  grid: <><rect x="3.5" y="3.5" width="7" height="7" /><rect x="13.5" y="3.5" width="7" height="7" /><rect x="3.5" y="13.5" width="7" height="7" /><rect x="13.5" y="13.5" width="7" height="7" /></>,
  candle: <><path d="M7 4v3M7 15v4M4 7h6v8H4zM17 5v2M17 17v3M14 7h6v10h-6z" /></>,
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l6-6.5" /><circle cx="15" cy="15.5" r="1" fill="currentColor" /></>,
  brain: <><path d="M9.5 3.5a3 3 0 0 0-3 3 3.2 3.2 0 0 0-2 3 3.2 3.2 0 0 0 1.5 2.8A3.3 3.3 0 0 0 9 18.5c1 0 2-.4 2.5-1V6a3 3 0 0 0-2-2.5z" /><path d="M14.5 3.5a3 3 0 0 1 3 3 3.2 3.2 0 0 1 2 3 3.2 3.2 0 0 1-1.5 2.8A3.3 3.3 0 0 1 15 18.5c-1 0-2-.4-2.5-1V6a3 3 0 0 1 2-2.5z" /></>,
  flask: <><path d="M9.5 3h5M10 3v6L4.8 18a2 2 0 0 0 1.8 3h10.8a2 2 0 0 0 1.8-3L14 9V3" /><path d="M7.5 14.5h9" /></>,
  trophy: <><path d="M8 4h8v6a4 4 0 0 1-8 0z" /><path d="M8 5H4.5a3.5 3.5 0 0 0 3.6 3.5M16 5h3.5a3.5 3.5 0 0 1-3.6 3.5" /><path d="M12 14v4M8.5 21h7M12 18c-1.5 0-2 1.2-2 3h4c0-1.8-.5-3-2-3z" /></>,
  shield: <><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4.5" /></>,
  db: <><ellipse cx="12" cy="5.5" rx="7" ry="2.8" /><path d="M5 5.5v13c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-13" /><path d="M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8" /></>,
  loop: <><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></>,
  bolt: <path d="M13 2.5L4.5 13.5H11l-1 8L18.5 10H12z" />,
  map: <><circle cx="5.5" cy="6" r="2.2" /><circle cx="18.5" cy="6" r="2.2" /><circle cx="12" cy="18" r="2.2" /><path d="M7.5 7l3 8.5M16.5 7l-3 8.5M7.7 6h8.6" /></>,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="1.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  unlock: <><rect x="5" y="10.5" width="14" height="10" rx="1.5" /><path d="M8 10.5V7.5a4 4 0 0 1 7.8-1.2" /></>,
  check: <path d="M4.5 12.5l5 5L19.5 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  alert: <><path d="M12 3.5L1.8 20.5h20.4z" /><path d="M12 9.5v5" /><circle cx="12" cy="17.2" r="0.4" fill="currentColor" /></>,
  play: <path d="M7 4.5l12 7.5-12 7.5z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  chevR: <path d="M9 5l7 7-7 7" />,
  chevD: <path d="M5 9l7 7 7-7" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.2l3.4 2" /></>,
  download: <><path d="M12 3.5V15M7.5 10.5L12 15l4.5-4.5" /><path d="M4 17v3.5h16V17" /></>,
  refresh: <><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 3v5h-5" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4.5c4-2 8 2 12 0v9c-4 2-8-2-12 0" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  pulse: <path d="M2.5 12h4l2.5-7 4.5 14 2.5-7h5.5" />,
  cpu: <><rect x="6" y="6" width="12" height="12" rx="1" /><rect x="9.5" y="9.5" width="5" height="5" /><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 12.5l9 5 9-5M3 17l9 5 9-5" /></>,
  book: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17.5H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /></>,
  eye: <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  arrowUR: <path d="M6.5 17.5l11-11M8.5 6h9v9" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r="0.4" fill="currentColor" /></>,
  gate: <><path d="M4 20V9l8-5 8 5v11" /><path d="M9 20v-6h6v6" /><path d="M2.5 20h19" /></>,
  version: <><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /><path d="M8.8 8.8l6.4 6.4M17 14.5V7a2 2 0 0 0-2-2H9.5" /></>,
  bell: <><path d="M6 9.5a6 6 0 0 1 12 0c0 5 1.8 6 1.8 6H4.2S6 14.5 6 9.5" /><path d="M10 19.5a2.2 2.2 0 0 0 4 0" /></>,
};

export function I({ n, s = 15, c = '' }: { n: string; s?: number; c?: string }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${c}`} aria-hidden>
      {P[n] ?? <circle cx="12" cy="12" r="8" />}
    </svg>
  );
}

/* ---------------- primitives ---------------- */
export const TONE: Record<string, string> = {
  acc: '#4fd9e8', up: '#3ed598', down: '#f4586b', warn: '#f2b54a', info: '#6fa8ff', dim: '#5b6d8f', ink: '#dce8f9',
};

export function Panel({ children, className = '', hud = false, corners = false }: { children: ReactNode; className?: string; hud?: boolean; corners?: boolean }) {
  return <section className={`panel ${hud ? 'panel-hud' : ''} ${corners ? 'corners' : ''} ${className}`}>{children}</section>;
}

export function PHead({ icon, title, right, className = '' }: { icon?: string; title: string; right?: ReactNode; className?: string }) {
  return (
    <header className={`flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5 border-b border-line/70 ${className}`}>
      <div className="flex items-center gap-2 min-w-0">
        {icon && <span className="text-acc"><I n={icon} s={14} /></span>}
        <h3 className="label !text-[11px] !text-dim truncate">{title}</h3>
      </div>
      {right}
    </header>
  );
}

export function Badge({ tone = 'dim', children, sm = true }: { tone?: string; children: ReactNode; sm?: boolean }) {
  const map: Record<string, string> = {
    acc: 'text-acc border-acc/40 bg-acc/8', up: 'text-up border-up/40 bg-up/8',
    down: 'text-down border-down/40 bg-down/8', warn: 'text-warn border-warn/40 bg-warn/8',
    info: 'text-info border-info/40 bg-info/8', dim: 'text-dim border-line2 bg-panel2/60',
  };
  return (
    <span className={`inline-flex items-center gap-1 border font-disp font-semibold uppercase tracking-[0.12em] rounded-[3px] ${sm ? 'text-[9px] px-1.5 py-[2px]' : 'text-[10px] px-2 py-[3px]'} ${map[tone] ?? map.dim}`}>
      {children}
    </span>
  );
}

export function Dot({ tone = 'acc', pulse = false }: { tone?: string; pulse?: boolean }) {
  return <span className={`inline-block w-[7px] h-[7px] rounded-full ${pulse ? 'pulse-dot' : ''}`} style={{ background: TONE[tone] ?? TONE.dim, color: TONE[tone] }} />;
}

export function Btn({ children, onClick, tone = 'ghost', sm = true, disabled = false, className = '', title }: {
  children: ReactNode; onClick?: () => void; tone?: 'acc' | 'ghost' | 'danger' | 'ok' | 'warn'; sm?: boolean; disabled?: boolean; className?: string; title?: string;
}) {
  const map = {
    acc: 'bg-acc text-[#04252b] border-acc hover:bg-[#7ce6f2] font-semibold',
    ghost: 'bg-panel2/60 text-dim border-line2 hover:text-ink hover:border-acc/50',
    danger: 'bg-down/10 text-down border-down/40 hover:bg-down/20',
    ok: 'bg-up/10 text-up border-up/40 hover:bg-up/20',
    warn: 'bg-warn/10 text-warn border-warn/40 hover:bg-warn/20',
  };
  return (
    <button title={title} disabled={disabled} onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 border rounded-[4px] font-disp uppercase tracking-[0.1em] transition-all duration-150 active:translate-y-[1px] disabled:opacity-35 disabled:pointer-events-none ${sm ? 'text-[10px] px-2.5 py-1.5' : 'text-[11px] px-4 py-2'} ${map[tone]} ${className}`}>
      {children}
    </button>
  );
}

export function Toggle({ on, onChange, danger = false, label }: { on: boolean; onChange: (v: boolean) => void; danger?: boolean; label?: string }) {
  return (
    <button onClick={() => onChange(!on)} className="flex items-center gap-2 group" type="button">
      <span className={`relative w-9 h-[18px] rounded-full border transition-colors duration-200 ${on ? (danger ? 'bg-down/25 border-down/60' : 'bg-acc/25 border-acc/60') : 'bg-panel2 border-line2'}`}>
        <span className={`absolute top-[2px] w-[12px] h-[12px] rounded-full transition-all duration-200 ${on ? (danger ? 'left-[20px] bg-down' : 'left-[20px] bg-acc') : 'left-[2px] bg-faint'}`} />
      </span>
      {label && <span className="label group-hover:text-dim transition-colors">{label}</span>}
    </button>
  );
}

export function Bar({ v, max = 100, tone = 'acc', h = 4, className = '' }: { v: number; max?: number; tone?: string; h?: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, (v / max) * 100));
  return (
    <div className={`w-full rounded-full bg-line/60 overflow-hidden ${className}`} style={{ height: h }}>
      <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${pct}%`, background: TONE[tone] ?? TONE.acc, boxShadow: `0 0 8px ${TONE[tone] ?? TONE.acc}55` }} />
    </div>
  );
}

export function Arc({ v, max, size = 120, tone = 'acc', label, sub, warnAt }: { v: number; max: number; size?: number; tone?: string; label: string; sub?: string; warnAt?: number }) {
  const frac = Math.max(0, Math.min(1, v / max));
  const C = Math.PI * 40;
  const t = warnAt !== undefined && frac >= warnAt ? 'down' : tone;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size * 0.62} viewBox="0 0 100 62">
        <path d="M 10 54 A 40 40 0 0 1 90 54" fill="none" stroke="#1a2740" strokeWidth="7" strokeLinecap="round" />
        <path d="M 10 54 A 40 40 0 0 1 90 54" fill="none" stroke={TONE[t]} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - frac)} className="transition-all duration-700 ease-out"
          style={{ filter: `drop-shadow(0 0 5px ${TONE[t]}66)` }} />
        <text x="50" y="47" textAnchor="middle" fontSize="15" fontWeight="600" fill={TONE[t]} fontFamily="IBM Plex Mono">{Math.round(frac * 100)}%</text>
      </svg>
      <div className="label !text-[9px]">{label}</div>
      {sub && <div className="num text-[10px] text-faint -mt-0.5">{sub}</div>}
    </div>
  );
}

export function KV({ k, v, mono = true }: { k: string; v: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px]">
      <span className="text-[11px] text-faint">{k}</span>
      <span className={`${mono ? 'num' : ''} text-[11px] text-ink`}>{v}</span>
    </div>
  );
}

export function Tabs({ items, val, onChange, className = '' }: { items: { k: string; label: string }[]; val: string; onChange: (k: string) => void; className?: string }) {
  return (
    <div className={`flex items-center gap-1 flex-wrap ${className}`}>
      {items.map((it) => (
        <button key={it.k} onClick={() => onChange(it.k)}
          className={`font-disp text-[10px] uppercase tracking-[0.12em] px-2.5 py-1.5 rounded-[3px] border transition-all duration-150 ${val === it.k ? 'text-acc border-acc/50 bg-acc/8' : 'text-faint border-transparent hover:text-dim hover:border-line'}`}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, icon = 'gate', children, w = 460 }: { open: boolean; onClose: () => void; title: string; icon?: string; children: ReactNode; w?: number }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-[#02040a]/80 backdrop-blur-[3px]" onClick={onClose} />
      <div className="relative panel corners" style={{ width: w, maxWidth: '100%', animation: 'fadeUp .3s cubic-bezier(.2,.7,.2,1)' }}>
        <PHead icon={icon} title={title} right={<button onClick={onClose} className="text-faint hover:text-down transition-colors"><I n="x" s={14} /></button>} />
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function Reveal({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.06 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`} style={{ animationDelay: `${d}ms` }}>
      {children}
    </div>
  );
}

export function FlashNum({ v, dp = 2, className = '' }: { v: number; dp?: number; className?: string }) {
  const prev = useRef(v);
  const [cls, setCls] = useState('');
  useEffect(() => {
    if (v > prev.current) setCls('flash-up');
    else if (v < prev.current) setCls('flash-dn');
    prev.current = v;
    const id = setTimeout(() => setCls(''), 900);
    return () => clearTimeout(id);
  }, [v]);
  return <span key={v} className={`num ${cls} ${className}`}>{v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })}</span>;
}

export function Th({ children, className = '', right = false }: { children?: ReactNode; className?: string; right?: boolean }) {
  return <th className={`label !text-[9px] font-semibold px-3 py-2 whitespace-nowrap ${right ? 'text-right' : 'text-left'} ${className}`}>{children}</th>;
}
export function Td({ children, className = '', right = false }: { children?: ReactNode; className?: string; right?: boolean }) {
  return <td className={`px-3 py-2 text-[11.5px] whitespace-nowrap ${right ? 'text-right num' : ''} ${className}`}>{children}</td>;
}

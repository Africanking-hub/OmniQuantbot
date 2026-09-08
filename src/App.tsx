import { useEffect, useMemo, useRef, useState } from 'react';
import { StoreProvider, useApp } from './store';
import { ago, exportCsv, sessionOf, clockUTC, sgnMoney } from './engine/sim';
import { Badge, Btn, Dot, FlashNum, I, Modal } from './components/ui';
import { Boot } from './components/Boot';
import Command from './views/Command';
import Terminal from './views/Terminal';
import { BrainView, ScannerView } from './views/ScannerBrain';
import Arena from './views/Arena';
import Backtest from './views/Backtest';
import { MemoryView, RiskView } from './views/RiskMemory';
import { ExecutionView, LearningView } from './views/LearningExec';
import { ArchitectureView, SettingsView } from './views/ArchSettings';
import Analysts from './views/Analysts';

const NAV: { group: string; items: { k: string; label: string; icon: string }[] }[] = [
  { group: 'Operate', items: [{ k: 'command', label: 'Command Center', icon: 'grid' }, { k: 'terminal', label: 'Terminal', icon: 'candle' }, { k: 'execution', label: 'Execution', icon: 'bolt' }] },
  { group: 'Analyze', items: [{ k: 'scanner', label: 'Scanner', icon: 'radar' }, { k: 'brain', label: 'Brain', icon: 'brain' }, { k: 'backtest', label: 'Backtest Lab', icon: 'flask' }, { k: 'analysts', label: 'Analyst Desk', icon: 'cpu' }] },
  { group: 'Govern', items: [{ k: 'arena', label: 'Strategy Arena', icon: 'trophy' }, { k: 'risk', label: 'Risk Engine', icon: 'shield' }, { k: 'memory', label: 'Memory', icon: 'db' }, { k: 'learning', label: 'Learning Loop', icon: 'loop' }] },
  { group: 'System', items: [{ k: 'architecture', label: 'Architecture', icon: 'map' }, { k: 'settings', label: 'Settings', icon: 'gear' }] },
];

const TITLES: Record<string, string> = {
  command: 'Command Center', terminal: 'Terminal', execution: 'Execution Desk', scanner: 'Market Scanner',
  brain: 'Decision Brain', backtest: 'Backtest Lab', arena: 'Strategy Arena', risk: 'Risk Engine',
  memory: 'Memory Vault', learning: 'Learning Loop', architecture: 'Architecture', settings: 'Settings',
  analysts: 'Institutional Analyst Desk',
};

function Clock() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const h = new Date(now).getUTCHours();
  return (
    <div className="hidden md:flex items-center gap-2.5">
      <span className="num text-[11px] text-dim">{clockUTC(now)} <span className="text-faint text-[9px]">UTC</span></span>
      <Badge tone={h >= 7 && h < 21 ? 'acc' : 'dim'}>{sessionOf(h)}</Badge>
    </div>
  );
}

function Ticker() {
  const { s } = useApp();
  const items = s.symbols.map((z) => ({ sym: z.sym, p: z.price, c: ((z.price - z.dayOpen) / z.dayOpen) * 100, dp: z.dp }));
  return (
    <div className="hidden lg:block flex-1 overflow-hidden mx-4 border-x border-line/60 h-full">
      <div className="ticker-track flex items-center h-full w-max px-4">
        {[...items, ...items].map((it, i) => (
          <span key={i} className="flex items-center gap-2 whitespace-nowrap pr-7">
            <span className="font-disp font-semibold text-[10px] tracking-[0.14em] text-dim">{it.sym}</span>
            <FlashNum v={it.p} dp={it.dp} className="text-[10.5px] text-ink" />
            <span className={`num text-[9px] ${it.c >= 0 ? 'text-up' : 'text-down'}`}>{it.c >= 0 ? '▲' : '▼'}{Math.abs(it.c).toFixed(2)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Toasts() {
  const { s, d } = useApp();
  const tone: Record<string, string> = { info: 'var(--color-info)', ok: 'var(--color-up)', warn: 'var(--color-warn)', crit: 'var(--color-down)' };
  return (
    <div className="fixed bottom-4 right-4 z-[95] space-y-2 w-[320px]">
      {s.toasts.map((t) => (
        <ToastItem key={t.id} id={t.id} level={t.level} text={t.text} tone={tone[t.level]} onDone={(id) => d({ type: 'DISMISS_TOAST', id })} />
      ))}
    </div>
  );
}
function ToastItem({ id, text, tone, onDone, level }: { id: string; text: string; tone: string; level: string; onDone: (id: string) => void }) {
  useEffect(() => { const t = setTimeout(() => onDone(id), 4600); return () => clearTimeout(t); }, [id, onDone]);
  return (
    <div className="panel flex items-start gap-2.5 px-3.5 py-3" style={{ borderLeft: `3px solid ${tone}`, animation: 'fadeUp .3s cubic-bezier(.2,.7,.2,1)' }}>
      <span className="mt-0.5" style={{ color: tone }}><I n={level === 'crit' ? 'alert' : level === 'ok' ? 'check' : level === 'warn' ? 'alert' : 'info'} s={13} /></span>
      <p className="text-[11.5px] text-dim leading-snug flex-1">{text}</p>
      <button onClick={() => onDone(id)} className="text-faint hover:text-down transition-colors"><I n="x" s={11} /></button>
    </div>
  );
}

function Palette({ open, onClose, onNotifs }: { open: boolean; onClose: () => void; onNotifs: () => void }) {
  const { s, d } = useApp();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => ref.current?.focus(), 30); } }, [open]);

  const items = useMemo(() => {
    const nav = NAV.flatMap((g) => g.items).map((it) => ({ label: it.label, hint: 'view', icon: it.icon, run: () => d({ type: 'NAV', view: it.k }) }));
    const acts = [
      { label: 'Force scanner sweep', hint: 'action', icon: 'refresh', run: () => d({ type: 'FORCE_SCAN' }) },
      { label: 'Write rank snapshot', hint: 'action', icon: 'db', run: () => d({ type: 'SNAPSHOT' }) },
      { label: s.riskLocked ? 'Release risk lock' : 'Engage manual risk lock', hint: 'action', icon: s.riskLocked ? 'unlock' : 'lock', run: () => d({ type: 'SET_LOCK', on: !s.riskLocked }) },
      { label: 'Re-sync market feed now', hint: 'action', icon: 'refresh', run: () => d({ type: 'FEED_RECONNECT' }) },
      { label: 'Export trades CSV', hint: 'action', icon: 'download', run: () => { const b = new Blob([exportCsv(s)], { type: 'text/csv' }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = 'jarvis-omega-trades.csv'; a.click(); URL.revokeObjectURL(u); } },
      { label: 'Open notifications', hint: 'action', icon: 'bell', run: () => onNotifs() },
      { label: `Switch to ${s.settings.mode === 'PAPER' ? 'LIVE' : 'PAPER'} mode`, hint: 'action', icon: 'gear', run: () => d({ type: 'NAV', view: 'settings' }) },
    ];
    return [...nav, ...acts].filter((x) => x.label.toLowerCase().includes(q.toLowerCase()));
  }, [q, s.riskLocked, s.settings.mode, d, s]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(items.length - 1, i + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
      if (e.key === 'Enter' && items[idx]) { items[idx].run(); onClose(); }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, items, idx, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[92] flex items-start justify-center pt-[12vh] p-4">
      <div className="absolute inset-0 bg-[#02040a]/75 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative panel corners w-[520px] max-w-full overflow-hidden" style={{ animation: 'fadeUp .25s cubic-bezier(.2,.7,.2,1)' }}>
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-line/70">
          <I n="search" s={15} c="text-acc" />
          <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Jump to module or run a command…"
            className="flex-1 bg-transparent text-[13px] text-ink placeholder:text-faint outline-none" />
          <span className="num text-[9px] text-faint border border-line rounded-[3px] px-1.5 py-0.5">ESC</span>
        </div>
        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {items.map((it, i) => (
            <button key={it.label} onClick={() => { it.run(); onClose(); }} onMouseEnter={() => setIdx(i)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-left transition-colors ${i === idx ? 'bg-acc/10 text-acc' : 'text-dim hover:text-ink'}`}>
              <I n={it.icon} s={14} />
              <span className="text-[12px] flex-1">{it.label}</span>
              <span className={`label !text-[8px] ${i === idx ? '!text-acc/70' : ''}`}>{it.hint}</span>
              {i === idx && <I n="chevR" s={11} />}
            </button>
          ))}
          {items.length === 0 && <p className="text-[11px] text-faint px-3 py-6 text-center">No matching module or command.</p>}
        </div>
      </div>
    </div>
  );
}

function NotifDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, d } = useApp();
  const toneDot: Record<string, string> = { info: 'info', ok: 'up', warn: 'warn', crit: 'down' };
  return (
    <>
      <div className={`fixed inset-0 z-[80] bg-[#02040a]/60 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={onClose} />
      <aside className={`fixed top-0 right-0 bottom-0 z-[85] w-[370px] max-w-[92vw] border-l border-line bg-bg1/97 backdrop-blur-md flex flex-col transition-transform duration-300 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}
        style={{ boxShadow: open ? '-24px 0 60px rgba(0,0,0,.55)' : 'none' }}>
        <header className="flex items-center justify-between px-4 py-3.5 border-b border-line/70">
          <div className="flex items-center gap-2">
            <I n="bell" s={14} c="text-acc" />
            <span className="font-disp font-bold text-[12px] tracking-[0.16em] text-ink">NOTIFICATIONS</span>
            <span className="num text-[9px] text-faint">{s.notifs.length} stored</span>
          </div>
          <button onClick={onClose} className="text-faint hover:text-down transition-colors"><I n="x" s={14} /></button>
        </header>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line/60">
          <Btn sm onClick={() => d({ type: 'NOTIFS_READ' })}><I n="check" s={10} /> Mark all read</Btn>
          <Btn sm tone="danger" onClick={() => d({ type: 'NOTIFS_CLEAR' })}><I n="x" s={10} /> Clear history</Btn>
          <span className="ml-auto num text-[9px] text-faint">esc closes</span>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {s.notifs.map((n) => (
            <div key={n.id} className={`border rounded-[4px] px-3 py-2.5 flex gap-2.5 transition-colors ${n.read ? 'border-line/50 bg-panel2/20 opacity-60' : 'border-line bg-panel2/50'}`}>
              <span className="mt-[4px]"><Dot tone={toneDot[n.level] ?? 'info'} pulse={!n.read} /></span>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-dim leading-snug">{n.text}</p>
                <div className="label !text-[7.5px] mt-1">{n.level} · {ago(n.time)} ago · {new Date(n.time).toISOString().slice(11, 19)} UTC</div>
              </div>
            </div>
          ))}
          {s.notifs.length === 0 && (
            <div className="text-center py-12">
              <I n="bell" s={24} c="text-faint mx-auto" />
              <p className="text-[11px] text-faint mt-2">No notifications — every engine event, alert and self-write lands here.</p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function Shell() {
  const { s, d } = useApp();
  const [pal, setPal] = useState(false);
  const [liveModal, setLiveModal] = useState(false);
  const [typed, setTyped] = useState('');
  const [booting, setBooting] = useState(true);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const unread = s.notifs.filter((n) => !n.read).length;
  const view = s.ui.view;

  useEffect(() => {
    if (!notifsOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setNotifsOpen(false); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [notifsOpen]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((p) => !p); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const dayPnl = s.realizedToday + s.open.reduce((a, t) => a + t.uPnl, 0);
  const latency = 17 + ((s.t * 7) % 13);
  const upMs = Math.max(0, Date.now() - s.feed.uptimeStart);
  const upH = Math.floor(upMs / 3600000), upM = Math.floor((upMs % 3600000) / 60000), upS = Math.floor((upMs % 60000) / 1000);
  const upStr = `${String(upH).padStart(2, '0')}:${String(upM).padStart(2, '0')}:${String(upS).padStart(2, '0')}`;
  const feedTone = s.feed.status === 'LIVE' ? 'up' : s.feed.status === 'RECONNECTING' ? 'warn' : 'dim';
  const feedLabel = s.feed.status === 'LIVE' ? 'FEED LIVE' : s.feed.status === 'RECONNECTING' ? 'RE-SYNCING' : 'SIM FALLBACK';

  return (
    <div className="min-h-screen flex">
      {/* sidebar */}
      <aside className="w-[196px] shrink-0 border-r border-line/70 bg-bg1/60 backdrop-blur-sm flex flex-col sticky top-0 h-screen z-40 max-lg:w-[52px]">
        <div className="px-4 py-4 border-b border-line/70 flex items-center gap-2.5 max-lg:px-3 max-lg:justify-center">
          <div className="w-8 h-8 rounded-[5px] border border-acc/60 flex items-center justify-center relative shrink-0" style={{ boxShadow: '0 0 14px rgba(79,217,232,.25) inset' }}>
            <I n="cpu" s={16} c="text-acc" />
            <span className="absolute -top-[3px] -right-[3px]"><Dot tone={s.feed.status === 'LIVE' ? 'up' : s.feed.status === 'RECONNECTING' ? 'warn' : 'dim'} pulse /></span>
          </div>
          <div className="max-lg:hidden">
            <div className="font-disp font-bold text-[13px] tracking-[0.2em] text-ink leading-none">JARVIS</div>
            <div className="font-disp text-[9px] tracking-[0.34em] text-acc leading-none mt-1">OMEGA·OS</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4 max-lg:px-1.5">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="label !text-[8px] px-2.5 mb-1.5 max-lg:hidden">{g.group}</div>
              <div className="space-y-[3px]">
                {g.items.map((it) => {
                  const on = view === it.k;
                  return (
                    <button key={it.k} onClick={() => d({ type: 'NAV', view: it.k })} title={it.label}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-[4px] border-l-2 transition-all duration-150 max-lg:justify-center max-lg:px-0 ${on ? 'border-acc bg-acc/8 text-acc' : 'border-transparent text-faint hover:text-dim hover:bg-panel2/60'}`}>
                      <I n={it.icon} s={14} />
                      <span className="text-[11.5px] font-medium max-lg:hidden">{it.label}</span>
                      {it.k === 'learning' && (s.rules.some((r) => r.status === 'PROPOSED') || s.rotations.some((r) => r.status === 'PROPOSED')) && (
                        <span className="ml-auto max-lg:hidden"><Dot tone="warn" pulse /></span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-line/70 max-lg:hidden">
          <div className="flex items-center justify-between">
            <Badge tone={s.settings.mode === 'LIVE' ? 'down' : 'acc'}>{s.settings.mode}</Badge>
            <span className="num text-[9px] text-faint">v2.4.1</span>
          </div>
        </div>
      </aside>

      {/* main */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* topbar */}
        <header className="sticky top-0 z-50 h-[52px] border-b border-line/70 bg-bg0/85 backdrop-blur-md flex items-center px-4 gap-3">
          <div className="min-w-[150px]">
            <div className="label !text-[7.5px] !text-faint leading-none mb-1">JARVIS OMEGA / {TITLES[view]?.toUpperCase()}</div>
            <div className="font-disp font-bold text-[14px] tracking-[0.12em] text-ink leading-none">{TITLES[view]}</div>
          </div>
          <Ticker />
          <div className="flex items-center gap-3 ml-auto">
            {s.riskLocked && (
              <button onClick={() => d({ type: 'NAV', view: 'risk' })} className="flex items-center gap-1.5 border border-down/50 bg-down/8 rounded-[4px] px-2 py-1">
                <I n="lock" s={11} c="text-down" />
                <span className="font-disp text-[9px] font-bold tracking-[0.14em] text-down">RISK LOCK</span>
              </button>
            )}
            <button onClick={() => { setNotifsOpen(true); d({ type: 'NOTIFS_READ' }); }}
              title="Notifications" className="relative flex items-center border border-line rounded-[4px] px-2 py-[7px] text-faint hover:text-dim hover:border-line2 transition-colors">
              <I n="bell" s={14} />
              {unread > 0 && (
                <span className="absolute -top-[6px] -right-[6px] min-w-[16px] h-[16px] px-1 rounded-full bg-down text-white num text-[8.5px] font-semibold flex items-center justify-center" style={{ boxShadow: '0 0 8px rgba(244,88,107,.6)' }}>
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            <button onClick={() => d({ type: 'FEED_RECONNECT' })} title="Market data link — click to force re-sync"
              className={`flex items-center gap-2 border rounded-[4px] px-2.5 py-1 transition-colors border-line hover:border-line2`}>
              <Dot tone={feedTone} pulse />
              <span className={`font-disp text-[9px] font-bold tracking-[0.14em] ${s.feed.status === 'LIVE' ? 'text-up' : s.feed.status === 'RECONNECTING' ? 'text-warn' : 'text-faint'}`}>{feedLabel}</span>
              <span className="num text-[9px] text-faint hidden xl:inline" title="Engine uptime">{upStr}</span>
            </button>
            <Clock />
            <button onClick={() => (s.settings.mode === 'PAPER' ? (setTyped(''), setLiveModal(true)) : d({ type: 'SET_MODE', mode: 'PAPER' }))}
              className={`border rounded-[4px] px-2.5 py-1 font-disp text-[9.5px] font-bold tracking-[0.16em] transition-all ${s.settings.mode === 'LIVE' ? 'border-down/60 text-down bg-down/8' : 'border-acc/50 text-acc bg-acc/6 hover:bg-acc/12'}`}
              title="Toggle execution mode">
              {s.settings.mode === 'LIVE' ? '● LIVE' : '◦ PAPER'}
            </button>
            <button onClick={() => setPal(true)} className="flex items-center gap-2 border border-line rounded-[4px] px-2.5 py-1.5 text-faint hover:text-dim hover:border-line2 transition-colors">
              <I n="search" s={12} />
              <span className="num text-[9px] border border-line rounded-[3px] px-1">⌘K</span>
            </button>
          </div>
        </header>

        {/* content */}
        <main className="flex-1 p-4 max-w-[1600px] w-full mx-auto">
          <div key={view} style={{ animation: 'fadeUp .4s cubic-bezier(.2,.7,.2,1)' }}>
            {view === 'command' && <Command />}
            {view === 'terminal' && <Terminal />}
            {view === 'scanner' && <ScannerView />}
            {view === 'brain' && <BrainView />}
            {view === 'backtest' && <Backtest />}
            {view === 'analysts' && <Analysts />}
            {view === 'arena' && <Arena />}
            {view === 'risk' && <RiskView />}
            {view === 'memory' && <MemoryView />}
            {view === 'learning' && <LearningView />}
            {view === 'execution' && <ExecutionView />}
            {view === 'architecture' && <ArchitectureView />}
            {view === 'settings' && <SettingsView />}
          </div>
        </main>

        {/* status footer */}
        <footer className="border-t border-line/70 bg-bg1/70 px-4 py-2 flex items-center gap-4 flex-wrap text-[9.5px] num text-faint sticky bottom-0 z-40 backdrop-blur-sm">
          <span className="flex items-center gap-1.5"><Dot tone={feedTone} pulse />{feedLabel} · {s.feed.status === 'LIVE' ? 'binance ws' : 'auto-recover'}</span>
          <span>uptime {upStr}</span>
          <span>tick #{s.t}</span>
          <span>feed {s.feed.status === 'LIVE' ? `${latency}ms` : 're-routing'}</span>
          <span>reconnects {s.feed.reconnects}</span>
          <span>open {s.open.length}/{s.settings.maxOpen}</span>
          <span className={dayPnl >= 0 ? 'text-up' : 'text-down'}>session {sgnMoney(dayPnl)}</span>
          <span className="ml-auto hidden md:inline text-faint/80">research prototype · simulated data · not financial advice</span>
        </footer>
      </div>

      <Palette open={pal} onClose={() => setPal(false)} onNotifs={() => setNotifsOpen(true)} />
      <Toasts />
      <NotifDrawer open={notifsOpen} onClose={() => setNotifsOpen(false)} />
      {booting && <Boot onDone={() => setBooting(false)} />}

      <Modal open={liveModal} onClose={() => setLiveModal(false)} title="Arm Live Mode" icon="alert" w={440}>
        <p className="text-[12px] text-dim leading-relaxed">
          Arming LIVE switches routing semantics across execution, ticket and gates. Hard risk vetoes stay absolute.
          Fills remain simulated in this research build — nothing is sent to a broker.
        </p>
        <div className="mt-3">
          <div className="label mb-1.5">Type <span className="text-down">ENABLE LIVE</span> to arm</div>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ENABLE LIVE"
            className="w-full bg-bg1 border border-line rounded-[4px] px-3 py-2 num text-[12px] tracking-[0.2em]" />
        </div>
        <div className="mt-4 flex gap-2 justify-end">
          <Btn onClick={() => setLiveModal(false)}>Cancel</Btn>
          <Btn tone="danger" disabled={typed !== 'ENABLE LIVE'} onClick={() => { d({ type: 'SET_MODE', mode: 'LIVE' }); setLiveModal(false); }}>
            <I n="alert" s={11} /> Arm live
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

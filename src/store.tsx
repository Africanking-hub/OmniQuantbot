import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import type { Dispatch, ReactNode } from 'react';
import type { AppState, Dir, Settings, Toast } from './engine/types';
import {
  approveRotation, approveRule, closeManual, exportCsv, forceScan, LS_KEY, manualOrder,
  rejectRotation, rejectRule, seedState, setLock, snapshotNow, step,
} from './engine/sim';

export type Action =
  | { type: 'TICK' }
  | { type: 'NAV'; view?: string; sym?: string }
  | { type: 'SET_SETTINGS'; patch: Partial<Settings> }
  | { type: 'SET_MODE'; mode: 'PAPER' | 'LIVE' }
  | { type: 'APPROVE_ROTATION' }
  | { type: 'REJECT_ROTATION'; why: string }
  | { type: 'APPROVE_RULE'; id: string }
  | { type: 'REJECT_RULE'; id: string }
  | { type: 'FORCE_SCAN' }
  | { type: 'SNAPSHOT' }
  | { type: 'SET_LOCK'; on: boolean }
  | { type: 'MANUAL_ORDER'; sym: string; dir: Dir }
  | { type: 'CLOSE_TRADE'; id: string }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'CLEAR_ACTIVITY' }
  | { type: 'DISMISS_TOAST'; id: string }
  | { type: 'TOAST'; toast: Toast }
  | { type: 'RESET' };

const aid = () => `a-${Math.random().toString(36).slice(2, 9)}`;
const clone = (s: AppState, fn: (c: AppState) => void): AppState => {
  const c = structuredClone(s);
  fn(c);
  return c;
};
const act = (level: 'info' | 'ok' | 'warn' | 'crit', text: string, module: string) =>
  ({ id: aid(), time: Date.now(), level, text, module });

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'TICK':
      return s.paused ? s : step(s);
    case 'NAV':
      return { ...s, ui: { view: a.view ?? s.ui.view, termSym: a.sym ?? s.ui.termSym } };
    case 'SET_SETTINGS':
      return clone(s, (c) => { c.settings = { ...c.settings, ...a.patch }; });
    case 'SET_MODE':
      return clone(s, (c) => {
        c.settings.mode = a.mode;
        c.activity.unshift(act(a.mode === 'LIVE' ? 'crit' : 'ok',
          a.mode === 'LIVE' ? 'MODE → LIVE armed. Execution gates unchanged; fills remain simulated in this prototype.' : 'MODE → PAPER. All execution routed to simulator.', 'EXECUTION'));
        c.toasts.push({ id: aid(), level: a.mode === 'LIVE' ? 'warn' : 'ok', text: a.mode === 'LIVE' ? 'LIVE mode armed — handle with care' : 'Back in PAPER mode' });
      });
    case 'APPROVE_ROTATION': return clone(s, approveRotation);
    case 'REJECT_ROTATION': return clone(s, (c) => rejectRotation(c, a.why));
    case 'APPROVE_RULE': return clone(s, (c) => approveRule(c, a.id));
    case 'REJECT_RULE': return clone(s, (c) => rejectRule(c, a.id));
    case 'FORCE_SCAN': return clone(s, forceScan);
    case 'SNAPSHOT': return clone(s, snapshotNow);
    case 'SET_LOCK': return clone(s, (c) => setLock(c, a.on));
    case 'MANUAL_ORDER': return clone(s, (c) => manualOrder(c, a.sym, a.dir));
    case 'CLOSE_TRADE': return clone(s, (c) => closeManual(c, a.id));
    case 'TOGGLE_PAUSE':
      return clone(s, (c) => {
        c.paused = !c.paused;
        c.activity.unshift(act('info', c.paused ? 'Engine stream PAUSED by operator' : 'Engine stream RESUMED', 'SYSTEM'));
      });
    case 'CLEAR_ACTIVITY':
      return clone(s, (c) => { c.activity = []; });
    case 'DISMISS_TOAST':
      return { ...s, toasts: s.toasts.filter((t) => t.id !== a.id) };
    case 'TOAST':
      return { ...s, toasts: [...s.toasts, a.toast].slice(-5) };
    case 'RESET':
      try { localStorage.removeItem(LS_KEY); } catch { /* noop */ }
      return seedState();
    default:
      return s;
  }
}

function init(): AppState {
  let saved: Partial<Settings> | undefined;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) saved = (JSON.parse(raw) as { settings: Partial<Settings> }).settings;
  } catch { /* noop */ }
  return seedState(saved);
}

const Ctx = createContext<{ s: AppState; d: Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, undefined, init);
  const pausedRef = useRef(s.paused);
  pausedRef.current = s.paused;

  useEffect(() => {
    const id = setInterval(() => { if (!pausedRef.current) d({ type: 'TICK' }); }, 1400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ settings: s.settings })); } catch { /* noop */ }
    document.documentElement.setAttribute('data-motion', s.settings.motion ? 'on' : 'off');
  }, [s.settings]);

  return <Ctx.Provider value={{ s, d }}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}

export { exportCsv };

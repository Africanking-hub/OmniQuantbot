import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import type { Dispatch, ReactNode } from 'react';
import type { AppState, Dir, Settings, Toast } from './engine/types';
import {
  approveRotation, approveRule, closeManual, forceScan, LS_KEY, manualOrder,
  rejectRotation, rejectRule, seedState, setLock, snapshotNow, step,
} from './engine/sim';

export type Action =
  | { type: 'TICK' }
  | { type: 'FEED_STATUS'; status: AppState['feed']['status'] }
  | { type: 'FEED_RECONNECT' }
  | { type: 'NAV'; view?: string; sym?: string }
  | { type: 'APPROVE_ROTATION' }
  | { type: 'REJECT_ROTATION'; why: string }
  | { type: 'APPROVE_RULE'; id: string }
  | { type: 'REJECT_RULE'; id: string }
  | { type: 'SET_SETTINGS'; patch: Partial<Settings> }
  | { type: 'SET_MODE'; mode: Settings['mode'] }
  | { type: 'SET_LOCK'; on: boolean }
  | { type: 'SNAPSHOT' }
  | { type: 'FORCE_SCAN' }
  | { type: 'MANUAL_ORDER'; sym: string; dir: Dir }
  | { type: 'CLOSE_TRADE'; id: string }
  | { type: 'DISMISS_TOAST'; id: string }
  | { type: 'NOTIFS_READ' }
  | { type: 'NOTIFS_CLEAR' }
  | { type: 'RESET' }
  | { type: 'TOAST'; toast: Toast };

const act = (level: 'info' | 'ok' | 'warn' | 'crit', text: string, module: string) => ({
  id: Math.random().toString(36).slice(2, 9), time: Date.now(), level, text, module,
});

const clone = (s: AppState, mutate: (c: AppState) => void): AppState => {
  const c = structuredClone(s);
  mutate(c);
  return c;
};

function loadSettings(): Partial<Settings> | undefined {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return undefined;
    const p = JSON.parse(raw);
    return p && typeof p === 'object' ? (p as Partial<Settings>) : undefined;
  } catch { return undefined; }
}

/* every toast also lands in the persistent notification drawer */
function reducer(s: AppState, a: Action): AppState {
  const next = coreReducer(s, a);
  if (next.toasts.length) {
    const fresh = next.toasts.filter((t) => !next.notifs.some((n) => n.id === t.id));
    if (fresh.length) {
      next.notifs = [...fresh.map((t) => ({ id: t.id, time: Date.now(), level: t.level, text: t.text, read: false })), ...next.notifs].slice(0, 45);
    }
  }
  return next;
}

function coreReducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'TICK': {
      // 24/7 — the market never pauses; latest live quotes are absorbed on every beat
      const c = clone(s, (cc) => {
        cc.feed.live = { ...feedCtl.live };
        cc.feed.lastMsg = feedCtl.lastMsg;
      });
      return step(c);
    }
    case 'FEED_STATUS':
      return clone(s, (c) => {
        if (c.feed.status === a.status) return;
        c.feed.status = a.status;
        if (a.status === 'LIVE') {
          c.activity.unshift(act('ok', 'Live market feed connected — BTC & ETH streaming (Binance WS)', 'FEED'));
          c.toasts.push({ id: Math.random().toString(36).slice(2, 8), level: 'ok', text: 'Live market feed connected' });
        } else if (a.status === 'RECONNECTING') {
          c.feed.reconnects += 1;
          c.activity.unshift(act('warn', `Feed link down — auto-reconnect #${c.feed.reconnects} armed, sim fallback engaged`, 'FEED'));
        } else {
          c.activity.unshift(act('info', 'Feed stale — streaming from SIM fallback until the link restores', 'FEED'));
        }
        c.activity = c.activity.slice(0, 48);
        c.toasts = c.toasts.slice(-4);
      });
    case 'FEED_RECONNECT': {
      reconnectFeed();
      return clone(s, (c) => c.activity.unshift(act('info', 'Manual feed re-sync requested by operator', 'FEED')));
    }
    case 'NAV':
      return clone(s, (c) => {
        c.ui.view = a.view ?? c.ui.view;
        c.ui.termSym = a.sym ?? c.ui.termSym;
      });
    case 'APPROVE_ROTATION': return clone(s, (c) => approveRotation(c));
    case 'REJECT_ROTATION': return clone(s, (c) => rejectRotation(c, a.why));
    case 'APPROVE_RULE': return clone(s, (c) => approveRule(c, a.id));
    case 'REJECT_RULE': return clone(s, (c) => rejectRule(c, a.id));
    case 'SET_SETTINGS':
      return clone(s, (c) => { Object.assign(c.settings, a.patch); });
    case 'SET_MODE':
      return clone(s, (c) => {
        c.settings.mode = a.mode;
        c.activity.unshift(act(a.mode === 'LIVE' ? 'warn' : 'info',
          a.mode === 'LIVE' ? 'LIVE mode armed by operator — hard gates remain enforced' : 'Back to PAPER mode — simulator routing', 'SYSTEM'));
        c.toasts.push({ id: Math.random().toString(36).slice(2, 8), level: a.mode === 'LIVE' ? 'warn' : 'info', text: a.mode === 'LIVE' ? 'LIVE mode armed — gates enforced' : 'PAPER mode engaged' });
      });
    case 'SET_LOCK': return clone(s, (c) => setLock(c, a.on));
    case 'SNAPSHOT': return clone(s, (c) => snapshotNow(c));
    case 'FORCE_SCAN': return clone(s, (c) => forceScan(c));
    case 'MANUAL_ORDER': return clone(s, (c) => manualOrder(c, a.sym, a.dir));
    case 'CLOSE_TRADE': return clone(s, (c) => closeManual(c, a.id));
    case 'DISMISS_TOAST':
      return clone(s, (c) => { c.toasts = c.toasts.filter((t) => t.id !== a.id); });
    case 'NOTIFS_READ':
      return clone(s, (c) => { for (const n of c.notifs) n.read = true; });
    case 'NOTIFS_CLEAR':
      return clone(s, (c) => {
        c.notifs = [];
        c.activity.unshift(act('info', 'Notification history cleared by operator', 'SYSTEM'));
      });
    case 'RESET': {
      try { localStorage.removeItem(LS_KEY); } catch { /* noop */ }
      const fresh = seedState(undefined);
      fresh.activity.unshift(act('info', 'Demo state reseeded — all entities regenerated', 'SYSTEM'));
      fresh.toasts.push({ id: Math.random().toString(36).slice(2, 8), level: 'info', text: 'Demo state reset' });
      return fresh;
    }
    case 'TOAST':
      return clone(s, (c) => { c.toasts = [...c.toasts, a.toast].slice(-4); });
    default: return s;
  }
}

/* ---------------- live feed controller (module-level, survives re-renders) ---------------- */
const FEED_URL = 'wss://stream.binance.com:9443/stream?streams=btcusdt@miniTicker/ethusdt@miniTicker';
const feedCtl: {
  live: Record<string, number>; lastMsg: number; ws: WebSocket | null;
  attempt: number; retry: ReturnType<typeof setTimeout> | null; intentional: boolean;
  dispatch: Dispatch<Action> | null; wasLive: boolean;
} = { live: {}, lastMsg: 0, ws: null, attempt: 0, retry: null, intentional: false, dispatch: null, wasLive: false };

function connectFeed() {
  if (feedCtl.intentional) return;
  try {
    const ws = new WebSocket(FEED_URL);
    feedCtl.ws = ws;
    ws.onopen = () => {
      feedCtl.attempt = 0;
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string);
        const stream: string = msg.stream ?? '';
        const c = msg.data?.c;
        if (typeof c === 'string') {
          feedCtl.live[stream.split('@')[0]] = parseFloat(c);
          feedCtl.lastMsg = Date.now();
          if (!feedCtl.wasLive) {
            feedCtl.wasLive = true;
            feedCtl.dispatch?.({ type: 'FEED_STATUS', status: 'LIVE' });
          }
        }
      } catch { /* ignore malformed frames */ }
    };
    const down = () => {
      if (feedCtl.intentional) return;
      feedCtl.wasLive = false;
      feedCtl.dispatch?.({ type: 'FEED_STATUS', status: 'RECONNECTING' });
      const delay = Math.min(15000, 1200 * 2 ** feedCtl.attempt);
      feedCtl.attempt += 1;
      if (feedCtl.retry) clearTimeout(feedCtl.retry);
      feedCtl.retry = setTimeout(connectFeed, delay);
    };
    ws.onclose = down;
    ws.onerror = () => { try { ws.close(); } catch { /* noop */ } };
  } catch {
    feedCtl.dispatch?.({ type: 'FEED_STATUS', status: 'RECONNECTING' });
    if (feedCtl.retry) clearTimeout(feedCtl.retry);
    feedCtl.retry = setTimeout(connectFeed, 5000);
  }
}

export function reconnectFeed() {
  if (feedCtl.retry) clearTimeout(feedCtl.retry);
  feedCtl.retry = null;
  feedCtl.attempt = 0;
  feedCtl.intentional = false;
  try { feedCtl.ws?.close(); } catch { /* noop */ }
  connectFeed();
}

/* ---------------- context ---------------- */
const Ctx = createContext<{ s: AppState; d: Dispatch<Action> } | null>(null);
export const useApp = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, undefined as unknown as AppState, () => seedState(loadSettings()));
  const dRef = useRef(d);
  dRef.current = d;

  useEffect(() => {
    feedCtl.dispatch = d;
    connectFeed();

    /* 24/7 clock: drift-compensated with bounded catch-up, so the market
       fast-forwards through throttled/suspended periods instead of stopping */
    const TICK_MS = 1400;
    let last = Date.now();
    let alive = true;
    const wake = () => {
      if (!alive) return;
      const now = Date.now();
      let missed = Math.floor((now - last) / TICK_MS);
      if (missed < 1) return;
      missed = Math.min(missed, 48);
      for (let i = 0; i < missed; i++) dRef.current({ type: 'TICK' });
      last += missed * TICK_MS;
      if (now - last > TICK_MS) last = now;
    };
    const iv = setInterval(wake, 420);

    /* worker heartbeat keeps the clock alive while page timers are throttled */
    let hb: Worker | null = null;
    try {
      hb = new Worker(URL.createObjectURL(new Blob(
        ['setInterval(function(){postMessage(1)},450)'], { type: 'text/javascript' })));
      hb.onmessage = wake;
    } catch { /* worker unavailable — the interval loop still runs */ }

    const onVis = () => { if (!document.hidden) wake(); };
    const onFocus = () => wake();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);

    return () => {
      alive = false;
      clearInterval(iv);
      hb?.terminate();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onFocus);
      feedCtl.intentional = true;
      try { feedCtl.ws?.close(); } catch { /* noop */ }
      if (feedCtl.retry) clearTimeout(feedCtl.retry);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(s.settings)); } catch { /* noop */ }
  }, [s.settings]);

  return <Ctx.Provider value={{ s, d }}>{children}</Ctx.Provider>;
}

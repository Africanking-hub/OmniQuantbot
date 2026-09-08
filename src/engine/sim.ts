import type {
  ActivityItem, AppState, Candle, Dir, Insight, NewsItem, ProceduralRule, RankSnapshot,
  Regime, RotationEvent, ScanRow, Settings, SignalRecord, Strategy, SymbolState, Toast, Trade, WorkingMem,
} from './types';
import { updateAnalysts } from './analysts';

export const SCORING_VERSION = 'sc-2.4.1';
export const WEIGHTS: Record<string, number> = { profit_factor: 0.22, expectancy_R: 0.2, sharpe: 0.16, wf_stability: 0.14, sample: 0.1, paper: 0.08, dd_penalty: 0.12, oos_penalty: 0.1 };
export const REGIMES: Regime[] = ['TRENDING', 'RANGING', 'EXPANSION', 'HIGH_VOL', 'UNCLEAR'];
export const LS_KEY = 'jarvis-omega-state-v3';

export const REGIME_POLICY: Record<Regime, string> = {
  TRENDING: 'Prefer trend-continuation & breakout strategies',
  RANGING: 'Prefer mean-reversion; fade range extremes',
  EXPANSION: 'Momentum only — ride impulse, tight invalidation',
  HIGH_VOL: 'Reduce risk 50%; widen stops; no counter-trend',
  UNCLEAR: 'Stand down — NO TRADE',
};

/* ---------------- utils ---------------- */
let uidc = 1;
const nid = (p: string) => `${p}-${(uidc++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const money = (n: number, dp = 2) =>
  `${n < 0 ? '\u2212' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
export const sgn = (n: number, dp = 2) => `${n >= 0 ? '+' : '\u2212'}${Math.abs(n).toFixed(dp)}`;
export const sgnMoney = (n: number) => `${n >= 0 ? '+' : '\u2212'}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (n: number, dp = 2) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const clockUTC = (ts = Date.now()) => new Date(ts).toISOString().slice(11, 19);
export const hm = (ts: number) => new Date(ts).toISOString().slice(11, 16);
export const ago = (ts: number) => {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
export const sessionOf = (h: number) => (h >= 0 && h < 7 ? 'ASIA' : h < 12 ? 'LONDON' : h < 21 ? 'NEW YORK' : 'ROLL-OFF');

const mkAct = (level: ActivityItem['level'], text: string, module: string): ActivityItem =>
  ({ id: nid('a'), time: Date.now(), level, text, module });
const mkToast = (level: Toast['level'], text: string): Toast => ({ id: nid('t'), level, text });
const mkMem = (kind: string, text: string, ttl: number): WorkingMem =>
  ({ id: nid('m'), time: Date.now(), kind, text, ttl, max: ttl });

export const equityMark = (s: AppState) =>
  s.equityBase + s.realizedToday + s.open.reduce((a, t) => a + t.uPnl, 0);

/* ---------------- market seed ---------------- */
const SYMDEF = [
  { sym: 'EURUSD', name: 'Euro / US Dollar', cls: 'FX', dp: 5, base: 1.0842, atr: 0.0011, spread: 0.00007 },
  { sym: 'GBPJPY', name: 'Sterling / Yen', cls: 'FX', dp: 3, base: 193.42, atr: 0.21, spread: 0.015 },
  { sym: 'XAUUSD', name: 'Gold Spot', cls: 'COMMODITY', dp: 2, base: 2384.6, atr: 2.2, spread: 0.3 },
  { sym: 'BTCUSD', name: 'Bitcoin', cls: 'CRYPTO', dp: 0, base: 67240, atr: 660, spread: 21 },
  { sym: 'ETHUSD', name: 'Ethereum', cls: 'CRYPTO', dp: 1, base: 3245.4, atr: 34, spread: 1.7 },
  { sym: 'NAS100', name: 'US Tech 100', cls: 'INDEX', dp: 1, base: 18731, atr: 18, spread: 1.2 },
  { sym: 'US30', name: 'US Wall St 30', cls: 'INDEX', dp: 0, base: 39124, atr: 27, spread: 2.1 },
  { sym: 'USOIL', name: 'Crude Oil WTI', cls: 'COMMODITY', dp: 2, base: 78.36, atr: 0.16, spread: 0.03 },
];
export const symDp = (sym: string) => SYMDEF.find((d) => d.sym === sym)?.dp ?? 2;

/* live market mapping (Binance combined stream, keyless public WS) */
const LIVE_MAP: Record<string, string> = { BTCUSD: 'btcusdt', ETHUSD: 'ethusdt' };

function seedCandles(base: number, atr: number): Candle[] {
  const out: Candle[] = [];
  let p = base * (1 - rnd(0.004, 0.012));
  const t0 = Date.now() - 170 * 900_000;
  for (let i = 0; i < 170; i++) {
    const o = p;
    const wave = Math.sin(i / 16) * atr * 0.45 + Math.sin(i / 5.3) * atr * 0.18;
    const c = o + wave + rnd(-atr, atr) * 0.8;
    out.push({
      t: t0 + i * 900_000, o, c,
      h: Math.max(o, c) + rnd(0, atr * 0.7),
      l: Math.min(o, c) - rnd(0, atr * 0.7),
      v: rnd(240, 1800),
    });
    p = c;
  }
  return out;
}

function seedSymbols(): SymbolState[] {
  return SYMDEF.map((d) => {
    const candles = seedCandles(d.base, d.atr);
    const price = candles[candles.length - 1].c;
    const tmp = { candles, price, atr: d.atr } as unknown as SymbolState;
    const cls = classifyRegime(tmp);
    return {
      sym: d.sym, name: d.name, cls: d.cls, dp: d.dp, price, prev: price,
      dayOpen: price * (1 + rnd(-0.004, 0.004)), spread: d.spread, atr: d.atr,
      candles, regime: cls.regime, regimeConf: cls.conf,
      trend: cls.trend, anchor: price,
      liveSym: LIVE_MAP[d.sym] ?? null, liveRef: null, liveRebased: false,
      rets: [], shockLeft: 0, shockPer: 0,
    };
  });
}

/* ---------------- market analytics — regimes, correlations ---------------- */
/* Regime is COMPUTED from candle statistics (efficiency ratio + range expansion),
   never assigned randomly — every engine downstream reacts to measured structure. */
export function classifyRegime(z: SymbolState): { regime: Regime; conf: number; trend: 1 | -1 } {
  const cs = z.candles.slice(-44);
  if (cs.length < 22) return { regime: z.regime ?? 'UNCLEAR', conf: z.regimeConf ?? 60, trend: z.trend ?? 1 };
  const ranges = cs.map((c) => c.h - c.l);
  const recent = ranges.slice(-12).reduce((a, b) => a + b, 0) / 12;
  const prior = ranges.slice(0, ranges.length - 12);
  const base = prior.reduce((a, b) => a + b, 0) / Math.max(1, prior.length);
  const net = cs[cs.length - 1].c - cs[0].c;
  const path = cs.reduce((a, c, i) => (i === 0 ? 0 : a + Math.abs(c.c - cs[i - 1].c)), 0) || 1;
  const eff = Math.abs(net) / path;                    // Kaufman efficiency 0..1
  const expansion = recent / Math.max(1e-9, base);
  let regime: Regime; let conf: number;
  if (expansion > 1.7) { regime = 'HIGH_VOL'; conf = clamp(50 + expansion * 16, 55, 96); }
  else if (expansion > 1.28 && eff >= 0.15) { regime = 'EXPANSION'; conf = clamp(46 + expansion * 22, 55, 92); }
  else if (eff >= 0.33) { regime = 'TRENDING'; conf = clamp(42 + eff * 105, 58, 95); }
  else if (eff <= 0.16 && expansion < 1.12) { regime = 'RANGING'; conf = clamp(58 + (0.16 - eff) * 320, 56, 94); }
  else { regime = 'UNCLEAR'; conf = 58; }
  return { regime, conf: +conf.toFixed(0), trend: net >= 0 ? 1 : -1 };
}

function corrOf(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length, 60);
  if (n < 12) return 0;
  const x = a.slice(-n), y = b.slice(-n);
  const mx = x.reduce((p, c) => p + c, 0) / n, my = y.reduce((p, c) => p + c, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : +(num / den).toFixed(2);
}

export function corrMatrix(s: AppState): number[][] {
  return s.symbols.map((a) => s.symbols.map((b) => (a.sym === b.sym ? 1 : corrOf(a.rets, b.rets))));
}

export function concentration(s: AppState): { factor: number; worst: string | null; worstV: number } {
  const syms = [...new Set(s.open.map((t) => t.sym))];
  if (syms.length < 2) return { factor: 1, worst: null, worstV: 0 };
  let sum = 0, cnt = 0, worst = 0, pair = '';
  for (let i = 0; i < syms.length; i++) for (let j = i + 1; j < syms.length; j++) {
    const a = s.symbols.find((z) => z.sym === syms[i]);
    const b = s.symbols.find((z) => z.sym === syms[j]);
    if (!a || !b) continue;
    const c = Math.abs(corrOf(a.rets, b.rets));
    sum += c; cnt++;
    if (c > worst) { worst = c; pair = `${syms[i]}↔${syms[j]}`; }
  }
  const avg = cnt ? sum / cnt : 0;
  return { factor: +(1 + avg).toFixed(2), worst: pair || null, worstV: worst };
}

function corrWarn(s: AppState, sym: string, A: ActivityItem[]) {
  const openSyms = [...new Set(s.open.map((t) => t.sym))].filter((x) => x !== sym);
  const z = s.symbols.find((x) => x.sym === sym);
  if (!openSyms.length || !z || z.rets.length < 12) return;
  let worst = 0, wSym = '';
  for (const o of openSyms) {
    const oz = s.symbols.find((x) => x.sym === o);
    if (!oz) continue;
    const c = Math.abs(corrOf(z.rets, oz.rets));
    if (c > worst) { worst = c; wSym = o; }
  }
  if (worst >= 0.7) A.push(mkAct('warn', `CONCENTRATION: ${sym} ↔ ${wSym} rolling correlation ${worst.toFixed(2)} — overlapping exposure`, 'RISK'));
}

function seedCurve(pf: number): number[] {
  let v = 25000; const out = [v];
  for (let i = 0; i < 130; i++) { v += rnd(-1, 1) * 85 + (pf - 1) * 42; out.push(+v.toFixed(0)); }
  return out;
}

/* ---------------- strategy universe ---------------- */
function seedStrategies(): Strategy[] {
  const mk = (
    id: string, name: string, role: string, version: number, status: Strategy['status'], family: string,
    allowedRegimes: Regime[], risk: Strategy['risk'], params: Record<string, number>,
    m: Strategy['m'],
  ): Strategy => ({ id, name, role, version, status, family, allowedRegimes, risk, params, m, shadowPnl: rnd(-60, 140), scores: {}, equityCurve: seedCurve(m.pf) });

  return [
    mk('london-breakout', 'London Breakout', 'Session breakout', 7, 'ACTIVE', 'BREAKOUT', ['EXPANSION', 'TRENDING'], 'MED',
      { box_minutes: 60, buffer_pips: 2.5, max_spread: 1.4, session: 1 },
      { pf: 1.92, expR: 0.58, sharpe: 1.74, wr: 47, maxDD: 11.8, trades: 342, oosDeg: 8, wfStab: 0.81, paperTrades: 64 }),
    mk('fvg-continuation', 'FVG Continuation', 'Trend continuation', 5, 'ACTIVE', 'TREND', ['TRENDING'], 'MED',
      { fvg_min_atr: 0.6, entry_zone: 0.5, max_age_bars: 12 },
      { pf: 2.14, expR: 0.71, sharpe: 1.92, wr: 52, maxDD: 9.4, trades: 289, oosDeg: 6, wfStab: 0.86, paperTrades: 51 }),
    mk('adx-rsi-pullback', 'ADX+RSI Pullback', 'Trend pullback', 2, 'PAPER', 'TREND', ['TRENDING'], 'MED',
      { adx_min: 25, rsi_reclaim: 50, ema_fast: 20, ema_slow: 50, swing_sl: 1, vol_confirm: 1 },
      { pf: 1.78, expR: 0.52, sharpe: 1.61, wr: 58, maxDD: 9.6, trades: 268, oosDeg: 7, wfStab: 0.84, paperTrades: 41 }),
    mk('ob-sweep-reversal', 'OB Sweep Reversal', 'Reversal', 9, 'ACTIVE', 'REVERSION', ['RANGING', 'HIGH_VOL'], 'MED',
      { lookback: 40, sweep_atr: 0.35, confirm: 1 },
      { pf: 1.71, expR: 0.44, sharpe: 1.41, wr: 55, maxDD: 13.2, trades: 401, oosDeg: 11, wfStab: 0.74, paperTrades: 72 }),
    mk('vwap-fade', 'VWAP Fade', 'Mean reversion', 4, 'STANDBY', 'REVERSION', ['RANGING'], 'LOW',
      { band_pct: 1.8, max_ext: 2.6, time_stop: 90 },
      { pf: 1.84, expR: 0.52, sharpe: 1.66, wr: 58, maxDD: 8.9, trades: 356, oosDeg: 9, wfStab: 0.79, paperTrades: 58 }),
    mk('liq-sweep-choch', 'Liquidity Sweep + CHoCH', 'Reversal', 6, 'STANDBY', 'REVERSAL', ['HIGH_VOL', 'RANGING'], 'AGGRO',
      { sweep_depth: 1.2, choch_tf: 15, rr_lock: 2.4 },
      { pf: 2.31, expR: 0.83, sharpe: 1.88, wr: 44, maxDD: 16.4, trades: 218, oosDeg: 13, wfStab: 0.72, paperTrades: 46 }),
    mk('momentum-impulse', 'Momentum Impulse', 'Aggressive momentum', 3, 'PAPER', 'TREND', ['EXPANSION', 'TRENDING'], 'AGGRO',
      { impulse_atr: 1.8, trail_atr: 1.1, max_hold: 240 },
      { pf: 1.62, expR: 0.39, sharpe: 1.28, wr: 41, maxDD: 14.7, trades: 176, oosDeg: 17, wfStab: 0.66, paperTrades: 41 }),
    mk('news-straddle', 'News Straddle', 'Event volatility', 1, 'CANDIDATE', 'EVENT', ['EXPANSION', 'HIGH_VOL'], 'AGGRO',
      { window_min: 10, straddle_atr: 2.0, cancel_sec: 180 },
      { pf: 1.38, expR: 0.21, sharpe: 0.94, wr: 38, maxDD: 21.3, trades: 84, oosDeg: 24, wfStab: 0.51, paperTrades: 12 }),
    mk('ema-cross-legacy', 'EMA Cross Legacy', 'Legacy trend', 12, 'RETIRED', 'TREND', ['TRENDING'], 'LOW',
      { fast: 9, slow: 21, filter: 0 },
      { pf: 1.12, expR: 0.05, sharpe: 0.42, wr: 36, maxDD: 26.8, trades: 512, oosDeg: 31, wfStab: 0.38, paperTrades: 0 }),
  ];
}

/* ---------------- ranking ---------------- */
export function compositeOf(m: Strategy['m'], allowed: boolean, shadow: number): number {
  const w = WEIGHTS;
  const v =
    w.profit_factor * clamp((m.pf - 1) / 1.4, 0, 1) +
    w.expectancy_R * clamp((m.expR + 0.15) / 0.9, 0, 1) +
    w.sharpe * clamp(m.sharpe / 2.4, 0, 1) +
    w.wf_stability * m.wfStab +
    w.sample * clamp(m.trades / 420, 0, 1) +
    w.paper * clamp(m.paperTrades / 60, 0, 1) -
    w.dd_penalty * clamp(m.maxDD / 38, 0, 1) -
    w.oos_penalty * clamp(m.oosDeg / 30, 0, 1) +
    (allowed ? 0.06 : -0.18) + clamp(shadow / 600, 0, 0.04);
  return clamp(v, 0.02, 0.99);
}

export function rankAll(strategies: Strategy[], jitter = 0): { tops: RankSnapshot['tops'] } {
  const tops = {} as RankSnapshot['tops'];
  for (const r of REGIMES) {
    let best = { stratId: '—', score: -1 };
    for (const st of strategies) {
      const sc = compositeOf(st.m, st.allowedRegimes.includes(r), st.shadowPnl) + (jitter ? rnd(-jitter, jitter) : 0);
      st.scores[r] = sc;
      if (sc > best.score) best = { stratId: st.id, score: sc };
    }
    tops[r] = best;
  }
  return { tops };
}

const riskRank = (r: Strategy['risk']) => (r === 'LOW' ? 0 : r === 'MED' ? 1 : 2);
const minRegimeScore = (st: Strategy) => Math.min(...st.allowedRegimes.map((r) => st.scores[r] ?? 0));

/* rotation gate protocol — every gate must pass before JARVIS may auto-rotate */
export function rotationGates(s: AppState): { label: string; pass: boolean; detail: string }[] {
  const rot = s.rotations.find((r) => r.status === 'PROPOSED') ?? s.rotations[0];
  if (!rot) return [];
  const inc = s.strategies.find((x) => x.id === rot.fromId);
  const chal = s.strategies.find((x) => x.id === rot.toId);
  if (!inc || !chal) return [];
  const latestExec = s.rotations.find((r) => r.status === 'EXECUTED');
  const coolOk = !latestExec || rot.tick - latestExec.tick > 300;
  return [
    { label: '6-tick review completed', pass: s.t - rot.tick >= 6, detail: s.t - rot.tick >= 6 ? 'review window elapsed' : `${6 - (s.t - rot.tick)} ticks remaining` },
    { label: 'Score ≥ incumbent + margin', pass: rot.margin >= 0.06, detail: `Δ ${rot.margin.toFixed(3)} (min 0.060)` },
    { label: 'Minimum sample reached', pass: chal.m.trades >= 150, detail: `${chal.m.trades} trades (min 150)` },
    { label: 'Positive expectancy', pass: chal.m.expR > 0, detail: `${chal.m.expR >= 0 ? '+' : ''}${chal.m.expR.toFixed(2)}R per trade` },
    { label: 'Profit factor above threshold', pass: chal.m.pf >= 1.5, detail: `PF ${chal.m.pf.toFixed(2)} (min 1.50)` },
    { label: 'Drawdown within limit', pass: chal.m.maxDD <= 20, detail: `−${chal.m.maxDD.toFixed(1)}% (max 20%)` },
    { label: 'OOS degradation bounded', pass: rot.oos <= 15, detail: `−${rot.oos}% vs in-sample (max 15%)` },
    { label: 'No cross-regime degradation', pass: minRegimeScore(chal) >= 0.55, detail: `worst allowed-regime score ${minRegimeScore(chal).toFixed(2)} (min 0.55)` },
    { label: 'Backtest + paper validation', pass: chal.m.paperTrades >= 30 && chal.m.wfStab >= 0.6, detail: `${chal.m.paperTrades} paper trades · WF stability ${chal.m.wfStab.toFixed(2)}` },
    { label: 'Risk parameters unchanged', pass: riskRank(chal.risk) <= riskRank(inc.risk) && chal.m.maxDD <= inc.m.maxDD + 2, detail: `${chal.risk} vs ${inc.risk} · DD Δ ${(chal.m.maxDD - inc.m.maxDD).toFixed(1)}pp` },
    { label: 'Policy allows rotation', pass: !s.riskLocked && coolOk, detail: s.riskLocked ? 'risk lock active' : coolOk ? 'cooldown clear' : 'rotation cooldown running' },
    { label: 'Immutable audit record', pass: true, detail: `event ${rot.id} append-only` },
  ];
}

export function mkSnapshot(strategies: Strategy[]): RankSnapshot {
  const { tops } = rankAll(strategies, 0.005);
  return {
    id: nid('rank'), time: Date.now(), scoringVersion: SCORING_VERSION,
    weights: { ...WEIGHTS }, tops,
    byStrategy: Object.fromEntries(strategies.map((st) => [st.id, { ...st.scores }])),
  };
}

/* ---------------- scanner / signals ---------------- */
const SETUPS = ['BOS-CONTINUATION', 'CHoCH-REVERSAL', 'LIQ-SWEEP', 'FVG-FILL', 'BREAKOUT-RETEST', 'OB-REJECTION', 'VWAP-FADE', 'MOMENTUM-IMPULSE', 'ADX-RSI-PULLBACK'] as const;
export const SETUP_STRAT: Record<string, string> = {
  'BOS-CONTINUATION': 'fvg-continuation', 'FVG-FILL': 'fvg-continuation',
  'BREAKOUT-RETEST': 'london-breakout', 'LIQ-SWEEP': 'liq-sweep-choch',
  'CHoCH-REVERSAL': 'liq-sweep-choch', 'OB-REJECTION': 'ob-sweep-reversal',
  'VWAP-FADE': 'vwap-fade', 'MOMENTUM-IMPULSE': 'momentum-impulse',
  'ADX-RSI-PULLBACK': 'adx-rsi-pullback',
};

export function mkScanRow(symbols?: SymbolState[], strategies?: Strategy[]): ScanRow {
  /* regime-aware: the scanner hunts setups whose strategy is actually allowed
     in the symbol's MEASURED regime — mismatched hunts still occur (the validator
     rejects them), keeping the gate honest */
  const z = symbols ? pick(symbols) : null;
  const sym = z ? z.sym : pick(SYMDEF).sym;
  const regime = z ? z.regime : pick(REGIMES.slice(0, 4));
  let setup: string = pick([...SETUPS]);
  if (z && strategies && Math.random() < 0.78) {
    const fitting = SETUPS.filter((sp) => {
      const st = strategies.find((x) => x.id === SETUP_STRAT[sp]);
      return st && st.status !== 'RETIRED' && st.status !== 'CANDIDATE' && st.allowedRegimes.includes(regime);
    });
    if (fitting.length) setup = pick(fitting);
  }
  const dir: Dir = Math.random() < 0.5 ? 'LONG' : 'SHORT';
  return {
    id: nid('sc'), sym, setup, dir, score: rnd(58, 94), rr: rnd(1.8, 4.2),
    regime, fit: Math.random() < 0.72,
    status: 'WATCH', age: 0, newsRisk: Math.random() < 0.12 ? 'HIGH' : Math.random() < 0.3 ? 'ELEV' : 'LOW',
  };
}

function openTrade(s: AppState, sym: SymbolState, stratId: string, setup: string, dir: Dir, score: number, manual = false): Trade {
  const st = s.strategies.find((x) => x.id === stratId)!;
  const risk = (equityMark(s) * s.settings.riskPct) / 100;
  const slDist = sym.atr * 1.5;
  const entry = sym.price;
  const sl = dir === 'LONG' ? entry - slDist : entry + slDist;
  const tps: [number, number, number] = dir === 'LONG'
    ? [entry + slDist, entry + slDist * 2, entry + slDist * 3.2]
    : [entry - slDist, entry - slDist * 2, entry - slDist * 3.2];
  const lastRot = s.rotations.find((r) => r.status === 'EXECUTED' && r.regime === sym.regime);
  return {
    id: nid('tr'), time: Date.now(), sym: sym.sym, dir, stratId,
    strategyFullId: `${stratId}@v${st.version}`,
    rotationId: manual ? null : lastRot ? lastRot.id : null,
    entry, sl, slInit: sl, tp: tps, risk, qty: +(risk / slDist).toFixed(2),
    status: 'OPEN', rNow: 0, uPnl: 0, locked: 0, partials: 0, be: false, trailed: false,
    stage: 'ENTRY', age: 0,
    tags: [manual ? 'MANUAL' : setup, sym.regime, manual ? 'DISCRETIONARY' : `SCORE ${Math.round(score)}`],
  };
}

function trySignal(s: AppState, rw: ScanRow, A: ActivityItem[]): SignalRecord {
  const sym = s.symbols.find((z) => z.sym === rw.sym)!;
  const st = s.strategies.find((x) => x.id === SETUP_STRAT[rw.setup]);
  const setup = rw.setup;
  const dir = rw.dir;
  const slDist = sym.atr * 1.5;
  const entry = sym.price;
  const sl = dir === 'LONG' ? entry - slDist : entry + slDist;
  const tps: [number, number, number] = dir === 'LONG'
    ? [entry + slDist, entry + 2 * slDist, entry + 3.2 * slDist]
    : [entry - slDist, entry - 2 * slDist, entry - 3.2 * slDist];
  const sig: SignalRecord = {
    id: nid('sig'), time: Date.now(), sym: sym.sym, dir, setup,
    stratId: st ? st.id : 'manual', score: Math.round(rw.score), rr: +rw.rr.toFixed(1),
    entry, sl, tp: tps, regime: sym.regime, verdict: 'REJECTED',
  };
  const set = s.settings;
  let reject: string | null = null;
  if (s.riskLocked) reject = 'RISK LOCK ACTIVE';
  else if (!st || st.status === 'RETIRED' || st.status === 'CANDIDATE') reject = 'NO ELIGIBLE STRATEGY';
  else if (s.open.length >= set.maxOpen) reject = `MAX OPEN REACHED (${set.maxOpen})`;
  else if (s.cooldownLeft > 0) reject = `REVENGE COOLDOWN (${s.cooldownLeft}t)`;
  else if (!st.allowedRegimes.includes(sym.regime)) reject = `REGIME MISMATCH (${sym.regime})`;
  else if (rw.newsRisk === 'HIGH' || s.news.some((n) => n.impact === 'HIGH' && n.mins > 0 && n.mins < set.newsBlackout)) {
    const n = s.news.find((x) => x.impact === 'HIGH' && x.mins > 0);
    reject = `NEWS BLACKOUT — ${n ? `${n.event} T-${Math.ceil(n.mins)}m` : 'HIGH IMPACT WINDOW'}`;
  } else if (rw.rr < set.minRR) reject = `RR ${rw.rr.toFixed(1)} < ${set.minRR.toFixed(1)}`;
  else if (rw.score < set.minScore) reject = `SCORE ${Math.round(rw.score)} < ${set.minScore}`;

  if (reject) {
    sig.verdict = 'REJECTED'; sig.reason = reject;
    s.signals.unshift(sig);
    A.push(mkAct('info', `SIGNAL REJECTED ${sym.sym} ${setup} ${dir} — ${reject}`, 'VALIDATOR'));
  } else {
    sig.verdict = 'EXECUTED';
    s.signals.unshift(sig);
    corrWarn(s, sym.sym, A);
    s.open.unshift(openTrade(s, sym, st!.id, setup, dir, rw.score));
    A.push(mkAct('ok', `SIGNAL EXECUTED ${sym.sym} ${setup} ${dir} — score ${sig.score}, RR ${sig.rr}`, 'EXECUTION'));
    s.toasts.push(mkToast('ok', `${sym.sym} ${dir} — ${setup} filled (paper)`));
  }
  s.signals = s.signals.slice(0, 40);
  return sig;
}

/* ---------------- learning ---------------- */
function mkInsight(s: AppState): Insight {
  const st = pick(s.strategies.filter((x) => x.status !== 'RETIRED'));
  const sym = pick(s.symbols);
  const kinds: Insight['kind'][] = ['EDGE', 'DECAY', 'ANOMALY', 'REGIME'];
  const kind = pick(kinds);
  const templates: Record<Insight['kind'], string[]> = {
    EDGE: [
      `${st.name}: expectancy lifts to +${rnd(0.5, 1.1).toFixed(2)}R when ${sym.sym} regime holds ${pick(['TRENDING', 'RANGING'])} ≥ 3 sessions`,
      `Partial-at-TP1 + BE on ${sym.sym} improves realised win-rate by ${(rnd(4, 9)).toFixed(1)}pts across last ${Math.floor(rnd(20, 60))} trades`,
    ],
    DECAY: [
      `${st.name} expectancy decays to +${rnd(0.05, 0.3).toFixed(2)}R when sentiment < 35 — filter recommended`,
      `${sym.sym} setups underperform ${rnd(18, 34).toFixed(0)}% during roll-off hours (21:00–00:00 UTC)`,
    ],
    ANOMALY: [
      `Slippage on ${sym.sym} ${pick(['breakouts', 'sweeps'])} ${(rnd(1.5, 4)).toFixed(1)}× baseline after HIGH impact prints`,
      `Signal density spike on ${sym.sym} with ${Math.floor(rnd(3, 7))} rejects in window — possible chop regime`,
    ],
    REGIME: [
      `${sym.sym} regime persistence ${(rnd(40, 80)).toFixed(0)}% over last 40 bars — ${sym.regime} bias reliable`,
      `Cross-asset vol coupling rising: ${sym.sym} HIGH_VOL now co-occurs with XAUUSD ${(rnd(50, 75)).toFixed(0)}%`,
    ],
  };
  return {
    id: nid('ins'), time: Date.now(), kind,
    text: pick(templates[kind]), conf: rnd(0.55, 0.94),
    source: `memory-scan · ${Math.floor(rnd(120, 1400))} records`,
  };
}

function ruleFrom(ins: Insight): string {
  const head = ins.text.split(':')[0];
  return `Gate ${head}: require conf ≥ 0.70 and regime confirmation before entry sizing`;
}

/* ---------------- seed state ---------------- */
function seedClosed(): Trade[] {
  const out: Trade[] = [];
  const ids = ['london-breakout', 'fvg-continuation', 'ob-sweep-reversal', 'vwap-fade', 'liq-sweep-choch', 'momentum-impulse'];
  for (let i = 0; i < 26; i++) {
    const stratId = pick(ids);
    const def = pick(SYMDEF);
    const win = Math.random() < 0.56;
    const be = !win && Math.random() < 0.4;
    const r = win ? rnd(0.9, 3.1) : be ? -rnd(0, 0.15) : -1;
    const risk = rnd(150, 215);
    const time = Date.now() - rnd(0.2, 13.5) * 86400000;
    const dir: Dir = Math.random() < 0.5 ? 'LONG' : 'SHORT';
    const entry = def.base * (1 + rnd(-0.006, 0.006));
    out.push({
      id: nid('tr'), time, closeTime: time + rnd(0.5, 9) * 3600000, sym: def.sym, dir,
      stratId, strategyFullId: `${stratId}@v${Math.floor(rnd(3, 9))}`,
      rotationId: Math.random() < 0.4 ? 'rot-hist' : null,
      entry, sl: 0, slInit: 0, tp: [0, 0, 0], risk: +risk.toFixed(2), qty: rnd(0.4, 6),
      status: 'CLOSED', rNow: r, uPnl: 0, locked: 0, age: 0, partials: win ? (r > 1.8 ? 0.75 : 0.5) : 0,
      be, trailed: win && r > 2, stage: 'DONE',
      exit: entry * (1 + (dir === 'LONG' ? 1 : -1) * r * 0.004), r: +r.toFixed(2),
      pnl: +(r * risk).toFixed(2),
      tags: [
        win ? (r > 2 ? 'RUNNER' : 'TP1+BE') : be ? 'BE-EXIT' : 'SL',
        pick(['LONDON', 'NEW YORK', 'ASIA']),
        ...(Math.random() < 0.3 ? ['A+SETUP'] : []),
        ...(be ? ['BE'] : []),
      ],
    });
  }
  return out.sort((a, b) => b.time - a.time);
}

function seedNews(): NewsItem[] {
  const mk = (mins: number, cur: string, event: string, impact: NewsItem['impact'], forecast: string, previous: string, syms: string[]): NewsItem =>
    ({ id: nid('nw'), time: Date.now(), cur, event, impact, forecast, previous, actual: null, mins, syms });
  return [
    mk(18, 'USD', 'Core CPI m/m', 'HIGH', '0.3%', '0.3%', ['EURUSD', 'XAUUSD', 'NAS100', 'US30']),
    mk(64, 'USD', 'FOMC Rate Decision', 'HIGH', '5.50%', '5.50%', ['EURUSD', 'XAUUSD', 'NAS100', 'US30', 'USOIL']),
    mk(96, 'GBP', 'GDP m/m', 'MED', '0.2%', '0.1%', ['GBPJPY', 'EURUSD']),
    mk(142, 'EUR', 'ECB Lagarde Speech', 'MED', '—', '—', ['EURUSD', 'GBPJPY']),
    mk(236, 'USD', 'Crude Oil Inventories', 'MED', '-1.2M', '-3.4M', ['USOIL', 'US30']),
    mk(300, 'BTC', 'Spot ETF Net Flows', 'MED', '+240M', '+118M', ['BTCUSD', 'ETHUSD']),
    mk(355, 'JPY', 'BoJ Meeting Minutes', 'LOW', '—', '—', ['GBPJPY']),
  ];
}

function seedActivity(): ActivityItem[] {
  const base = Date.now();
  const mk = (m: number, level: ActivityItem['level'], text: string, module: string): ActivityItem =>
    ({ id: nid('a'), time: base - m * 60000, level, text, module });
  return [
    mk(1, 'ok', 'TP1 partial filled XAUUSD LONG +0.5R — stop moved to BE', 'EXECUTION'),
    mk(4, 'info', 'RankSnapshot ' + SCORING_VERSION + ' written — 8 strategies × 5 regimes', 'RANKER'),
    mk(7, 'warn', 'AUTO-ROTATOR proposal raised: vwap-fade@v4 vs ob-sweep-reversal@v9 (RANGING)', 'ROTATOR'),
    mk(12, 'info', 'Regime change NAS100 → TRENDING (conf 81%)', 'SCANNER'),
    mk(16, 'ok', 'SELF-TUNE v7: minScore 71→72 (win-rate 58% over last 12) — bounded, reversible, audited', 'LEARNING'),
    mk(22, 'info', 'STANDBY shadow ledger synced — vwap-fade +$118 hypothetical', 'MEMORY'),
    mk(28, 'warn', 'NEWS: Core CPI T-20m — blackout window armed', 'SENTINEL'),
    mk(35, 'info', 'Walk-forward stability re-scored for london-breakout@v7: 0.81', 'BACKTEST'),
    mk(41, 'ok', 'Risk check passed — daily loss 0.4% of 3.0% budget', 'RISK'),
    mk(50, 'info', 'Session handover LONDON → NEW YORK — scanner sensitivity +', 'SCANNER'),
  ];
}

export function defaultSettings(): Settings {
  return {
    mode: 'PAPER', minScore: 72, minRR: 2, riskPct: 0.75, dailyLossPct: 3,
    maxOpen: 3, cooldownTicks: 10, newsBlackout: 20, motion: true, autoApproveLearning: true, autoUpgrade: true,
  };
}

export function seedState(settings?: Partial<Settings>): AppState {
  const set = { ...defaultSettings(), ...(settings ?? {}) };
  const symbols = seedSymbols();
  const strategies = seedStrategies();
  rankAll(strategies);
  const closed = seedClosed();

  const mkOpen = (symSym: string, stratId: string, dir: Dir, r0: number): Trade => {
    const z = symbols.find((x) => x.sym === symSym)!;
    const t = openTradeBase(z, stratId, dir, strategies);
    const moved = z.atr * r0 * 1.5;
    if (dir === 'LONG') { z.price = t.entry + moved; } else { z.price = t.entry - moved; }
    t.rNow = r0;
    t.uPnl = +(t.risk * r0 * (1 - t.partials)).toFixed(2);
    if (r0 > 1) { t.partials = 0.5; t.be = true; t.sl = t.entry; t.stage = 'TP1'; t.locked = +(t.risk * 0.5).toFixed(2); t.tags.push('TP1+BE'); }
    return t;
  };
  const open = [
    mkOpen('XAUUSD', 'london-breakout', 'LONG', 0.8),
    mkOpen('NAS100', 'fvg-continuation', 'SHORT', -0.3),
  ];

  /* mid-session state: the loss budget is partly spent, the burn path is real */
  const realizedToday = -142.5 + open.reduce((a, t) => a + t.locked, 0);
  const lossHist: number[] = [];
  let burn = -18;
  for (let i = 0; i < 90; i++) {
    burn = Math.min(0, burn - (Math.random() < 0.3 ? rnd(0.5, 4.2) : rnd(-1.6, 0.4)));
    lossHist.push(+burn.toFixed(2));
  }
  lossHist.push(+realizedToday.toFixed(2));
  let eq = 24180;
  const equityHist: number[] = [];
  for (let i = 0; i < 240; i++) {
    eq += rnd(-64, 74) + (i > 90 && i < 140 ? -26 : 8);
    equityHist.push(+eq.toFixed(2));
  }
  equityHist.push(+(25000 + realizedToday + open.reduce((a, t) => a + t.uPnl, 0)).toFixed(2));

  const pending: RotationEvent = {
    id: 'rot-0042', tick: -999, time: Date.now() - 7 * 60000, regime: 'RANGING',
    fromId: 'ob-sweep-reversal', fromVer: 9, toId: 'vwap-fade', toVer: 4,
    margin: 0.083, oos: 9, paper: 58, coolOk: true, status: 'PROPOSED', approver: null,
  };
  const histRot: RotationEvent[] = [
    { id: 'rot-0041', tick: -4000, time: Date.now() - 2.1 * 86400000, regime: 'TRENDING', fromId: 'ema-cross-legacy', fromVer: 12, toId: 'fvg-continuation', toVer: 5, margin: 0.141, oos: 6, paper: 51, coolOk: true, status: 'EXECUTED', approver: 'OPERATOR' },
    { id: 'rot-0040', tick: -7600, time: Date.now() - 4.4 * 86400000, regime: 'HIGH_VOL', fromId: 'momentum-impulse', fromVer: 2, toId: 'ob-sweep-reversal', toVer: 9, margin: 0.112, oos: 11, paper: 72, coolOk: true, status: 'EXECUTED', approver: 'OPERATOR' },
    { id: 'rot-0039', tick: -9100, time: Date.now() - 6.8 * 86400000, regime: 'EXPANSION', fromId: 'momentum-impulse', fromVer: 2, toId: 'london-breakout', toVer: 7, margin: 0.021, oos: 17, paper: 41, coolOk: false, status: 'REJECTED', approver: 'OPERATOR' },
  ];

  return {
    t: 0, equityBase: 25000, realizedToday: +realizedToday.toFixed(2), equityHist, lossHist,
    symbols, strategies, open, closed,
    signals: seedSignals(),
    scan: Array.from({ length: 9 }, () => mkScanRow(symbols, strategies)),
    ranks: [mkSnapshot(strategies)],
    rotations: [pending, ...histRot],
    insights: [mkInsight, mkInsight, mkInsight, mkInsight, mkInsight].map((f) => f({ symbols, strategies } as unknown as AppState)),
    rules: [
      { id: nid('rule'), time: Date.now() - 3 * 60000, text: 'Gate vwap-fade: require sentiment ≥ 40 and regime RANGING conf ≥ 70 before entry', scope: 'ENTRY FILTER', status: 'PROPOSED', from: null, propTick: 0 },
      { id: nid('rule'), time: Date.now() - 5 * 3600000, text: 'Halve size on XAUUSD when newsImpact > 60 for 15m post-release', scope: 'SIZE', status: 'ACTIVE', from: null },
      { id: nid('rule'), time: Date.now() - 26 * 3600000, text: 'Block new entries 10m before/after HIGH impact calendar events', scope: 'SESSION', status: 'ACTIVE', from: null },
      { id: nid('rule'), time: Date.now() - 3 * 86400000, text: 'EMA Cross Legacy: retirement confirmed — do not re-activate without full re-backtest', scope: 'REGIME GATE', status: 'ARCHIVED', from: null },
    ],
    news: seedNews(), sentiment: 61, newsImpact: 12, volIndex: rnd(14, 22),
    memory: [
      mkMem('REGIME', 'NAS100 → TRENDING conf 81% — FVG Continuation preferred', 90),
      mkMem('EXECUTION', 'XAUUSD LONG runner active — trailing 1.1×ATR after TP2', 120),
      mkMem('NEWS', 'Core CPI in <20m — blackout armed, sizing ×0.5 post-release', 60),
      mkMem('RANK', 'vwap-fade leads RANGING composite by +0.083 — proposal pending', 150),
      mkMem('RISK', 'Daily P&L +0.86% — 34% of loss budget consumed', 100),
    ],
    activity: seedActivity(),
    settings: set,
    riskLocked: false, lockReason: null, lockTick: 0,
    consLosses: 0, cooldownLeft: 0, tuneVer: 12,
    tuneLog: [
      { id: nid('tl'), tick: 1240, time: Date.now() - 42 * 60000, param: 'minScore' as const, from: 71, to: 72, status: 'CONFIRMED' as const, reason: 'WR 78/76/75% (15/30/45w) · expR +0.46R · PF 1.71 · DD 1.1%' },
      { id: nid('tl'), tick: 210, time: Date.now() - 3 * 3600000, param: 'minScore' as const, from: 73, to: 72, status: 'ROLLED_BACK' as const, reason: 'post-tune WR fell to 41% over 16 trades → threshold restored' },
    ],
    toasts: [],
    notifs: seedActivity().slice(0, 5).map((a, i) => ({ id: nid('ntf'), time: a.time, level: a.level, text: a.text, read: i > 1 })),
    benchHist: Array.from({ length: 40 }, (_, i) => +(25000 * (1 + Math.sin(i / 9) * 0.004 + rnd(-0.002, 0.002))).toFixed(2)),
    feed: { status: 'SIM', live: {}, lastMsg: 0, reconnects: 0, uptimeStart: Date.now() },
    ui: { view: 'command', termSym: 'XAUUSD' },
    
    // Initialize analyst modules
    fundamentals: [],
    stressTests: [],
    portfolio: {
      totalExposure: 0,
      netExposure: 0,
      grossExposure: 0,
      var95: 0,
      var99: 0,
      cvar95: 0,
      correlation: [],
      concentration: 0
    },
    redFlags: [],
    analystReports: [],
  };
}

function openTradeBase(z: SymbolState, stratId: string, dir: Dir, strategies: Strategy[]): Trade {
  const st = strategies.find((x) => x.id === stratId)!;
  const entry = z.price * (1 + (dir === 'LONG' ? -1 : 1) * rnd(0.0015, 0.004));
  const slDist = z.atr * 1.5;
  const risk = 178;
  return {
    id: nid('tr'), time: Date.now() - rnd(0.4, 3) * 3600000, sym: z.sym, dir, stratId,
    strategyFullId: `${stratId}@v${st.version}`, rotationId: 'rot-0041',
    entry, sl: dir === 'LONG' ? entry - slDist : entry + slDist, slInit: dir === 'LONG' ? entry - slDist : entry + slDist,
    tp: dir === 'LONG'
      ? [entry + slDist, entry + 2 * slDist, entry + 3.2 * slDist]
      : [entry - slDist, entry - 2 * slDist, entry - 3.2 * slDist],
    risk, qty: +(risk / slDist).toFixed(2),
    status: 'OPEN', rNow: 0, uPnl: 0, locked: 0, partials: 0, be: false, trailed: false,
    stage: 'ENTRY', age: Math.floor(rnd(5, 40)), tags: [z.regime, 'SCORE ' + Math.floor(rnd(74, 90))],
  };
}

function seedSignals(): SignalRecord[] {
  const rows: Array<[string, string, Dir, number, number, 'EXECUTED' | 'REJECTED', string?]> = [
    ['XAUUSD', 'LIQ-SWEEP', 'LONG', 88, 2.8, 'EXECUTED'],
    ['NAS100', 'FVG-FILL', 'SHORT', 81, 2.4, 'EXECUTED'],
    ['EURUSD', 'OB-REJECTION', 'LONG', 64, 2.2, 'REJECTED', 'SCORE 64 < 72'],
    ['BTCUSD', 'MOMENTUM-IMPULSE', 'LONG', 76, 1.6, 'REJECTED', 'RR 1.6 < 2.0'],
    ['GBPJPY', 'BREAKOUT-RETEST', 'SHORT', 79, 2.6, 'REJECTED', 'NEWS BLACKOUT — Core CPI T-14m'],
    ['USOIL', 'VWAP-FADE', 'LONG', 74, 2.1, 'REJECTED', 'REGIME MISMATCH (TRENDING)'],
    ['ETHUSD', 'BOS-CONTINUATION', 'LONG', 83, 2.9, 'EXECUTED'],
    ['US30', 'CHoCH-REVERSAL', 'SHORT', 71, 2.3, 'REJECTED', 'MAX OPEN REACHED (3)'],
  ];
  return rows.map(([sym, setup, dir, score, rr, verdict, reason], i) => {
    const def = SYMDEF.find((d) => d.sym === sym)!;
    const sl = def.atr * 1.5;
    return {
      id: nid('sig'), time: Date.now() - (i + 1) * rnd(4, 14) * 60000, sym, setup, dir,
      stratId: SETUP_STRAT[setup], score, rr, entry: def.base, sl: def.base - sl,
      tp: [def.base + sl, def.base + 2 * sl, def.base + 3.2 * sl],
      regime: pick(REGIMES.slice(0, 4)), verdict, reason,
    };
  });
}

/* ---------------- tick ---------------- */
/* ---------------- live market feed ---------------- */
function applyLiveFeed(s: AppState, A: ActivityItem[]): Set<string> {
  const updated = new Set<string>();
  const fresh = Date.now() - s.feed.lastMsg < 12000;
  if (!fresh) {
    if (s.feed.status === 'LIVE' && s.feed.lastMsg > 0) {
      s.feed.status = 'SIM';
      A.push(mkAct('warn', 'Live feed stale — SIM fallback engaged while link re-establishes', 'FEED'));
    }
    return updated;
  }
  for (const z of s.symbols) {
    if (!z.liveSym) continue;
    const lp = s.feed.live[z.liveSym];
    if (!lp || lp <= 0) continue;

    const rebase = (k: number, note: string) => {
      for (const c of z.candles) { c.o *= k; c.h *= k; c.l *= k; c.c *= k; }
      z.dayOpen *= k; z.anchor *= k; z.atr *= k; z.spread *= k; z.price *= k; z.prev *= k;
      for (const t of s.open) if (t.sym === z.sym) {
        t.entry *= k; t.sl *= k; t.slInit *= k;
        t.tp = [t.tp[0] * k, t.tp[1] * k, t.tp[2] * k];
      }
      A.push(mkAct('ok', note, 'FEED'));
    };

    if (z.liveRef === null) {
      const k = lp / z.price;
      if (Math.abs(k - 1) > 0.002) rebase(k, `${z.sym} locked to live market level ${num(lp, z.dp)}`);
      else A.push(mkAct('info', `${z.sym} tracking live feed`, 'FEED'));
      z.liveRef = lp; z.liveRebased = true;
      updated.add(z.sym);
      continue;
    }
    const r = lp / z.liveRef;
    z.liveRef = lp;
    if (Math.abs(r - 1) > 0.06) {
      rebase(r, `${z.sym} re-synced to live level ${num(lp, z.dp)} after gap`);
      updated.add(z.sym);
      continue;
    }
    if (Math.abs(r - 1) < 1e-9) continue;
    const rr = Math.max(0.985, Math.min(1.015, r));
    const np = z.price * rr;
    const last = z.candles[z.candles.length - 1];
    last.c = np; last.h = Math.max(last.h, np); last.l = Math.min(last.l, np);
    last.v += rnd(4, 40);
    z.prev = z.price; z.price = np;
    const recent = z.candles.slice(-14);
    const avg = recent.reduce((a, c) => a + (c.h - c.l), 0) / recent.length;
    z.atr = z.atr * 0.97 + avg * 0.03;
    updated.add(z.sym);
  }
  return updated;
}

export function step(prev: AppState): AppState {
  const s = structuredClone(prev);
  s.t += 1;
  const A: ActivityItem[] = [];
  const memAdd: WorkingMem[] = [];
  const set = s.settings;
  const liveDriven = applyLiveFeed(s, A);

  /* market — live-fed symbols skip the synthetic walk; real ticks lead */
  for (const z of s.symbols) {
    if (!liveDriven.has(z.sym)) {
      z.prev = z.price;
      /* news impulse (decaying) overrides the walk while active */
      if (z.shockLeft > 0) {
        z.price = Math.max(z.price + z.shockPer * (0.55 + 0.45 * (z.shockLeft / 5)), z.dayOpen * 0.88);
        z.shockLeft -= 1;
      } else {
        const volMul = z.regime === 'HIGH_VOL' ? 2.3 : z.regime === 'EXPANSION' ? 1.65 : z.regime === 'UNCLEAR' ? 0.55 : 1;
        const drift = z.regime === 'TRENDING' ? z.trend * z.atr * 0.1 : z.regime === 'EXPANSION' ? z.trend * z.atr * 0.16 : 0;
        const revert = z.regime === 'RANGING' ? (z.anchor - z.price) * 0.05 : 0;
        const shock = Math.random() < 0.03 ? (Math.random() - 0.5) * z.atr * 2.4 : 0;
        z.price = Math.max(z.price + drift + revert + (Math.random() - 0.5) * z.atr * 0.5 * volMul + shock, z.dayOpen * 0.9);
      }
      const last = z.candles[z.candles.length - 1];
      last.c = z.price; last.h = Math.max(last.h, z.price); last.l = Math.min(last.l, z.price);
      last.v += rnd(4, 44);
    }
    z.rets.push(Math.log(z.price / (z.prev || z.price)) || 0);
    if (z.rets.length > 90) z.rets.shift();
    if (s.t % 12 === 0) {
      const last = z.candles[z.candles.length - 1];
      z.candles.push({ t: last.t + 900_000, o: z.price, h: z.price, l: z.price, c: z.price, v: rnd(40, 160) });
      if (z.candles.length > 185) z.candles.shift();
      const trs = z.candles.slice(-15);
      z.atr = trs.reduce((a, c, i) => i === 0 ? a : a + (c.h - c.l), 0) / (trs.length - 1);
    }
    /* regime is re-classified from measured structure — efficiency ratio + range expansion */
    if (s.t % 6 === 0) {
      const cls = classifyRegime(z);
      if (cls.regime !== z.regime || Math.abs(cls.conf - z.regimeConf) > 14) {
        const changed = cls.regime !== z.regime;
        z.regime = cls.regime; z.regimeConf = cls.conf; z.trend = cls.trend;
        if (changed) z.anchor = z.price;
        if (changed) {
          A.push(mkAct('info', `Regime re-classified ${z.sym} → ${cls.regime} (eff-based, conf ${cls.conf}%)`, 'SCANNER'));
          memAdd.push(mkMem('REGIME', `${z.sym} → ${cls.regime} — ${REGIME_POLICY[cls.regime]}`, 80));
        }
      }
    }
  }

  /* sentiment / news */
  s.sentiment = clamp(s.sentiment + rnd(-1.7, 1.7) + (50 - s.sentiment) * 0.02, 4, 96);
  s.newsImpact = Math.max(0, s.newsImpact - 1.4);
  s.volIndex = clamp(s.volIndex + rnd(-0.5, 0.55), 10, 42);
  for (let i = 0; i < s.news.length; i++) {
    const n = s.news[i];
    if (n.mins > 0) {
      n.mins -= 0.09;
      if (n.mins <= 0 && !n.actual) {
        const shock = rnd(-1, 1);
        /* actual = forecast ± deviation when numeric — the deviation drives the shock */
        const fv = parseFloat(n.forecast);
        n.actual = n.forecast === '—' ? '—' : Number.isFinite(fv) && fv !== 0
          ? `${(fv * (1 + shock * rnd(0.04, 0.14))).toFixed(Math.abs(fv) < 10 ? 2 : Math.abs(fv) < 100 ? 1 : 0)}${n.forecast.replace(/[-\d.]/g, '')}`
          : n.forecast;
        n.mins = 0;
        s.newsImpact = n.impact === 'HIGH' ? 100 : n.impact === 'MED' ? 55 : 25;
        s.sentiment = clamp(s.sentiment + shock * (n.impact === 'HIGH' ? 14 : 6), 4, 96);
        s.volIndex = clamp(s.volIndex + (n.impact === 'HIGH' ? 5 : 2), 10, 42);
        /* per-symbol impulse — affected instruments take a decaying ATR-scaled shock
           (skipped on live-fed symbols: real tape wins over synthetic shocks) */
        const mag = (n.impact === 'HIGH' ? 2.6 : n.impact === 'MED' ? 1.3 : 0.55);
        for (const symName of n.syms) {
          const zz = s.symbols.find((x) => x.sym === symName);
          if (!zz || zz.liveSym) continue;
          const ticks = n.impact === 'HIGH' ? 5 : 3;
          zz.shockLeft = ticks;
          zz.shockPer = (Math.sign(shock) * mag * zz.atr) / ticks;
          const lc = zz.candles[zz.candles.length - 1];
          lc.h = Math.max(lc.h, zz.price + mag * zz.atr * 0.4);
          lc.l = Math.min(lc.l, zz.price - mag * zz.atr * 0.4);
        }
        A.push(mkAct(n.impact === 'HIGH' ? 'warn' : 'info', `NEWS RELEASED: ${n.cur} ${n.event} — actual ${n.actual} → impulse on ${n.syms.join(' ')}`, 'SENTINEL'));
        memAdd.push(mkMem('NEWS', `${n.event} printed ${n.actual} — ${n.syms.length} symbols shocked, impact ${s.newsImpact}`, 70));
        s.toasts.push(mkToast(n.impact === 'HIGH' ? 'warn' : 'info', `${n.event}: ${n.actual} — ${n.syms.slice(0, 2).join(', ')}${n.syms.length > 2 ? '…' : ''} reacting`));
        s.news[i] = { ...pick([
          { cur: 'USD', event: 'Initial Jobless Claims', impact: 'MED' as const, forecast: '218K', previous: '221K', syms: ['US30', 'NAS100', 'EURUSD'] },
          { cur: 'USD', event: 'Flash Manufacturing PMI', impact: 'MED' as const, forecast: '49.8', previous: '49.4', syms: ['US30', 'USOIL'] },
          { cur: 'CAD', event: 'Core CPI y/y', impact: 'HIGH' as const, forecast: '2.9%', previous: '3.1%', syms: ['USOIL', 'EURUSD', 'XAUUSD'] },
          { cur: 'EUR', event: 'German IFO Business Climate', impact: 'MED' as const, forecast: '87.2', previous: '86.9', syms: ['EURUSD', 'GBPJPY'] },
          { cur: 'USD', event: 'Fed Waller Speech', impact: 'HIGH' as const, forecast: '—', previous: '—', syms: ['XAUUSD', 'NAS100', 'US30', 'EURUSD'] },
          { cur: 'ETH', event: 'Protocol Upgrade Go-Live', impact: 'MED' as const, forecast: '—', previous: '—', syms: ['ETHUSD', 'BTCUSD'] },
        ]), id: nid('nw'), time: Date.now(), actual: null, mins: rnd(50, 420) };
      }
    }
  }
  s.news.sort((a, b) => a.mins - b.mins);

  /* cooldown */
  if (s.cooldownLeft > 0) s.cooldownLeft -= 1;

  /* execution / trade manager */
  const stillOpen: Trade[] = [];
  for (const tr of s.open) {
    const z = s.symbols.find((x) => x.sym === tr.sym)!;
    const p = z.price;
    tr.age += 1;
    const rUnit = Math.abs(tr.entry - tr.slInit);
    tr.rNow = +((tr.dir === 'LONG' ? p - tr.entry : tr.entry - p) / rUnit).toFixed(2);
    tr.uPnl = +(tr.risk * tr.rNow * (1 - tr.partials)).toFixed(2);

    let closedNow = false;
    const hitSl = tr.dir === 'LONG' ? p <= tr.sl : p >= tr.sl;
    const hitTp = (i: number) => (tr.dir === 'LONG' ? p >= tr.tp[i] : p <= tr.tp[i]);

    if (hitSl) {
      const lossPart = 1 - tr.partials;
      const final = tr.be ? +(tr.risk * 0.04 * lossPart).toFixed(2) : +(-tr.risk * lossPart).toFixed(2);
      closeTrade(s, tr, tr.sl, tr.be ? 0.04 * lossPart : -lossPart, +(final + tr.locked).toFixed(2), [...tr.tags, tr.be ? 'BE-EXIT' : 'SL'], A);
      closedNow = true;
    } else if (tr.stage === 'ENTRY' && hitTp(0)) {
      tr.partials = 0.5; tr.locked = +(tr.risk * 0.5).toFixed(2); s.realizedToday = +(s.realizedToday + tr.locked).toFixed(2);
      tr.be = true; tr.sl = tr.entry; tr.stage = 'TP1'; tr.tags.push('TP1+BE');
      A.push(mkAct('ok', `TP1 partial ${tr.sym} ${tr.dir} +0.5R — stop → BE`, 'EXECUTION'));
    } else if (tr.stage === 'TP1' && hitTp(1)) {
      const add = +(tr.risk * 0.5).toFixed(2);
      tr.partials = 0.75; tr.locked = +(tr.locked + add).toFixed(2); s.realizedToday = +(s.realizedToday + add).toFixed(2);
      tr.trailed = true; tr.sl = tr.tp[0]; tr.stage = 'RUNNER'; tr.tags.push('TRAIL');
      A.push(mkAct('ok', `TP2 partial ${tr.sym} ${tr.dir} +1.0R — runner trailing`, 'EXECUTION'));
    } else if (hitTp(2)) {
      const add = +(tr.risk * 0.25 * 3.2).toFixed(2);
      closeTrade(s, tr, tr.tp[2], 1.8, +(tr.locked + add).toFixed(2), [...tr.tags, 'TP3'], A);
      s.realizedToday = +(s.realizedToday + add).toFixed(2);
      closedNow = true;
    } else if (tr.age > 110 && Math.abs(tr.rNow) < 0.35) {
      closeTrade(s, tr, p, tr.rNow, +(tr.locked + tr.risk * tr.rNow * (1 - tr.partials)).toFixed(2), [...tr.tags, 'TIME-EXIT'], A);
      s.realizedToday = +(s.realizedToday + tr.risk * tr.rNow * (1 - tr.partials)).toFixed(2);
      closedNow = true;
    }
    if (!closedNow) stillOpen.push(tr);
  }
  s.open = stillOpen;

  /* scanner → signals */
  for (const rw of s.scan) {
    rw.age += 1;
    if (rw.status === 'SPENT') {
      if (rw.age > 8) Object.assign(rw, mkScanRow(s.symbols, s.strategies));
      continue;
    }
    rw.score = clamp(rw.score + rnd(-2.2, 2.5), 38, 97);
    const hi = s.news.some((n) => n.impact === 'HIGH' && n.mins > 0 && n.mins < set.newsBlackout);
    rw.newsRisk = hi ? 'HIGH' : rw.newsRisk === 'HIGH' && Math.random() < 0.3 ? 'ELEV' : rw.newsRisk;
    if (rw.status !== 'TRIGGERED') rw.status = rw.score >= set.minScore + 2 ? 'ARMED' : 'WATCH';
    if (rw.status === 'ARMED' && rw.score >= set.minScore + 6 && Math.random() < 0.3) {
      trySignal(s, rw, A);
      rw.status = 'TRIGGERED'; rw.age = 0;
    }
  }

  /* self-upgrade: pending rotations self-execute only after the 6-tick review window — audit stays immutable */
  if (set.autoUpgrade && !s.riskLocked) {
    const pend = s.rotations.find((r) => r.status === 'PROPOSED');
    if (pend && s.t - pend.tick >= 6) {
      execRotation(s, 'LEARNING-Ω', true);
      s.toasts.push(mkToast('ok', `Self-upgrade: rotation auto-executed after review — ${pend.toId} → ACTIVE in ${pend.regime}`));
    }
  }

  /* rotation rollback watch — if the promoted strategy deteriorates live, append an
     immutable ROLLBACK event and restore the previous incumbent */
  {
    const rot = s.rotations.find((r) => r.status === 'EXECUTED' && r.approver !== 'ROLLBACK-Ω');
    if (rot && s.t - rot.tick >= 40) {
      const post = s.closed.filter((t) => t.stratId === rot.toId && (t.closeTime ?? 0) > rot.time).slice(0, 10);
      if (post.length >= 8) {
        const avgR = post.reduce((a, t) => a + (t.r ?? 0), 0) / post.length;
        if (avgR < -0.2) {
          const from = s.strategies.find((x) => x.id === rot.toId);
          const to = s.strategies.find((x) => x.id === rot.fromId);
          if (from) from.status = 'STANDBY';
          if (to) to.status = 'ACTIVE';
          s.rotations.unshift({
            id: nid('rot'), tick: s.t, time: Date.now(), regime: rot.regime,
            fromId: rot.toId, fromVer: from?.version ?? 0, toId: rot.fromId, toVer: to?.version ?? 0,
            margin: 0, oos: rot.oos, paper: post.length, coolOk: true,
            status: 'EXECUTED', approver: 'ROLLBACK-Ω',
          });
          A.push(mkAct('crit', `ROTATION ROLLBACK (${rot.regime}): ${rot.toId} deteriorated (avgR ${avgR.toFixed(2)} over ${post.length} live trades) → ${rot.fromId} restored to ACTIVE — immutable event appended`, 'ROTATOR'));
          memAdd.push(mkMem('ROTATION', `Rollback: ${rot.toId} → STANDBY, ${rot.fromId} restored after live degradation`, 190));
          s.toasts.push(mkToast('crit', `Rotation rolled back — ${rot.fromId} restored in ${rot.regime}`));
        }
      }
    }
  }

  /* ranker + auto-rotator */
  if (s.t % 26 === 0) {
    s.ranks.unshift(mkSnapshot(s.strategies));
    s.ranks = s.ranks.slice(0, 8);
    const latestExec = s.rotations.find((r) => r.status === 'EXECUTED');
    const coolOk = !latestExec || s.t - latestExec.tick > 300;
    if (!s.rotations.some((r) => r.status === 'PROPOSED')) {
      for (const r of REGIMES) {
        if (r === 'UNCLEAR') continue;
        const sorted = (arr: Strategy[]) => [...arr].sort((a, b) => (b.scores[r] ?? 0) - (a.scores[r] ?? 0));
        const inc = sorted(s.strategies.filter((x) => x.status === 'ACTIVE' && x.allowedRegimes.includes(r)))[0];
        const chal = sorted(s.strategies.filter((x) => (x.status === 'STANDBY' || x.status === 'PAPER') && x.allowedRegimes.includes(r)))[0];
        if (!inc || !chal) continue;
        const margin = (chal.scores[r] ?? 0) - (inc.scores[r] ?? 0);
        const gatesPass = margin >= 0.06 && chal.m.trades >= 150 && chal.m.oosDeg <= 15 && chal.m.paperTrades >= 30
          && chal.m.expR > 0 && chal.m.pf >= 1.5 && chal.m.maxDD <= 20
          && minRegimeScore(chal) >= 0.55
          && riskRank(chal.risk) <= riskRank(inc.risk) && chal.m.maxDD <= inc.m.maxDD + 2
          && coolOk && !s.riskLocked;
        if (gatesPass && Math.random() < 0.5) {
          s.rotations.unshift({
            id: nid('rot'), tick: s.t, time: Date.now(), regime: r,
            fromId: inc.id, fromVer: inc.version, toId: chal.id, toVer: chal.version,
            margin: +margin.toFixed(3), oos: chal.m.oosDeg, paper: chal.m.paperTrades,
            coolOk, status: 'PROPOSED', approver: null,
          });
          A.push(mkAct('warn', `AUTO-ROTATOR proposal: ${chal.id}@v${chal.version} over ${inc.id}@v${inc.version} (${r}, Δ ${margin.toFixed(3)})`, 'ROTATOR'));
          memAdd.push(mkMem('ROTATION', `${chal.id} challenges ${inc.id} in ${r} — ${set.autoUpgrade ? 'auto-executes next tick' : 'approval required'}`, 120));
          s.toasts.push(mkToast(set.autoUpgrade ? 'info' : 'warn', set.autoUpgrade ? `Self-upgrade: rotation queued in ${r} → auto-executes` : `Rotation proposed in ${r}: ${chal.id} → ACTIVE`));
          break;
        }
      }
    }
  }
  for (const st of s.strategies) if (st.status === 'STANDBY') st.shadowPnl = +(st.shadowPnl + rnd(-7, 9)).toFixed(2);

  /* learning */
  if (s.t % 16 === 0 && Math.random() < 0.5) {
    const ins = mkInsight(s);
    s.insights.unshift(ins);
    s.insights = s.insights.slice(0, 24);
    A.push(mkAct('info', `Insight [${ins.kind}] ${ins.text.slice(0, 72)}…`, 'LEARNING'));
    if (Math.random() < 0.3 && s.rules.filter((r) => r.status === 'PROPOSED').length < 2) {
      s.rules.unshift({ id: nid('rule'), time: Date.now(), text: ruleFrom(ins), scope: pick(['ENTRY FILTER', 'SIZE', 'SESSION', 'REGIME GATE']), status: 'PROPOSED', from: ins.id, propTick: s.t });
      if (set.autoUpgrade) {
        A.push(mkAct('info', 'ProceduralRule proposed — autonomous mode, self-writes immediately', 'LEARNING'));
        s.toasts.push(mkToast('ok', 'Learning: rule self-writing (autonomous)'));
      } else if (set.autoApproveLearning) {
        A.push(mkAct('info', 'ProceduralRule proposed — auto-approve window armed (6 ticks review)', 'LEARNING'));
        s.toasts.push(mkToast('ok', 'Learning: rule proposed → auto-writes after review window'));
      } else {
        A.push(mkAct('warn', 'ProceduralRule proposed — gated pending approval', 'LEARNING'));
        s.toasts.push(mkToast('info', 'Learning: new rule proposal awaiting approval'));
      }
    }
  }

  /* auto-approval pass — learning rules write themselves after the review window;
     rotations are NEVER in this pass (strategy logic stays operator-gated) */
  for (const r of s.rules) {
    if (r.status !== 'PROPOSED') continue;
    if (r.propTick === undefined) r.propTick = s.t; // legacy proposal: start its window now
    const window = set.autoUpgrade ? 0 : 6;
    if ((set.autoApproveLearning || set.autoUpgrade) && s.t - r.propTick >= window) {
      r.status = 'ACTIVE';
      A.push(mkAct('ok', set.autoUpgrade
        ? `RULE SELF-WRITTEN [${r.scope}] (autonomous) — ${r.text.slice(0, 72)}…`
        : `RULE AUTO-APPROVED [${r.scope}] after review window — ${r.text.slice(0, 72)}…`, 'LEARNING'));
      memAdd.push(mkMem('RULE', `${set.autoUpgrade ? 'Self-written rule live' : 'Auto-approved rule live'}: ${r.text.slice(0, 70)}…`, 140));
      s.toasts.push(mkToast('ok', set.autoUpgrade ? `Rule self-written — ${r.scope}` : `Rule auto-approved — ${r.scope}`));
    }
  }

  /* ------------------------------------------------------------------
     SELF-UPGRADE v2 — hardened score-gate tuning.
     Only minScore may move, inside a hard 70–85 band.
     Guards: sample ≥ 30 · multi-window WR check · expectancy + PF + DD ·
     ≈24h market-time cooldown · automatic rollback on deterioration.
     Risk %, position sizing & destructive actions are MANUAL ONLY.
     ------------------------------------------------------------------ */
  if (set.autoUpgrade && s.t % 40 === 0 && !s.riskLocked) {
    const closed = s.closed;
    const n = closed.length;
    const lastTune = s.tuneLog.find((t) => t.status === 'LIVE');

    /* 1) ROLLBACK WATCH — judge the last live tune on the trades closed after it */
    if (lastTune) {
      const post = closed.filter((t) => (t.closeTime ?? 0) > lastTune.time);
      if (post.length >= 15) {
        const pwr = post.filter((t) => (t.pnl ?? 0) >= 0).length / post.length;
        const pr = post.reduce((a, t) => a + (t.r ?? 0), 0) / post.length;
        if (pwr < 0.42 || pr < 0) {
          s.settings.minScore = lastTune.from;
          lastTune.status = 'ROLLED_BACK';
          A.push(mkAct('crit', `SELF-TUNE ROLLBACK: minScore restored ${lastTune.to}→${lastTune.from} — post-tune WR ${(pwr * 100).toFixed(0)}%, avgR ${pr.toFixed(2)} over ${post.length} trades`, 'LEARNING'));
          memAdd.push(mkMem('SELF-TUNE', `Rollback executed: minScore back to ${lastTune.from} after deterioration`, 190));
          s.toasts.push(mkToast('crit', `Self-tune rolled back — minScore restored to ${lastTune.from}`));
        } else {
          lastTune.status = 'CONFIRMED';
          A.push(mkAct('ok', `SELF-TUNE CONFIRMED: minScore ${lastTune.to} holds — post-tune WR ${(pwr * 100).toFixed(0)}%, avgR +${pr.toFixed(2)} over ${post.length} trades`, 'LEARNING'));
        }
      }
    }

    /* 2) NEW ADJUSTMENT — only with no live tune pending and cooldown elapsed */
    const anyTune = s.tuneLog[0];
    const coolOk = !anyTune || s.t - anyTune.tick >= 1150; /* ≈24h of market time */
    if (coolOk && !s.tuneLog.some((t) => t.status === 'LIVE') && n >= 30) {
      const winOf = (w: number) => { const g = closed.slice(0, w); return g.filter((t) => (t.pnl ?? 0) >= 0).length / w; };
      const rOf = (w: number) => closed.slice(0, w).reduce((a, t) => a + (t.r ?? 0), 0) / w;
      const pfOf = (w: number) => {
        const g = closed.slice(0, w);
        const gross = g.filter((t) => (t.pnl ?? 0) > 0).reduce((a, t) => a + (t.pnl ?? 0), 0);
        const loss = Math.abs(g.filter((t) => (t.pnl ?? 0) < 0).reduce((a, t) => a + (t.pnl ?? 0), 0));
        return loss > 0 ? gross / loss : (gross > 0 ? 9 : 0);
      };
      const eq = s.equityHist.slice(-80);
      let peak = -Infinity, dd = 0;
      for (const v of eq) { peak = Math.max(peak, v); dd = Math.max(dd, ((peak - v) / peak) * 100); }
      const windows = [15, 30, 45].filter((w) => w <= n);
      const wrs = windows.map(winOf);
      const allStrong = wrs.every((w) => w >= 0.75);                 /* WR ≥ 75% across EVERY rolling window */
      const expR30 = rOf(30); const pf30 = pfOf(30);
      const anyWeak = wrs.some((w) => w < 0.45);
      let note: { from: number; to: number; reason: string } | null = null;
      if (anyWeak || expR30 < 0.05 || pf30 < 1.15) {
        if (s.settings.minScore < 85) {
          const o = s.settings.minScore;
          note = { from: o, to: o + 1, reason: `tighten — WR ${wrs.map((w) => (w * 100).toFixed(0)).join('/')}% (15/30/45w) · expR ${expR30 >= 0 ? '+' : ''}${expR30.toFixed(2)}R · PF ${pf30.toFixed(2)} · DD ${dd.toFixed(1)}%` };
        }
      } else if (allStrong && expR30 >= 0.4 && pf30 >= 1.6 && dd < 2.5) {
        if (s.settings.minScore > 70) {                              /* FLOOR — never below 70 */
          const o = s.settings.minScore;
          note = { from: o, to: o - 1, reason: `loosen — WR ${wrs.map((w) => (w * 100).toFixed(0)).join('/')}% (15/30/45w) · expR +${expR30.toFixed(2)}R · PF ${pf30.toFixed(2)} · DD ${dd.toFixed(1)}%` };
        }
      }
      if (note) {
        s.settings.minScore = note.to;
        s.tuneVer += 1;
        s.tuneLog.unshift({ id: nid('tl'), tick: s.t, time: Date.now(), param: 'minScore', from: note.from, to: note.to, status: 'LIVE', reason: note.reason });
        s.tuneLog = s.tuneLog.slice(0, 8);
        A.push(mkAct('ok', `SELF-TUNE v${s.tuneVer}: minScore ${note.from}→${note.to} (${note.reason}) — rollback armed`, 'LEARNING'));
        memAdd.push(mkMem('SELF-TUNE', `minScore ${note.from}→${note.to}: ${note.reason}`, 180));
        s.toasts.push(mkToast('ok', `Self-tune v${s.tuneVer}: minScore ${note.from}→${note.to} — rollback armed`));
      }
    }
  }

  /* working memory */
  for (const m of s.memory) m.ttl -= 1;
  s.memory = [...memAdd, ...s.memory].filter((m) => m.ttl > 0).slice(0, 8);

  /* risk engine */
  const limit = (s.equityBase * set.dailyLossPct) / 100;
  if (!s.riskLocked && s.realizedToday <= -limit) {
    s.riskLocked = true; s.lockReason = `DAILY LOSS LIMIT ${set.dailyLossPct}%`; s.lockTick = s.t;
    A.push(mkAct('crit', `RISK LOCK ENGAGED — daily loss ${money(Math.abs(s.realizedToday))} exceeded ${set.dailyLossPct}% budget`, 'RISK'));
    memAdd.push(mkMem('RISK', 'Trading halted — daily loss limit breached', 200));
    s.toasts.push(mkToast('crit', 'RISK LOCK — trading halted for session'));
  }
  if (s.riskLocked && s.t - s.lockTick > 70) {
    s.riskLocked = false; s.lockReason = null;
    A.push(mkAct('ok', 'Risk lock auto-released — cooldown elapsed, limits re-armed', 'RISK'));
    s.toasts.push(mkToast('ok', 'Risk lock released'));
  }

  /* equity mark + buy&hold benchmark (NAS100, normalized to equity base) */
  s.equityHist.push(+equityMark(s).toFixed(2));
  if (s.equityHist.length > 280) s.equityHist.shift();
  s.lossHist.push(Math.min(0, +s.realizedToday.toFixed(2)));
  if (s.lossHist.length > 160) s.lossHist.shift();
  const nas = s.symbols.find((z) => z.sym === 'NAS100');
  if (nas) {
    s.benchHist.push(+((nas.price / nas.dayOpen) * s.equityBase).toFixed(2));
    if (s.benchHist.length > 280) s.benchHist.shift();
  }

  /* strategy equity curves drift with live shadow/paper performance */
  if (s.t % 10 === 0) {
    const recent = s.closed.slice(0, 6).reduce((a, t) => a + (t.pnl ?? 0), 0);
    for (const st of s.strategies) {
      if (st.status === 'RETIRED') continue;
      const live = st.status === 'ACTIVE' ? recent * 0.28 : st.shadowPnl * 0.045;
      const last = st.equityCurve[st.equityCurve.length - 1];
      st.equityCurve.push(+(last + rnd(-48, 55) + (st.m.pf - 1) * 16 + live).toFixed(0));
      if (st.equityCurve.length > 160) st.equityCurve.shift();
    }
  }
  s.activity = [...A.reverse(), ...s.activity].slice(0, 70);
  
  // Update analyst modules every 5 ticks
  if (s.t % 5 === 0) {
    updateAnalysts(s);
  }
  
  return s;
}

function closeTrade(s: AppState, tr: Trade, exit: number, r: number, pnl: number, tags: string[], A: ActivityItem[]) {
  tr.status = 'CLOSED'; tr.closeTime = Date.now(); tr.exit = exit; tr.r = +r.toFixed(2);
  tr.pnl = +pnl.toFixed(2); tr.tags = tags; tr.stage = 'DONE'; tr.uPnl = 0;
  s.closed.unshift(tr);
  s.closed = s.closed.slice(0, 120);
  s.realizedToday = +(s.realizedToday + (pnl - tr.locked)).toFixed(2);
  s.consLosses = tr.pnl < 0 ? s.consLosses + 1 : 0;
  if (s.consLosses >= 2 && s.cooldownLeft <= 0) {
    s.cooldownLeft = s.settings.cooldownTicks;
    A.push(mkAct('warn', `REVENGE BLOCK — 2 consecutive losses, entries paused ${s.settings.cooldownTicks} ticks`, 'RISK'));
  }
  A.push(mkAct(tr.pnl >= 0 ? 'ok' : 'warn', `TRADE CLOSED ${tr.sym} ${tr.dir} ${tr.strategyFullId} — ${sgnMoney(tr.pnl)} (${sgn(tr.r)}R)`, 'EXECUTION'));
  if (tr.pnl >= tr.risk * 1.8) s.toasts.push(mkToast('ok', `Runner paid: ${tr.sym} ${sgnMoney(tr.pnl)}`));
}

/* ---------------- rotation execution (operator or learning engine) ---------------- */
export function execRotation(s: AppState, approver: string, auto = false): RotationEvent | null {
  const rot = s.rotations.find((r) => r.status === 'PROPOSED');
  if (!rot) return null;
  rot.status = 'EXECUTED'; rot.approver = approver;
  const from = s.strategies.find((x) => x.id === rot.fromId);
  const to = s.strategies.find((x) => x.id === rot.toId);
  if (from) from.status = 'STANDBY';
  if (to) { to.status = 'ACTIVE'; to.version += 1; }
  s.activity.unshift(mkAct('ok', `${auto ? 'ROTATION AUTO-EXECUTED' : 'ROTATION EXECUTED'} (${rot.regime}): ${rot.fromId} → STANDBY, ${rot.toId}@v${to?.version} → ACTIVE · approver ${approver} · immutable event ${rot.id} — versioned, rollback available`, 'ROTATOR'));
  s.memory.unshift(mkMem('ROTATION', `${rot.toId}@v${to?.version} now ACTIVE in ${rot.regime} · ${approver} · immutable ${rot.id}`, 160));
  return rot;
}

/* ---------------- operator actions (mutate clone) ---------------- */
export function approveRotation(s: AppState) {
  const rot = execRotation(s, 'OPERATOR');
  if (rot) s.toasts.push(mkToast('ok', `Rotation live: ${rot.toId} → ACTIVE (${rot.regime})`));
}

export function rejectRotation(s: AppState, why: string) {
  const rot = s.rotations.find((r) => r.status === 'PROPOSED');
  if (!rot) return;
  rot.status = 'REJECTED'; rot.approver = 'OPERATOR';
  s.activity.unshift(mkAct('info', `Rotation rejected (${rot.regime}): ${rot.toId} — ${why}`, 'ROTATOR'));
  s.toasts.push(mkToast('info', `Rotation rejected — ${rot.toId} stays ${rot.toId === 'vwap-fade' ? 'STANDBY' : 'bench'}`));
}

export function approveRule(s: AppState, id: string) {
  const r = s.rules.find((x) => x.id === id);
  if (!r) return;
  r.status = 'ACTIVE';
  s.activity.unshift(mkAct('ok', `PROCEDURAL RULE WRITTEN [${r.scope}] — ${r.text.slice(0, 80)}`, 'LEARNING'));
  s.memory.unshift(mkMem('RULE', `Rule active: ${r.text.slice(0, 70)}…`, 140));
  s.toasts.push(mkToast('ok', 'Rule approved & written to procedural memory'));
}

export function rejectRule(s: AppState, id: string) {
  const r = s.rules.find((x) => x.id === id);
  if (!r) return;
  r.status = 'ARCHIVED';
  s.activity.unshift(mkAct('info', `Rule proposal archived [${r.scope}] — ${r.text.slice(0, 70)}`, 'LEARNING'));
}

export function forceScan(s: AppState) {
  s.scan = Array.from({ length: 9 }, () => mkScanRow(s.symbols, s.strategies)).map((r) => ({ ...r, score: clamp(r.score + 6, 40, 96) }));
  s.activity.unshift(mkAct('ok', `SCANNER SWEEP complete — ${s.scan.filter((r) => r.score >= s.settings.minScore).length} setups above score gate`, 'SCANNER'));
  s.toasts.push(mkToast('info', 'Scanner sweep complete'));
}

export function snapshotNow(s: AppState) {
  s.ranks.unshift(mkSnapshot(s.strategies));
  s.ranks = s.ranks.slice(0, 8);
  s.activity.unshift(mkAct('ok', `RankSnapshot ${SCORING_VERSION} written on demand — weights unchanged`, 'RANKER'));
  s.toasts.push(mkToast('ok', 'Rank snapshot written'));
}

export function setLock(s: AppState, on: boolean) {
  s.riskLocked = on;
  s.lockReason = on ? 'MANUAL OPERATOR LOCK' : null;
  s.lockTick = s.t;
  s.activity.unshift(mkAct(on ? 'crit' : 'ok', on ? 'RISK LOCK manually engaged by operator' : 'Risk lock released by operator', 'RISK'));
  s.toasts.push(mkToast(on ? 'warn' : 'ok', on ? 'Manual risk lock engaged' : 'Risk lock released'));
}

export function manualOrder(s: AppState, sym: string, dir: Dir) {
  const z = s.symbols.find((x) => x.sym === sym);
  if (!z) return;
  if (s.riskLocked) { s.toasts.push(mkToast('crit', 'Order blocked — risk lock active')); return; }
  if (s.open.length >= s.settings.maxOpen) { s.toasts.push(mkToast('warn', 'Order blocked — max open positions reached')); return; }
  const tr = openTrade(s, z, 'manual-discretionary', 'MANUAL', dir, 0, true);
  tr.strategyFullId = 'manual@discretionary';
  const A: ActivityItem[] = [];
  corrWarn(s, sym, A);
  s.open.unshift(tr);
  s.activity.unshift(...A, mkAct('warn', `MANUAL ORDER ${sym} ${dir} — discretionary, outside strategy universe`, 'EXECUTION'));
  s.toasts.push(mkToast('ok', `Manual ${dir} ${sym} filled (paper)`));
}

export function closeManual(s: AppState, id: string) {
  const idx = s.open.findIndex((t) => t.id === id);
  if (idx < 0) return;
  const tr = s.open[idx];
  const z = s.symbols.find((x) => x.sym === tr.sym)!;
  const pnl = +(tr.locked + tr.risk * tr.rNow * (1 - tr.partials)).toFixed(2);
  s.open.splice(idx, 1);
  closeTrade(s, tr, z.price, tr.rNow, pnl, [...tr.tags, 'MANUAL-CLOSE'], s.activity);
  s.toasts.push(mkToast('info', `Position flattened: ${tr.sym} ${sgnMoney(pnl)}`));
}

export function exportCsv(s: AppState): string {
  const head = 'id,time,sym,dir,strategy,rotation_id,r,pnl,tags';
  const rows = s.closed.map((t) =>
    [t.id, new Date(t.time).toISOString(), t.sym, t.dir, t.strategyFullId, t.rotationId ?? '', t.r ?? 0, t.pnl ?? 0, `"${t.tags.join('|')}"`].join(','));
  return [head, ...rows].join('\n');
}

export type { ProceduralRule, Insight, NewsItem };

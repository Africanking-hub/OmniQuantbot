import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { ago, num, sgnMoney, REGIME_POLICY } from '../engine/sim';
import type { Candle, Dir, Regime } from '../engine/types';
import { Badge, Btn, Dot, FlashNum, I, KV, PHead, Panel, Reveal } from '../components/ui';
import { Candles } from '../components/charts';
import type { SymbolState } from '../engine/types';

function DepthBook({ z, tick }: { z: SymbolState; tick: number }) {
  const rows = useMemo(() => {
    let seed = ((tick + 7) * 2654435761 + z.sym.charCodeAt(0) * 97) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const step = Math.max(z.spread * 1.6, z.atr * 0.05);
    const mk = (sign: 1 | -1) => Array.from({ length: 7 }, (_, i) => ({
      p: z.price + sign * (z.spread / 2 + step * (i + 0.6 + rnd() * 0.5)),
      size: +(0.08 + rnd() * 2.4 * (1 + i * 0.22)).toFixed(3),
    }));
    const bids = mk(-1);
    const asks = mk(1).reverse();
    const max = Math.max(...bids.map((r) => r.size), ...asks.map((r) => r.size));
    return { bids, asks, max };
  }, [tick, z.sym, z.price, z.spread, z.atr]);

  const row = (r: { p: number; size: number }, side: 'bid' | 'ask', i: number) => (
    <div key={`${side}${i}`} className="relative grid grid-cols-2 px-2.5 py-[2.5px] text-[10px] num">
      <div className={`absolute inset-y-0 ${side === 'ask' ? 'right-0 bg-down/10' : 'left-0 bg-up/10'} transition-all duration-300`}
        style={{ width: `${(r.size / rows.max) * 100}%` }} />
      <span className={`relative z-10 ${side === 'ask' ? 'text-down' : 'text-up'}`}>{num(r.p, z.dp)}</span>
      <span className="relative z-10 text-right text-dim">{r.size.toFixed(3)}</span>
    </div>
  );

  return (
    <div className="p-2.5">
      <div className="space-y-[1px]">{rows.asks.map((r, i) => row(r, 'ask', i))}</div>
      <div className="my-1.5 flex items-center justify-between border-y border-line/70 py-1.5 px-2.5">
        <FlashNum v={z.price} dp={z.dp} className="text-[12px] font-semibold text-ink" />
        <span className="num text-[9px] text-faint">spread {num(z.spread, z.dp)}</span>
      </div>
      <div className="space-y-[1px]">{rows.bids.map((r, i) => row(r, 'bid', i))}</div>
      <div className="flex justify-between mt-2 px-2.5">
        <span className="label !text-[8px]">bid size</span>
        <span className="label !text-[8px]">ask size</span>
      </div>
    </div>
  );
}

const regimeTone: Record<Regime, string> = { TRENDING: 'acc', RANGING: 'info', EXPANSION: 'warn', HIGH_VOL: 'down', UNCLEAR: 'dim' };

function agg(cs: Candle[], k: number): Candle[] {
  if (k === 1) return cs;
  const out: Candle[] = [];
  for (let i = 0; i + k <= cs.length; i += k) {
    const chunk = cs.slice(i, i + k);
    out.push({
      t: chunk[0].t, o: chunk[0].o, c: chunk[chunk.length - 1].c,
      h: Math.max(...chunk.map((c) => c.h)), l: Math.min(...chunk.map((c) => c.l)),
      v: chunk.reduce((a, c) => a + c.v, 0),
    });
  }
  return out;
}

export default function Terminal() {
  const { s, d } = useApp();
  const [tf, setTf] = useState(1);
  const [side, setSide] = useState<Dir>('LONG');
  const sym = s.symbols.find((z) => z.sym === s.ui.termSym) ?? s.symbols[0];
  const candles = useMemo(() => agg(sym.candles, tf), [sym.candles, tf]);
  const trade = s.open.find((t) => t.sym === sym.sym) ?? null;
  const chg = ((sym.price - sym.dayOpen) / sym.dayOpen) * 100;
  const sigs = s.signals.filter((x) => x.sym === sym.sym).slice(0, 5);
  const risk = (s.equityBase * s.settings.riskPct) / 100;
  const slDist = sym.atr * 1.5;

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-12 xl:col-span-9 space-y-3">
        {/* symbol rail */}
        <Reveal>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {s.symbols.map((z) => {
              const c = ((z.price - z.dayOpen) / z.dayOpen) * 100;
              const on = z.sym === sym.sym;
              return (
                <button key={z.sym} onClick={() => d({ type: 'NAV', sym: z.sym })}
                  className={`shrink-0 border rounded-[4px] px-3 py-2 text-left transition-all duration-150 ${on ? 'border-acc/70 bg-acc/8 shadow-[0_0_14px_rgba(79,217,232,0.12)]' : 'border-line bg-panel hover:border-line2'}`}>
                  <div className={`font-disp font-semibold text-[11px] tracking-wider ${on ? 'text-acc' : 'text-dim'}`}>{z.sym}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <FlashNum v={z.price} dp={z.dp} className="text-[11px] text-ink" />
                    <span className={`num text-[9px] ${c >= 0 ? 'text-up' : 'text-down'}`}>{c >= 0 ? '+' : ''}{c.toFixed(2)}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </Reveal>

        <Reveal d={60}>
          <Panel corners hud>
            <PHead icon="candle" title={`${sym.sym} · ${sym.name} · ${sym.cls}`} right={
              <div className="flex items-center gap-2">
                {sym.liveSym && (
                  <Badge tone={s.feed.status === 'LIVE' ? 'up' : 'dim'}>
                    <Dot tone={s.feed.status === 'LIVE' ? 'up' : 'dim'} pulse />
                    {s.feed.status === 'LIVE' ? 'LIVE DATA' : 'SIM FEED'}
                  </Badge>
                )}
                <Badge tone={regimeTone[sym.regime]}>{sym.regime.replace('_', ' ')}</Badge>
                <div className="flex border border-line rounded-[4px] overflow-hidden">
                  {[{ k: 1, l: 'M15' }, { k: 4, l: 'H1' }, { k: 16, l: 'H4' }].map((t) => (
                    <button key={t.k} onClick={() => setTf(t.k)}
                      className={`font-disp text-[9px] tracking-[0.12em] px-2.5 py-1.5 transition-colors ${tf === t.k ? 'bg-acc/15 text-acc' : 'text-faint hover:text-dim'}`}>{t.l}</button>
                  ))}
                </div>
              </div>
            } />
            <div className="px-2 py-1 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line/60 pb-2.5">
              <span className="flex items-center gap-1.5"><span className="w-3 h-[2px] bg-acc inline-block" /><span className="label !text-[8px]">EMA 20</span></span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-[2px] bg-warn inline-block" /><span className="label !text-[8px]">EMA 50</span></span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 border border-info/50 bg-info/10 inline-block" /><span className="label !text-[8px]">FVG</span></span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 border border-up/50 bg-up/10 inline-block" /><span className="label !text-[8px]">Order Block</span></span>
              <span className="ml-auto num text-[11px] text-ink"><FlashNum v={sym.price} dp={sym.dp} className="text-[14px] font-semibold" />
                <span className={`ml-2 text-[10px] ${chg >= 0 ? 'text-up' : 'text-down'}`}>{chg >= 0 ? '▲' : '▼'} {Math.abs(chg).toFixed(2)}%</span>
              </span>
            </div>
            <Candles candles={candles} dp={sym.dp} overlay={trade ? { entry: trade.entry, sl: trade.sl, tp: trade.tp, dir: trade.dir, be: trade.be } : null} />
          </Panel>
        </Reveal>
      </div>

      {/* right column */}
      <div className="col-span-12 xl:col-span-3 space-y-3">
        <Reveal d={100}>
          <Panel hud>
            <PHead icon="bolt" title="Order Ticket — Paper" right={<Badge tone={s.settings.mode === 'LIVE' ? 'down' : 'acc'}>{s.settings.mode}</Badge>} />
            <div className="p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                <button onClick={() => setSide('LONG')}
                  className={`border rounded-[4px] py-2.5 font-disp font-bold text-[12px] tracking-[0.16em] transition-all ${side === 'LONG' ? 'border-up/70 bg-up/12 text-up shadow-[0_0_14px_rgba(62,213,152,0.15)]' : 'border-line text-faint hover:border-up/40'}`}>
                  ▲ BUY
                </button>
                <button onClick={() => setSide('SHORT')}
                  className={`border rounded-[4px] py-2.5 font-disp font-bold text-[12px] tracking-[0.16em] transition-all ${side === 'SHORT' ? 'border-down/70 bg-down/12 text-down shadow-[0_0_14px_rgba(244,88,107,0.15)]' : 'border-line text-faint hover:border-down/40'}`}>
                  ▼ SELL
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-4">
                <KV k="Entry (mkt)" v={num(sym.price, sym.dp)} />
                <KV k="ATR(14)" v={num(sym.atr, sym.dp)} />
                <KV k="Stop (1.5×ATR)" v={num(side === 'LONG' ? sym.price - slDist : sym.price + slDist, sym.dp)} />
                <KV k="TP1 · TP3" v={`${num(side === 'LONG' ? sym.price + slDist : sym.price - slDist, 1)} · ${num(side === 'LONG' ? sym.price + 3.2 * slDist : sym.price - 3.2 * slDist, 1)}`} />
                <KV k="Risk / trade" v={sgnMoney(risk).replace('+', '')} />
                <KV k="Implied RR" v="3.2R max" />
              </div>
              <Btn tone={side === 'LONG' ? 'ok' : 'danger'} sm={false} className="w-full"
                disabled={s.riskLocked || s.open.length >= s.settings.maxOpen}
                onClick={() => d({ type: 'MANUAL_ORDER', sym: sym.sym, dir: side })}>
                <I n="bolt" s={12} /> Send {side} {sym.sym}
              </Btn>
              {s.riskLocked && <p className="text-[10px] text-down flex items-center gap-1.5"><I n="lock" s={11} /> Blocked — risk lock active ({s.lockReason})</p>}
              {!s.riskLocked && s.open.length >= s.settings.maxOpen && <p className="text-[10px] text-warn flex items-center gap-1.5"><I n="alert" s={11} /> Max open positions reached ({s.settings.maxOpen})</p>}
            </div>
          </Panel>
        </Reveal>

        <Reveal d={150}>
          <Panel hud>
            <PHead icon="target" title="Market Internals" />
            <div className="p-3.5 grid grid-cols-2 gap-x-4">
              <KV k="Regime" v={<Badge tone={regimeTone[sym.regime]}>{sym.regime.replace('_', ' ')}</Badge>} mono={false} />
              <KV k="Confidence" v={`${Math.round(sym.regimeConf)}%`} />
              <KV k="Trend bias" v={sym.trend === 1 ? '↑ bullish' : '↓ bearish'} />
              <KV k="Spread" v={num(sym.spread, sym.dp)} />
              <KV k="Session" v={new Date().getUTCHours() >= 12 && new Date().getUTCHours() < 21 ? 'NEW YORK' : 'LONDON'} />
              <KV k="Sentiment" v={`${Math.round(s.sentiment)}`} />
            </div>
            <div className="px-3.5 pb-3">
              <div className="label !text-[8.5px] mb-1.5">MTF confluence — data-derived bias</div>
              <div className="flex gap-1.5">
                {[{ l: 'M15', k: 1 }, { l: 'H1', k: 4 }, { l: 'H4', k: 16 }].map(({ l, k }) => {
                  const past = sym.candles[Math.max(0, sym.candles.length - 1 - k)];
                  const unit = sym.atr / sym.price;
                  const ch = (sym.price - past.c) / past.c;
                  const b = ch > unit * 0.6 ? 'UP' : ch < -unit * 0.6 ? 'DN' : 'FLAT';
                  const boxCls = b === 'UP' ? 'border-up/40 bg-up/6' : b === 'DN' ? 'border-down/40 bg-down/6' : 'border-line';
                  const txtCls = b === 'UP' ? 'text-up' : b === 'DN' ? 'text-down' : 'text-faint';
                  const agree = [{ k: 1 }, { k: 4 }, { k: 16 }].filter((x) => {
                    const p = sym.candles[Math.max(0, sym.candles.length - 1 - x.k)];
                    const c = (sym.price - p.c) / p.c;
                    return (c > unit * 0.6 ? 'UP' : c < -unit * 0.6 ? 'DN' : 'FLAT') === b && b !== 'FLAT';
                  }).length;
                  return (
                    <div key={l} className={`flex-1 border rounded-[4px] py-1.5 text-center transition-colors ${boxCls}`}>
                      <div className="label !text-[8px]">{l}</div>
                      <div className={`num text-[10px] font-semibold ${txtCls}`}>{b === 'UP' ? '▲ UP' : b === 'DN' ? '▼ DN' : '— FLAT'}</div>
                      {l === 'H4' && <div className="label !text-[7px] mt-0.5">{b !== 'FLAT' ? `${agree}/3 agree` : 'no edge'}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="px-3.5 pb-3 text-[10px] text-faint leading-relaxed">{REGIME_POLICY[sym.regime]}</p>
          </Panel>
        </Reveal>

        <Reveal d={175}>
          <Panel hud>
            <PHead icon="layers" title="Order Book — L2 Depth" right={
              <Badge tone={sym.liveSym ? 'up' : 'dim'}><Dot tone={sym.liveSym ? 'up' : 'dim'} pulse={!!sym.liveSym} />{sym.liveSym ? 'LIVE DEPTH' : 'SYNTH DEPTH'}</Badge>
            } />
            <DepthBook z={sym} tick={s.t} />
          </Panel>
        </Reveal>

        <Reveal d={200}>
          <Panel hud>
            <PHead icon="pulse" title={`Signal Trace — ${sym.sym}`} />
            <div className="p-3 space-y-1.5">
              {sigs.length === 0 && <p className="text-[10.5px] text-faint">No signals on this symbol this session.</p>}
              {sigs.map((g) => (
                <div key={g.id} className="border border-line/60 rounded-[4px] px-2.5 py-2 bg-panel2/30">
                  <div className="flex items-center gap-2">
                    <Badge tone={g.verdict === 'EXECUTED' ? 'up' : 'down'}>{g.verdict}</Badge>
                    <span className="text-[10.5px] text-dim flex-1 truncate">{g.setup} <span className={g.dir === 'LONG' ? 'text-up' : 'text-down'}>{g.dir}</span></span>
                    <span className="num text-[10px] text-faint">{ago(g.time)}</span>
                  </div>
                  {g.reason && <div className="text-[9.5px] text-down/90 mt-1 num">↳ {g.reason}</div>}
                </div>
              ))}
              <div className="flex items-center gap-1.5 pt-1 text-[9px] text-faint"><Dot tone="acc" pulse /> validator streams every decision to memory</div>
            </div>
          </Panel>
        </Reveal>
      </div>
    </div>
  );
}

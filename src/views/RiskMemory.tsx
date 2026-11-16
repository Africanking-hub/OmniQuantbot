import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { ago, concentration, corrMatrix, exportCsv, money, num, sgnMoney } from '../engine/sim';
import { Badge, Bar, Btn, Dot, I, KV, PHead, Panel, Reveal, Tabs, Td, Th, Arc } from '../components/ui';
import { HeatGrid, Spark } from '../components/charts';

/* ================= RISK ================= */
export function RiskView() {
  const { s, d } = useApp();
  const limit = (s.equityBase * s.settings.dailyLossPct) / 100;
  const used = Math.max(0, -s.realizedToday);
  const exposure = s.open.reduce((a, t) => a + t.risk, 0);
  const expCap = s.equityBase * 0.03;

  const dd = useMemo(() => {
    let peak = -Infinity, cur = 0;
    for (const v of s.equityHist) { peak = Math.max(peak, v); cur = Math.min(cur, ((v - peak) / peak) * 100); }
    return Math.abs(cur);
  }, [s.equityHist]);

  const rules = [
    { k: 'Daily loss limit', v: `${s.settings.dailyLossPct}% · ${money(limit, 0)}`, cur: `used ${money(used, 0)}`, armed: used < limit, hard: true },
    { k: 'Min setup score', v: `≥ ${s.settings.minScore}`, cur: `top ${Math.round(Math.max(...s.scan.map((r) => r.score), 0))}`, armed: true, hard: true },
    { k: 'Min reward : risk', v: `≥ ${s.settings.minRR.toFixed(1)}`, cur: 'enforced at validator', armed: true, hard: true },
    { k: 'Max open positions', v: `${s.settings.maxOpen}`, cur: `${s.open.length} open`, armed: s.open.length < s.settings.maxOpen, hard: true },
    { k: 'News blackout', v: `${s.settings.newsBlackout}m pre-HIGH`, cur: s.news.some((n) => n.impact === 'HIGH' && n.mins > 0 && n.mins < s.settings.newsBlackout) ? 'window active' : 'clear', armed: true, hard: false },
    { k: 'Revenge block', v: '2 losses → pause', cur: s.cooldownLeft > 0 ? `${s.cooldownLeft} ticks left` : `${s.consLosses}/2 losses`, armed: s.cooldownLeft === 0, hard: true },
    { k: 'Chase filter', v: 'no re-entry < 3 ticks', cur: 'enforced at execution', armed: true, hard: false },
  ];

  /* size calculator */
  const [cSym, setCSym] = useState('XAUUSD');
  const [cRisk, setCRisk] = useState(s.settings.riskPct);
  const [cSl, setCSl] = useState(3.4);
  const z = s.symbols.find((x) => x.sym === cSym)!;
  const riskD = (s.equityBase * cRisk) / 100;
  const size = riskD / Math.max(0.0001, cSl);
  const tpR = 3.2;

  return (
    <div className="grid grid-cols-12 gap-3">
      <Reveal className="col-span-12 lg:col-span-5">
        <Panel hud className="h-full">
          <PHead icon="shield" title="Risk Engine — Live Gauges" right={
            <Badge tone={s.riskLocked ? 'down' : 'up'}>{s.riskLocked ? 'LOCKED' : 'ARMED'}</Badge>
          } />
          <div className="p-4 flex flex-wrap justify-around gap-2">
            <Arc v={used} max={limit} size={130} tone={used / limit > 0.7 ? 'down' : 'warn'} warnAt={0.75} label="Daily Loss Budget" sub={`${money(used, 0)} of ${money(limit, 0)}`} />
            <Arc v={exposure} max={expCap} size={130} tone="acc" label="Open Exposure" sub={`${money(exposure, 0)} / ${money(expCap, 0)}`} />
            <Arc v={s.open.length} max={s.settings.maxOpen} size={130} tone="info" label="Position Slots" sub={`${s.open.length} of ${s.settings.maxOpen}`} />
          </div>

          {/* live market data feed status */}
          <div className="px-4 pb-3">
            <div className="flex items-center justify-between mb-1.5">
              <div className="label !text-[8.5px]">Live Market Data Feed</div>
              <div className="flex items-center gap-1.5">
                <Dot tone={s.feed.status === 'LIVE' ? 'up' : s.feed.status === 'RECONNECTING' ? 'warn' : 'dim'} pulse />
                <span className={`num text-[9px] font-semibold ${s.feed.status === 'LIVE' ? 'text-up' : s.feed.status === 'RECONNECTING' ? 'text-warn' : 'text-faint'}`}>
                  {s.feed.status === 'LIVE' ? 'CONNECTED' : s.feed.status === 'RECONNECTING' ? 'RECONNECTING' : 'SIMULATED'}
                </span>
              </div>
            </div>
            <div className="border border-line/70 rounded-[4px] p-2.5 bg-panel2/30">
              <div className="grid grid-cols-2 gap-2">
                {s.symbols.filter(sym => sym.liveSym).map(sym => {
                  const change = ((sym.price - sym.dayOpen) / sym.dayOpen) * 100;
                  return (
                    <div key={sym.sym} className="flex items-center justify-between">
                      <span className="num text-[10px] text-ink font-semibold">{sym.sym}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="num text-[9px] text-dim">{num(sym.price, sym.dp)}</span>
                        <span className={`num text-[8px] ${change >= 0 ? 'text-up' : 'text-down'}`}>
                          {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
                {s.symbols.filter(sym => !sym.liveSym).slice(0, 4).map(sym => {
                  const change = ((sym.price - sym.dayOpen) / sym.dayOpen) * 100;
                  return (
                    <div key={sym.sym} className="flex items-center justify-between opacity-60">
                      <span className="num text-[10px] text-faint">{sym.sym}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="num text-[9px] text-faint">{num(sym.price, sym.dp)}</span>
                        <span className={`num text-[8px] ${change >= 0 ? 'text-up' : 'text-down'}`}>
                          {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 pt-2 border-t border-line/50">
                <div className="flex items-center justify-between">
                  <span className="num text-[8px] text-faint">Feed uptime</span>
                  <span className="num text-[8px] text-dim">{Math.floor((Date.now() - s.feed.uptimeStart) / 1000)}s</span>
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="num text-[8px] text-faint">Reconnects</span>
                  <span className="num text-[8px] text-dim">{s.feed.reconnects}</span>
                </div>
              </div>
            </div>
          </div>

          {/* real-time position P&L impact */}
          {s.open.length > 0 && (
            <div className="px-4 pb-3">
              <div className="label !text-[8.5px] mb-1.5">Live Mark-to-Market Impact</div>
              <div className="space-y-1.5">
                {s.open.map(t => {
                  const sym = s.symbols.find(x => x.sym === t.sym);
                  const priceChange = sym ? ((sym.price - t.entry) / t.entry) * 100 : 0;
                  const pnlImpact = t.uPnl + t.locked;
                  return (
                    <div key={t.id} className="flex items-center gap-2.5 border border-line/50 rounded-[4px] px-2.5 py-2 bg-panel2/20">
                      <span className="num text-[10px] text-ink font-semibold w-14">{t.sym}</span>
                      <Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge>
                      <div className="flex-1 flex items-center gap-2">
                        <span className="num text-[9px] text-faint">Price Δ</span>
                        <span className={`num text-[9px] ${priceChange >= 0 ? 'text-up' : 'text-down'}`}>
                          {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(3)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="num text-[9px] text-faint">P&L</span>
                        <span className={`num text-[10px] font-semibold ${pnlImpact >= 0 ? 'text-up' : 'text-down'}`}>
                          {sgnMoney(pnlImpact)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* burn-rate sparkline */}
          <div className="px-4 pb-3">
            <div className="label !text-[8.5px] mb-1.5">Loss budget burn rate — session</div>
            <div className="border border-line/70 rounded-[4px] p-2.5 bg-panel2/30">
              <Spark points={s.lossHist.slice(-60)} w={280} h={48} tone={s.realizedToday >= 0 ? 'up' : 'down'} />
              <div className="flex justify-between mt-1.5 num text-[9px] text-faint">
                <span>{money(Math.min(...s.lossHist.slice(-60)), 0)}</span>
                <span className={s.realizedToday >= 0 ? 'text-up' : 'text-down'}>{sgnMoney(s.realizedToday)}</span>
                <span>{money(Math.max(...s.lossHist.slice(-60)), 0)}</span>
              </div>
            </div>
          </div>

          <div className="px-4 pb-4 grid grid-cols-3 gap-3 text-center">
            <div className="border border-line/70 rounded-[4px] py-2.5">
              <div className={`num text-[16px] font-semibold ${dd > 4 ? 'text-down' : 'text-ink'}`}>{dd.toFixed(1)}%</div>
              <div className="label !text-[8px]">current drawdown</div>
            </div>
            <div className="border border-line/70 rounded-[4px] py-2.5">
              <div className={`num text-[16px] font-semibold ${s.consLosses >= 2 ? 'text-down' : 'text-ink'}`}>{s.consLosses}</div>
              <div className="label !text-[8px]">consecutive losses</div>
            </div>
            <div className="border border-line/70 rounded-[4px] py-2.5">
              <div className={`num text-[16px] font-semibold ${s.cooldownLeft > 0 ? 'text-warn' : 'text-up'}`}>{s.cooldownLeft > 0 ? `${s.cooldownLeft}t` : 'clear'}</div>
              <div className="label !text-[8px]">revenge cooldown</div>
            </div>
          </div>

          {/* exposure breakdown */}
          {s.open.length > 0 && (
            <div className="px-4 pb-3">
              <div className="label !text-[8.5px] mb-1.5">Exposure by symbol</div>
              <div className="space-y-1.5">
                {s.open.map((t) => {
                  const sym = s.symbols.find((x) => x.sym === t.sym);
                  const pct = (t.risk / expCap) * 100;
                  return (
                    <div key={t.id} className="flex items-center gap-2.5">
                      <span className="num text-[10px] text-ink w-14 font-semibold">{t.sym}</span>
                      <Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge>
                      <div className="flex-1">
                        <Bar v={pct} max={100} tone={pct > 60 ? 'down' : pct > 30 ? 'warn' : 'acc'} h={4} />
                      </div>
                      <span className="num text-[9px] text-faint w-16 text-right">{money(t.risk, 0)} ({pct.toFixed(0)}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* slot chips */}
          <div className="px-4 pb-3">
            <div className="label !text-[8.5px] mb-1.5">Position slots</div>
            <div className="flex gap-1.5">
              {Array.from({ length: s.settings.maxOpen }).map((_, i) => {
                const t = s.open[i];
                return (
                  <div key={i} className={`flex-1 border rounded-[4px] px-2.5 py-2 text-center ${t ? 'border-acc/50 bg-acc/8' : 'border-line/70 bg-panel2/30'}`}>
                    {t ? (
                      <>
                        <div className="num text-[10px] text-ink font-semibold">{t.sym}</div>
                        <div className="num text-[8px] text-faint mt-0.5">{t.strategyFullId.split('@')[0]}</div>
                      </>
                    ) : (
                      <div className="num text-[10px] text-faint">empty</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* recent results */}
          <div className="px-4 pb-3">
            <div className="label !text-[8.5px] mb-1.5">Recent results — last 10 trades</div>
            <div className="flex gap-1 flex-wrap">
              {s.closed.slice(0, 10).map((t) => (
                <div key={t.id} className={`w-6 h-6 rounded-[3px] flex items-center justify-center num text-[9px] font-semibold ${t.pnl && t.pnl >= 0 ? 'bg-up/20 text-up border border-up/40' : 'bg-down/20 text-down border border-down/40'}`}>
                  {t.pnl && t.pnl >= 0 ? '✓' : '✗'}
                </div>
              ))}
              {s.closed.length < 10 && Array.from({ length: 10 - s.closed.length }).map((_, i) => (
                <div key={`empty-${i}`} className="w-6 h-6 rounded-[3px] border border-line/40 bg-panel2/20" />
              ))}
            </div>
          </div>

          <div className={`mx-4 mb-4 border rounded-[4px] px-3.5 py-3 flex items-center gap-3 ${s.riskLocked ? 'border-down/50 bg-down/6' : 'border-line/70 bg-panel2/40'}`}>
            <span className={s.riskLocked ? 'text-down' : 'text-up'}><I n={s.riskLocked ? 'lock' : 'unlock'} s={18} /></span>
            <div className="flex-1">
              <div className="font-disp text-[12px] font-semibold tracking-wider">{s.riskLocked ? `RISK LOCK — ${s.lockReason}` : 'Trading enabled'}</div>
              <div className="text-[10px] text-faint num">{s.riskLocked ? 'all new entries blocked at validator & ticket' : 'hard rules monitored every tick'}</div>
            </div>
            <Btn tone={s.riskLocked ? 'ok' : 'danger'} onClick={() => d({ type: 'SET_LOCK', on: !s.riskLocked })}>
              {s.riskLocked ? 'Release' : 'Engage'}
            </Btn>
          </div>
        </Panel>
      </Reveal>

      <Reveal className="col-span-12 lg:col-span-4" d={70}>
        <Panel hud className="h-full">
          <PHead icon="gate" title="Hard Rules — Gate State" />
          <div className="p-3 space-y-1.5">
            {rules.map((r) => (
              <div key={r.k} className={`border rounded-[4px] px-3 py-2.5 ${r.armed ? 'border-line/70 bg-panel2/30' : 'border-warn/40 bg-warn/5'}`}>
                <div className="flex items-center gap-2">
                  <span className={r.armed ? 'text-up' : 'text-warn'}><I n={r.armed ? 'check' : 'alert'} s={12} /></span>
                  <span className="text-[11px] text-ink flex-1">{r.k} {r.hard && <span className="label !text-[7.5px] !text-down/80">HARD</span>}</span>
                  <span className="num text-[10px] text-faint">{r.cur}</span>
                </div>
                <div className="num text-[9px] text-faint mt-0.5 pl-5">rule: {r.v}</div>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>

      <Reveal className="col-span-12 lg:col-span-3" d={120}>
        <div className="space-y-3">
          <Panel hud>
            <PHead icon="target" title="Position Size Calculator" />
            <div className="p-3.5 space-y-3">
              <div>
                <div className="label mb-1">Symbol</div>
                <select value={cSym} onChange={(e) => setCSym(e.target.value)} className="w-full bg-bg1 border border-line rounded-[4px] px-2.5 py-1.5 text-[11.5px]">
                  {s.symbols.map((x) => <option key={x.sym} value={x.sym}>{x.sym}</option>)}
                </select>
              </div>
              <div>
                <div className="flex justify-between mb-1"><span className="label !text-[9px]">Risk per trade</span><span className="num text-[10px] text-acc">{cRisk.toFixed(2)}%</span></div>
                <input type="range" min={0.1} max={2} step={0.05} value={cRisk} onChange={(e) => setCRisk(+e.target.value)}
                  className="w-full" style={{ ['--fill' as never]: `${((cRisk - 0.1) / 1.9) * 100}%` }} />
              </div>
              <div>
                <div className="flex justify-between mb-1"><span className="label !text-[9px]">Stop distance</span><span className="num text-[10px] text-acc">{num(cSl, 2)} {cSym === 'EURUSD' ? 'pips×10' : 'pts'}</span></div>
                <input type="range" min={0.5} max={12} step={0.1} value={cSl} onChange={(e) => setCSl(+e.target.value)}
                  className="w-full" style={{ ['--fill' as never]: `${((cSl - 0.5) / 11.5) * 100}%` }} />
              </div>
              <div className="border-t border-line/60 pt-2.5">
                <KV k="Capital at risk" v={<span className="text-acc font-semibold">{money(riskD)}</span>} />
                <KV k="Position size" v={`${num(size, 2)} units`} />
                <KV k="TP3 target" v={sgnMoney(riskD * tpR)} />
                <KV k="ATR(14) ref" v={num(z.atr, z.dp)} />
              </div>
            </div>
          </Panel>
          <Panel hud>
            <PHead icon="pulse" title="Equity / Drawdown" />
            <div className="p-3">
              <Spark points={s.equityHist.slice(-80)} w={230} h={54} tone="auto" />
              <div className="flex justify-between mt-1.5 num text-[9px] text-faint">
                <span>{money(Math.min(...s.equityHist.slice(-80)), 0)}</span>
                <span>{money(Math.max(...s.equityHist.slice(-80)), 0)}</span>
              </div>
            </div>
          </Panel>
        </div>
      </Reveal>

      {/* correlation & concentration */}
      <Reveal className="col-span-12" d={150}>
        <Panel hud>
          <PHead icon="layers" title="Correlation Matrix — Rolling 60-Tick Log Returns" right={<Badge tone="acc">pearson · recomputed live</Badge>} />
          <div className="p-4 grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 overflow-x-auto">
              <HeatGrid grid={corrMatrix(s)} xLabels={s.symbols.map((z) => z.sym.slice(0, 4))} yLabels={s.symbols.map((z) => z.sym.slice(0, 4))} />
              <p className="text-[9.5px] text-faint mt-2.5">Correlated positions double-count the same risk. The matrix recomputes every tick from per-symbol return streams.</p>
            </div>
            <div className="lg:col-span-2 space-y-2.5">
              {(() => {
                const conc = concentration(s);
                const rawExp = s.open.reduce((a, t) => a + t.risk, 0);
                const effExp = rawExp * conc.factor;
                return (
                  <>
                    <div className="border border-line/70 rounded-[4px] px-3.5 py-3 bg-panel2/30">
                      <div className="flex justify-between items-baseline">
                        <span className="label !text-[9px]">Overlap factor (open book)</span>
                        <span className={`num text-[17px] font-semibold ${conc.factor > 1.5 ? 'text-down' : conc.factor > 1.2 ? 'text-warn' : 'text-up'}`}>×{conc.factor.toFixed(2)}</span>
                      </div>
                      <Bar v={Math.min(2, conc.factor)} max={2} tone={conc.factor > 1.5 ? 'down' : conc.factor > 1.2 ? 'warn' : 'up'} h={5} className="mt-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="border border-line/70 rounded-[4px] px-3 py-2.5">
                        <div className="label !text-[8.5px]">Raw exposure</div>
                        <div className="num text-[14px] text-ink">{money(rawExp, 0)}</div>
                      </div>
                      <div className="border border-line/70 rounded-[4px] px-3 py-2.5">
                        <div className="label !text-[8.5px]">Effective exposure</div>
                        <div className="num text-[14px] text-acc">{money(effExp, 0)}</div>
                      </div>
                    </div>
                    <div className="border border-line/70 rounded-[4px] px-3.5 py-2.5">
                      <div className="label !text-[8.5px] mb-1">Highest pair correlation</div>
                      {conc.worst ? (
                        <div className="flex items-center justify-between">
                          <span className="num text-[12px] text-ink">{conc.worst}</span>
                          <Badge tone={conc.worstV >= 0.7 ? 'down' : 'warn'}>{conc.worstV >= 0 ? '+' : ''}{conc.worstV.toFixed(2)}</Badge>
                        </div>
                      ) : <span className="num text-[11px] text-faint">fewer than 2 positions open</span>}
                    </div>
                    <p className="text-[9.5px] text-faint leading-relaxed flex gap-2">
                      <I n="info" s={11} c="shrink-0 mt-0.5 text-info" />
                      Opening a trade on a symbol with |corr| ≥ 0.70 to the open book logs a CONCENTRATION warning in the RISK audit trail.
                    </p>
                  </>
                );
              })()}
            </div>
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}

/* ================= MEMORY ================= */
export function MemoryView() {
  const { s, d } = useApp();
  const [tab, setTab] = useState('db');
  const [fSym, setFSym] = useState('ALL');
  const [fStrat, setFStrat] = useState('ALL');
  const [fRes, setFRes] = useState('ALL');
  const [fTags, setFTags] = useState<string[]>([]);

  const strats = useMemo(() => [...new Set(s.closed.map((t) => t.stratId))], [s.closed]);
  const allTags = useMemo(() => [...new Set(s.closed.flatMap((t) => t.tags))].slice(0, 12), [s.closed]);

  const filtered = s.closed.filter((t) =>
    (fSym === 'ALL' || t.sym === fSym) &&
    (fStrat === 'ALL' || t.stratId === fStrat) &&
    (fRes === 'ALL' || (fRes === 'WIN' ? (t.pnl ?? 0) >= 0 : (t.pnl ?? 0) < 0)) &&
    (fTags.length === 0 || fTags.every((tag) => t.tags.includes(tag)))
  );
  const totPnl = filtered.reduce((a, t) => a + (t.pnl ?? 0), 0);
  const avgR = filtered.length ? filtered.reduce((a, t) => a + (t.r ?? 0), 0) / filtered.length : 0;
  const wr = filtered.length ? (filtered.filter((t) => (t.pnl ?? 0) >= 0).length / filtered.length) * 100 : 0;

  const doExport = () => {
    const blob = new Blob([exportCsv(s)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'jarvis-omega-trades.csv'; a.click();
    URL.revokeObjectURL(url);
    d({ type: 'TOAST', toast: { id: Math.random().toString(36), level: 'ok', text: `Exported ${s.closed.length} closed trades to CSV` } });
  };

  return (
    <div className="space-y-3">
      <Reveal>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Tabs val={tab} onChange={setTab} items={[
            { k: 'db', label: `Trade DB · ${s.closed.length}` },
            { k: 'work', label: `Working · ${s.memory.length}` },
            { k: 'proc', label: `Procedural · ${s.rules.length}` },
          ]} />
          {tab === 'db' && <Btn onClick={doExport}><I n="download" s={11} /> Export CSV</Btn>}
        </div>
      </Reveal>

      {tab === 'work' && (
        <Reveal d={60}>
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
            {s.memory.map((m) => (
              <Panel key={m.id} hud className="p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <Badge tone={m.kind === 'RISK' ? 'down' : m.kind === 'NEWS' ? 'warn' : 'acc'}>{m.kind}</Badge>
                  <span className="num text-[9px] text-faint">{ago(m.time)}</span>
                </div>
                <p className="text-[11px] text-dim leading-relaxed min-h-[48px]">{m.text}</p>
                <div className="mt-2"><Bar v={m.ttl} max={m.max} tone="info" h={3} /><div className="label !text-[8px] mt-1">decay · {Math.round(m.ttl)} ticks left</div></div>
              </Panel>
            ))}
            {s.memory.length === 0 && <p className="text-[11px] text-faint">Working memory empty — items decay automatically.</p>}
          </div>
        </Reveal>
      )}

      {tab === 'proc' && (
        <Reveal d={60}>
          <div className="grid md:grid-cols-2 gap-3">
            {s.rules.map((r) => (
              <Panel key={r.id} hud className={`p-3.5 ${r.status === 'PROPOSED' ? (s.settings.autoApproveLearning ? 'border-up/40' : 'border-warn/40') : ''}`}>
                <div className="flex items-center justify-between mb-2">
                  <Badge tone={r.status === 'ACTIVE' ? 'up' : r.status === 'PROPOSED' ? (s.settings.autoApproveLearning ? 'up' : 'warn') : 'dim'}>
                    {r.status === 'PROPOSED' && <Dot tone={s.settings.autoApproveLearning ? 'up' : 'warn'} pulse />}{r.status}
                  </Badge>
                  <Badge tone="info">{r.scope}</Badge>
                </div>
                <p className="text-[11.5px] text-dim leading-relaxed">{r.text}</p>
                <div className="num text-[9px] text-faint mt-2">
                  {ago(r.time)} ago{r.from ? ` · source ${r.from}` : ''}
                  {r.status === 'PROPOSED' && s.settings.autoApproveLearning && (
                    <span className="text-up"> · auto-writes in {Math.max(0, 6 - (s.t - (r.propTick ?? s.t)))}t</span>
                  )}
                </div>
                {r.status === 'PROPOSED' && (
                  <div className="mt-2.5 flex gap-2">
                    <Btn tone="ok" className="flex-1" onClick={() => d({ type: 'APPROVE_RULE', id: r.id })}><I n="check" s={10} /> Write now</Btn>
                    <Btn tone="danger" className="flex-1" onClick={() => d({ type: 'REJECT_RULE', id: r.id })}><I n="x" s={10} /> Archive</Btn>
                  </div>
                )}
              </Panel>
            ))}
          </div>
        </Reveal>
      )}

      {tab === 'db' && (
        <Reveal d={60}>
          <Panel hud>
            <div className="p-3 border-b border-line/60 flex flex-wrap items-center gap-2">
              <select value={fSym} onChange={(e) => setFSym(e.target.value)} className="bg-bg1 border border-line rounded-[4px] px-2 py-1.5 text-[11px]">
                <option value="ALL">All symbols</option>
                {s.symbols.map((x) => <option key={x.sym} value={x.sym}>{x.sym}</option>)}
              </select>
              <select value={fStrat} onChange={(e) => setFStrat(e.target.value)} className="bg-bg1 border border-line rounded-[4px] px-2 py-1.5 text-[11px]">
                <option value="ALL">All strategies</option>
                {strats.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
              <select value={fRes} onChange={(e) => setFRes(e.target.value)} className="bg-bg1 border border-line rounded-[4px] px-2 py-1.5 text-[11px]">
                <option value="ALL">Winners + losers</option><option value="WIN">Winners</option><option value="LOSS">Losers</option>
              </select>
              <div className="flex gap-1 flex-wrap">
                {allTags.map((t) => (
                  <button key={t} onClick={() => setFTags((cur) => cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t])}
                    className={`num text-[9px] px-1.5 py-1 rounded-[3px] border transition-colors ${fTags.includes(t) ? 'border-acc/60 text-acc bg-acc/8' : 'border-line text-faint hover:text-dim'}`}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-4 num text-[10.5px]">
                <span className="text-faint">n=<span className="text-ink">{filtered.length}</span></span>
                <span className="text-faint">avg R <span className={avgR >= 0 ? 'text-up' : 'text-down'}>{avgR >= 0 ? '+' : ''}{avgR.toFixed(2)}</span></span>
                <span className="text-faint">win <span className="text-ink">{wr.toFixed(0)}%</span></span>
                <span className="text-faint">net <span className={totPnl >= 0 ? 'text-up' : 'text-down'}>{sgnMoney(totPnl)}</span></span>
              </div>
            </div>
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-panel z-10"><tr className="border-b border-line/70 text-faint">
                  <Th>Closed</Th><Th>Symbol</Th><Th>Dir</Th><Th>Strategy</Th><Th>Rotation</Th><Th right>R</Th><Th right>P&L</Th><Th>Tags</Th>
                </tr></thead>
                <tbody>
                  {filtered.map((t) => (
                    <tr key={t.id} className="border-b border-line/40 hover:bg-panel2/50 transition-colors">
                      <Td className="num text-faint !text-[10px]">{ago(t.closeTime ?? t.time)}</Td>
                      <Td className="font-disp font-semibold tracking-wider">{t.sym}</Td>
                      <Td><Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge></Td>
                      <Td className="text-dim">{t.strategyFullId}</Td>
                      <Td className="num text-[9.5px] text-faint">{t.rotationId ?? '—'}</Td>
                      <Td right className={(t.r ?? 0) >= 0 ? 'text-up' : 'text-down'}>{(t.r ?? 0) >= 0 ? '+' : ''}{(t.r ?? 0).toFixed(2)}</Td>
                      <Td right className={`font-semibold ${(t.pnl ?? 0) >= 0 ? 'text-up' : 'text-down'}`}>{sgnMoney(t.pnl ?? 0)}</Td>
                      <Td>
                        <span className="flex gap-1 flex-wrap">{t.tags.slice(0, 3).map((tag) => <span key={tag} className="num text-[8.5px] px-1.5 py-0.5 rounded-[3px] bg-panel2 border border-line text-faint">{tag}</span>)}</span>
                      </Td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><Td className="py-8 text-center text-faint" >No trades match the current filters.</Td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </Reveal>
      )}
    </div>
  );
}

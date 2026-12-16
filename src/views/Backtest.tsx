import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import { hm, money, num, sgnMoney } from '../engine/sim';
import { Badge, Bar, Btn, I, KV, PHead, Panel, Reveal, Td, Th } from '../components/ui';
import { Equity, HeatGrid, Histo, MonthStrip, Spark } from '../components/charts';

interface Report {
  id: string; stratId: string; time: number;
  m: { pf: number; expR: number; sharpe: number; wr: number; maxDD: number; trades: number; oosDeg: number; wfStab: number; profit: number };
  equity: number[]; monthly: number[]; mc: number[];
  wf: { w: string; ins: number; oos: number }[];
  sens: number[][];
}

const STAGES = ['Loading history', 'In-sample pass', 'Walk-forward splits', 'Out-of-sample', 'Monte Carlo ×2000', 'Sensitivity grid'];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export default function Backtest() {
  const { s, d } = useApp();
  const selectable = s.strategies.filter((x) => x.status !== 'RETIRED');
  const [stratId, setStratId] = useState(selectable[0]?.id ?? 'london-breakout');
  const [flags, setFlags] = useState({ wf: true, oos: true, mc: true, sens: true });
  const [prog, setProg] = useState(-1);
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<Report[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const run = () => {
    if (prog >= 0) return;
    setProg(0);
    timer.current = setInterval(() => {
      setProg((p) => {
        const next = p + rnd(3, 9);
        if (next >= 100) {
          if (timer.current) clearInterval(timer.current);
          const st = s.strategies.find((x) => x.id === stratId)!;
          const rep = buildReport(st.id, st.m.pf, st.m.expR, st.m.sharpe, st.m.wr, st.m.maxDD, st.m.trades, st.m.oosDeg, st.m.wfStab);
          setReport(rep);
          setHistory((h) => [rep, ...h].slice(0, 5));
          d({ type: 'TOAST', toast: { id: Math.random().toString(36), level: 'ok', text: `Backtest complete — ${st.id} (OOS ${rep.m.oosDeg}%)` } });
          return -1;
        }
        return next;
      });
    }, 90);
  };

  const st = s.strategies.find((x) => x.id === stratId);
  const stageIdx = Math.min(STAGES.length - 1, Math.floor((Math.max(prog, 0) / 100) * STAGES.length));

  return (
    <div className="grid grid-cols-12 gap-3">
      {/* config */}
      <Reveal className="col-span-12 lg:col-span-4 xl:col-span-3">
        <div className="space-y-3">
          <Panel corners hud>
            <PHead icon="flask" title="Backtest Lab — Configuration" />
            <div className="p-3.5 space-y-3">
              <div>
                <div className="label mb-1.5">Strategy</div>
                <select value={stratId} onChange={(e) => setStratId(e.target.value)}
                  className="w-full bg-bg1 border border-line rounded-[4px] px-2.5 py-2 text-[12px]">
                  {selectable.map((x) => <option key={x.id} value={x.id}>{x.name} @v{x.version} ({x.status})</option>)}
                </select>
              </div>
              {st && (
                <div className="border border-line/70 rounded-[4px] p-2.5 bg-panel2/30">
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="label !text-[8.5px]">live shadow / paper equity</span>
                    <span className="num text-[9px] text-faint">{st.id}@v{st.version} · {st.status}</span>
                  </div>
                  <Spark points={st.equityCurve.slice(-90)} w={212} h={46} tone="auto" />
                  <div className="flex justify-between mt-1 num text-[9px]">
                    <span className="text-faint">drifts with live performance</span>
                    <span className={st.equityCurve[st.equityCurve.length - 1] >= 25000 ? 'text-up' : 'text-down'}>
                      {sgnMoney(st.equityCurve[st.equityCurve.length - 1] - 25000)} vs start
                    </span>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                {([['wf', 'Walk-forward (6 splits)'], ['oos', 'Out-of-sample holdout'], ['mc', 'Monte Carlo ×2000'], ['sens', 'Sensitivity grid (SL×TP)']] as const).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2.5 cursor-pointer group">
                    <button type="button" onClick={() => setFlags((f) => ({ ...f, [k]: !f[k] }))}
                      className={`w-4 h-4 rounded-[3px] border flex items-center justify-center transition-colors ${flags[k] ? 'bg-acc/20 border-acc text-acc' : 'border-line2 text-transparent group-hover:border-faint'}`}>
                      <I n="check" s={10} />
                    </button>
                    <span className={`text-[11px] ${flags[k] ? 'text-dim' : 'text-faint'}`}>{l}</span>
                  </label>
                ))}
              </div>
              <div className="border-t border-line/60 pt-2.5 space-y-0.5">
                <KV k="Spread model" v={`${st ? num(st.risk === 'AGGRO' ? 1.4 : 0.8, 1) : '1.0'}× avg`} />
                <KV k="Commission" v="$3.50 / side" />
                <KV k="Slippage" v="0.4× ATR shock" />
                <KV k="Data window" v="24 months M15" />
              </div>
              <Btn tone="acc" sm={false} className="w-full" onClick={run} disabled={prog >= 0}>
                <I n={prog >= 0 ? 'refresh' : 'play'} s={12} /> {prog >= 0 ? 'Running…' : 'Run Backtest'}
              </Btn>
              {prog >= 0 && (
                <div>
                  <div className="flex justify-between mb-1"><span className="label !text-[9px] text-acc">{STAGES[stageIdx]}</span><span className="num text-[10px] text-faint">{Math.min(99, Math.round(prog))}%</span></div>
                  <div className="h-[7px] rounded-full bg-line/60 overflow-hidden">
                    <div className="h-full bar-live rounded-full bg-acc/80 transition-all duration-150" style={{ width: `${prog}%` }} />
                  </div>
                </div>
              )}
            </div>
          </Panel>
          {history.length > 0 && (
            <Panel hud>
              <PHead icon="db" title="Recent Reports" />
              <div className="p-2.5 space-y-1.5">
                {history.map((r) => (
                  <button key={r.id} onClick={() => setReport(r)}
                    className={`w-full text-left border rounded-[4px] px-2.5 py-2 transition-colors ${report?.id === r.id ? 'border-acc/60 bg-acc/6' : 'border-line/70 hover:border-line2'}`}>
                    <div className="flex justify-between"><span className="text-[11px] text-ink">{r.stratId}</span><span className="num text-[9px] text-faint">{hm(r.time)}</span></div>
                    <div className="num text-[9.5px] text-faint">PF {r.m.pf.toFixed(2)} · exp {r.m.expR.toFixed(2)}R · OOS −{r.m.oosDeg}%</div>
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </Reveal>

      {/* results */}
      <div className="col-span-12 lg:col-span-8 xl:col-span-9 space-y-3">
        {!report ? (
          <Reveal d={60}>
            <Panel hud className="min-h-[420px] flex flex-col items-center justify-center text-center p-8">
              <div className="w-20 h-20 rounded-full border border-line2 flex items-center justify-center mb-4 relative overflow-hidden">
                <I n="flask" s={30} c="text-faint" />
                {prog >= 0 && <div className="absolute inset-0 bg-acc/10 radar-sweep" style={{ background: 'conic-gradient(rgba(79,217,232,.25), transparent 70%)' }} />}
              </div>
              <div className="font-disp text-[15px] tracking-[0.14em] text-dim">{prog >= 0 ? STAGES[stageIdx].toUpperCase() : 'NO REPORT LOADED'}</div>
              <p className="text-[11.5px] text-faint mt-2 max-w-md leading-relaxed">
                {prog >= 0 ? 'Resampling trades with cost model, walk-forward splits and Monte Carlo permutations…' : 'Configure a strategy on the left and run the lab. Results include walk-forward stability, OOS degradation, Monte Carlo distribution and parameter sensitivity.'}
              </p>
            </Panel>
          </Reveal>
        ) : (
          <>
            <Reveal>
              <Panel corners hud>
                <PHead icon="flask" title={`Report — ${report.stratId} · ${hm(report.time)} UTC`} right={<Badge tone={report.m.oosDeg <= 15 ? 'up' : 'warn'}>OOS −{report.m.oosDeg}%</Badge>} />
                <div className="p-4 grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-3">
                  {([
                    ['Profit Factor', report.m.pf.toFixed(2), report.m.pf >= 1.6 ? 'up' : 'warn'],
                    ['Expectancy', `${report.m.expR.toFixed(2)}R`, report.m.expR >= 0.4 ? 'up' : 'warn'],
                    ['Sharpe', report.m.sharpe.toFixed(2), 'ink'],
                    ['Win Rate', `${report.m.wr.toFixed(0)}%`, 'ink'],
                    ['Max DD', `−${report.m.maxDD.toFixed(1)}%`, report.m.maxDD > 18 ? 'down' : 'ink'],
                    ['Trades', `${report.m.trades}`, 'ink'],
                    ['Net P&L', money(report.m.profit, 0), report.m.profit >= 0 ? 'up' : 'down'],
                    ['WF Stability', report.m.wfStab.toFixed(2), report.m.wfStab >= 0.7 ? 'up' : 'warn'],
                    ['OOS Δ', `−${report.m.oosDeg}%`, report.m.oosDeg <= 15 ? 'up' : 'down'],
                  ] as const).map(([k, v, tone]) => (
                    <div key={k}>
                      <div className="label !text-[8.5px] mb-1">{k}</div>
                      <div className={`num text-[17px] font-semibold text-${tone}`}>{v}</div>
                    </div>
                  ))}
                </div>
                <div className="px-3 pb-2"><Equity points={report.equity} h={110} /></div>
              </Panel>
            </Reveal>

            <div className="grid md:grid-cols-2 gap-3">
              <Reveal d={60}>
                <Panel hud className="h-full">
                  <PHead icon="layers" title="Walk-Forward Windows" right={<Badge tone={report.m.wfStab >= 0.7 ? 'up' : 'warn'}>stability {report.m.wfStab.toFixed(2)}</Badge>} />
                  <div className="p-3">
                    <table className="w-full">
                      <thead><tr className="border-b border-line/70"><Th>Window</Th><Th right>In-Sample R</Th><Th right>OOS R</Th><Th right>Decay</Th><Th>Verdict</Th></tr></thead>
                      <tbody>
                        {report.wf.map((w) => {
                          const decay = ((w.ins - w.oos) / Math.max(0.01, Math.abs(w.ins))) * 100;
                          return (
                            <tr key={w.w} className="border-b border-line/40">
                              <Td className="font-disp tracking-wider">{w.w}</Td>
                              <Td right className={w.ins >= 0 ? 'text-up' : 'text-down'}>{w.ins >= 0 ? '+' : ''}{w.ins.toFixed(2)}</Td>
                              <Td right className={w.oos >= 0 ? 'text-up' : 'text-down'}>{w.oos >= 0 ? '+' : ''}{w.oos.toFixed(2)}</Td>
                              <Td right className={decay > 40 ? 'text-down' : 'text-dim'}>{decay.toFixed(0)}%</Td>
                              <Td><Badge tone={w.oos > 0 && decay < 45 ? 'up' : 'down'}>{w.oos > 0 && decay < 45 ? 'HOLDS' : 'FAILS'}</Badge></Td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              </Reveal>

              <Reveal d={100}>
                <Panel hud className="h-full">
                  <PHead icon="pulse" title="Monte Carlo — 2000 Permutations" />
                  <div className="p-4">
                    <Histo bars={report.mc} h={120} />
                    <div className="flex justify-between mt-2 num text-[9.5px] text-faint">
                      <span>5th %ile</span><span className="text-acc">median expectancy</span><span>95th %ile</span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                      <div><div className="num text-[15px] text-down">{money(report.m.profit * 0.42, 0)}</div><div className="label !text-[8px]">p5 equity</div></div>
                      <div><div className="num text-[15px] text-acc">{money(report.m.profit, 0)}</div><div className="label !text-[8px]">median</div></div>
                      <div><div className="num text-[15px] text-up">{money(report.m.profit * 1.7, 0)}</div><div className="label !text-[8px]">p95 equity</div></div>
                    </div>
                  </div>
                </Panel>
              </Reveal>

              <Reveal d={120}>
                <Panel hud>
                  <PHead icon="target" title="Sensitivity — Stop × Target Multipliers" />
                  <div className="p-4">
                    <HeatGrid grid={report.sens} xLabels={['0.8×', '1.0×', '1.2×', '1.4×', '1.6×']} yLabels={['TP 3.6×', 'TP 2.8×', 'TP 2.0×', 'TP 1.4×']} />
                    <p className="text-[9.5px] text-faint mt-2.5">Expectancy (R) per cell. A broad plateau — not a single spike — means the edge is parameter-robust.</p>
                  </div>
                </Panel>
              </Reveal>

              <Reveal d={140}>
                <Panel hud>
                  <PHead icon="book" title="Monthly Returns — Last 12 Months" />
                  <div className="p-4">
                    <MonthStrip vals={report.monthly} />
                    <div className="mt-3 flex items-center gap-2">
                      <Bar v={report.monthly.filter((m) => m > 0).length} max={12} tone="up" h={5} className="flex-1" />
                      <span className="num text-[10px] text-faint">{report.monthly.filter((m) => m > 0).length}/12 green months</span>
                    </div>
                  </div>
                </Panel>
              </Reveal>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function buildReport(stratId: string, pf: number, expR: number, sharpe: number, wr: number, maxDD: number, trades: number, oosDeg: number, wfStab: number): Report {
  const n = Math.round(trades * rnd(0.85, 1.05));
  let eq = 25000;
  const equity: number[] = [];
  for (let i = 0; i < 200; i++) { eq += rnd(-1, 1) * 130 + expR * 14; equity.push(+eq.toFixed(0)); }
  const profit = eq - 25000;
  const monthly = Array.from({ length: 12 }, () => +(rnd(-3, 3) + sharpe * 1.4 + rnd(-1, 1)).toFixed(1));
  const mc = Array.from({ length: 24 }, (_, i) => {
    const x = (i - 11.5) / 6;
    return Math.max(2, Math.round(220 * Math.exp(-x * x) + rnd(-14, 14)));
  });
  const wf = Array.from({ length: 6 }, (_, i) => {
    const ins = +(expR * rnd(0.8, 1.3)).toFixed(2);
    const oos = +(ins * rnd(0.45, 0.95)).toFixed(2);
    return { w: `W${i + 1}`, ins, oos };
  });
  const sens = Array.from({ length: 4 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => {
      const d = Math.abs(r - 1.2) * 0.28 + Math.abs(c - 2.2) * 0.22;
      return +(expR * (1 - d) + rnd(-0.08, 0.08)).toFixed(2);
    }));
  return {
    id: `bt-${Math.random().toString(36).slice(2, 8)}`, stratId, time: Date.now(),
    m: { pf: +pf.toFixed(2), expR: +expR.toFixed(2), sharpe: +sharpe.toFixed(2), wr: +wr.toFixed(1), maxDD: +maxDD.toFixed(1), trades: n, oosDeg: +oosDeg.toFixed(0), wfStab: +wfStab.toFixed(2), profit: +profit.toFixed(0) },
    equity, monthly, mc, wf, sens,
  };
}

import { useApp } from '../store';
import { ago, num } from '../engine/sim';
import type { Regime } from '../engine/types';
import { Badge, Bar, Btn, Dot, I, PHead, Panel, Reveal, Td, Th } from '../components/ui';
import { Arc } from '../components/ui';

const regimeTone: Record<Regime, string> = { TRENDING: 'acc', RANGING: 'info', EXPANSION: 'warn', HIGH_VOL: 'down', UNCLEAR: 'dim' };

/* ================= SCANNER ================= */
export function ScannerView() {
  const { s, d } = useApp();
  const rows = [...s.scan].sort((a, b) => b.score - a.score);
  const armed = rows.filter((r) => r.status === 'ARMED' || r.status === 'TRIGGERED').length;

  return (
    <div className="space-y-3">
      <Reveal>
        <Panel corners hud>
          <PHead icon="radar" title="Market Scanner — 24/7 Opportunity Sweep" right={
            <div className="flex items-center gap-2.5">
              <span className="num text-[10px] text-faint">{armed} armed · gate ≥ {s.settings.minScore}</span>
              <Btn tone="acc" onClick={() => d({ type: 'FORCE_SCAN' })}><I n="refresh" s={11} /> Force Sweep</Btn>
            </div>
          } />
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-line/70 text-faint">
                <Th>Symbol</Th><Th>Setup</Th><Th>Dir</Th><Th>Regime Fit</Th><Th className="w-52">Setup Score</Th><Th>RR</Th><Th>News</Th><Th>Status</Th><Th className="text-right">Age</Th>
              </tr></thead>
              <tbody>
                {rows.map((r) => {
                  const z = s.symbols.find((x) => x.sym === r.sym);
                  const over = r.score >= s.settings.minScore;
                  return (
                    <tr key={r.id} onClick={() => d({ type: 'NAV', view: 'terminal', sym: r.sym })}
                      className={`border-b border-line/40 cursor-pointer transition-colors hover:bg-acc/4 ${r.status === 'TRIGGERED' ? 'bg-up/4' : ''}`}>
                      <Td className="font-disp font-semibold tracking-wider">{r.sym}<span className="block text-[8.5px] text-faint label !text-[8px]">{z?.cls}</span></Td>
                      <Td className="text-dim">{r.setup}</Td>
                      <Td><Badge tone={r.dir === 'LONG' ? 'up' : 'down'}>{r.dir}</Badge></Td>
                      <Td>
                        <span className="flex items-center gap-1.5">
                          <Badge tone={regimeTone[r.regime]}>{r.regime.replace('_', ' ')}</Badge>
                          {r.fit ? <span className="text-up"><I n="check" s={11} /></span> : <span className="text-down"><I n="x" s={11} /></span>}
                        </span>
                      </Td>
                      <Td>
                        <span className="flex items-center gap-2">
                          <Bar v={r.score} max={100} tone={over ? 'up' : r.score >= s.settings.minScore - 8 ? 'warn' : 'dim'} h={5} className="flex-1" />
                          <span className={`num text-[11px] w-7 text-right font-semibold ${over ? 'text-up' : 'text-dim'}`}>{Math.round(r.score)}</span>
                        </span>
                      </Td>
                      <Td className={r.rr >= s.settings.minRR ? 'text-up' : 'text-down'}>{r.rr.toFixed(1)}</Td>
                      <Td><Badge tone={r.newsRisk === 'HIGH' ? 'down' : r.newsRisk === 'ELEV' ? 'warn' : 'dim'}>{r.newsRisk}</Badge></Td>
                      <Td>
                        <Badge tone={r.status === 'TRIGGERED' ? 'up' : r.status === 'ARMED' ? 'acc' : r.status === 'SPENT' ? 'dim' : 'info'}>
                          {r.status === 'TRIGGERED' && <Dot tone="up" pulse />}{r.status}
                        </Badge>
                      </Td>
                      <Td right className="text-faint">{r.age * 1.4 > 60 ? `${Math.round(r.age * 1.4 / 60)}m` : `${Math.round(r.age * 1.4)}s`}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-2.5 text-[10px] text-faint border-t border-line/60">
            ARMED rows crossing score + 8 fire a signal into the validator. TRIGGERED rows recycle after cooldown. Click any row to open the chart.
          </p>
        </Panel>
      </Reveal>

      <Reveal d={80}>
        <Panel hud>
          <PHead icon="pulse" title="Recent Validator Decisions" />
          <div className="grid md:grid-cols-2 gap-2 p-3">
            {s.signals.slice(0, 8).map((g) => (
              <div key={g.id} className="border border-line/60 rounded-[4px] px-3 py-2 bg-panel2/30 flex items-center gap-3">
                <Badge tone={g.verdict === 'EXECUTED' ? 'up' : 'down'}>{g.verdict === 'EXECUTED' ? 'EXEC' : 'REJ'}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-ink truncate">{g.sym} · {g.setup} <span className={g.dir === 'LONG' ? 'text-up' : 'text-down'}>{g.dir}</span>
                    <span className="num text-faint text-[10px] ml-2">sc {g.score} · RR {g.rr}</span>
                  </div>
                  <div className={`text-[9.5px] num truncate ${g.reason ? 'text-down/80' : 'text-up/70'}`}>{g.reason ?? 'all gates passed → paper fill'}</div>
                </div>
                <span className="num text-[9px] text-faint shrink-0">{ago(g.time)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}

/* ================= BRAIN ================= */
type Vote = 'BUY' | 'SELL' | 'NEUTRAL';
const voteTone: Record<Vote, string> = { BUY: 'up', SELL: 'down', NEUTRAL: 'dim' };

export function BrainView() {
  const { s, d } = useApp();
  const trendUps = s.symbols.filter((z) => z.trend === 1).length;
  const slope = s.equityHist[s.equityHist.length - 1] - s.equityHist[Math.max(0, s.equityHist.length - 30)];
  const hiVol = s.symbols.filter((z) => z.regime === 'HIGH_VOL').length;
  const newsHot = s.newsImpact > 50 || s.news.some((n) => n.impact === 'HIGH' && n.mins > 0 && n.mins < s.settings.newsBlackout);

  const votes: { eng: string; vote: Vote; w: number; note: string }[] = [
    { eng: 'Price Action Intel', vote: trendUps >= 5 ? 'BUY' : trendUps <= 3 ? 'SELL' : 'NEUTRAL', w: 0.3, note: `${trendUps}/8 symbols bullish structure · BOS/CHoCH fused` },
    { eng: 'Momentum', vote: slope > 60 ? 'BUY' : slope < -60 ? 'SELL' : 'NEUTRAL', w: 0.2, note: `equity slope ${slope >= 0 ? '+' : ''}$${Math.round(slope)} / 30 ticks` },
    { eng: 'Sentiment', vote: s.sentiment > 60 ? 'BUY' : s.sentiment < 40 ? 'SELL' : 'NEUTRAL', w: 0.2, note: `fear/greed ${Math.round(s.sentiment)}` },
    { eng: 'News Sentinel', vote: newsHot ? 'NEUTRAL' : s.sentiment >= 50 ? 'BUY' : 'SELL', w: 0.15, note: newsHot ? 'high-impact inside blackout — filter engaged' : 'calendar clear' },
    { eng: 'Liquidity / Vol', vote: hiVol >= 2 ? 'SELL' : 'NEUTRAL', w: 0.15, note: `${hiVol} symbols in HIGH_VOL — sweeps likely` },
  ];
  const score = votes.reduce((a, v) => a + (v.vote === 'BUY' ? v.w : v.vote === 'SELL' ? -v.w : 0), 0);
  const verdict: Vote = score > 0.25 ? 'BUY' : score < -0.25 ? 'SELL' : 'NEUTRAL';

  const topScan = [...s.scan].sort((a, b) => b.score - a.score)[0];
  const gates = [
    { k: 'Score gate', ok: (topScan?.score ?? 0) >= s.settings.minScore, v: `top ${Math.round(topScan?.score ?? 0)}`, t: `≥ ${s.settings.minScore}` },
    { k: 'Regime allowlist', ok: topScan ? topScan.fit : false, v: topScan?.regime ?? '—', t: 'must match strategy' },
    { k: 'News filter', ok: !newsHot, v: newsHot ? 'blackout' : 'clear', t: `${s.settings.newsBlackout}m window` },
    { k: 'Risk lock', ok: !s.riskLocked, v: s.riskLocked ? s.lockReason : 'armed', t: 'daily loss < limit' },
    { k: 'Min reward', ok: (topScan?.rr ?? 0) >= s.settings.minRR, v: `RR ${(topScan?.rr ?? 0).toFixed(1)}`, t: `≥ ${s.settings.minRR.toFixed(1)}` },
  ];
  const passed = gates.filter((g) => g.ok).length;

  return (
    <div className="grid grid-cols-12 gap-3">
      <Reveal className="col-span-12 lg:col-span-5">
        <Panel hud className="h-full">
          <PHead icon="brain" title="Strategy Decision Engine — Context Snapshot" right={<Dot tone="acc" pulse />} />
          <div className="p-4">
            <div className="flex items-center justify-around">
              <Arc v={s.sentiment} max={100} size={120} tone={s.sentiment > 55 ? 'up' : s.sentiment < 40 ? 'down' : 'warn'} label="Fear / Greed" sub={s.sentiment > 55 ? 'risk-on' : s.sentiment < 40 ? 'risk-off' : 'mixed'} />
              <Arc v={s.newsImpact} max={100} size={120} tone={s.newsImpact > 50 ? 'down' : 'info'} label="News Impact" sub={s.newsImpact > 50 ? 'filter armed' : 'decaying'} />
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {s.symbols.slice(0, 5).map((z) => (
                <div key={z.sym} className="border border-line/60 rounded-[4px] px-1 py-1.5 text-center bg-panel2/30">
                  <div className="label !text-[8px] !text-dim">{z.sym.slice(0, 6)}</div>
                  <Badge tone={regimeTone[z.regime]}>{z.regime.slice(0, 4)}</Badge>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-line/70 pt-3">
              <div className="label mb-2">Sub-engine votes</div>
              <div className="space-y-2">
                {votes.map((v) => (
                  <div key={v.eng}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[11px] text-dim">{v.eng} <span className="num text-[9px] text-faint">w={v.w}</span></span>
                      <Badge tone={voteTone[v.vote]}>{v.vote}</Badge>
                    </div>
                    <Bar v={v.vote === 'BUY' ? v.w * 100 * 2.4 : v.vote === 'SELL' ? v.w * 100 * 2.4 : 4} max={100} tone={voteTone[v.vote]} h={3} />
                    <div className="text-[9px] text-faint num mt-0.5">{v.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </Reveal>

      <div className="col-span-12 lg:col-span-7 space-y-3">
        <Reveal d={70}>
          <Panel corners hud>
            <div className="p-4 flex items-center gap-5 flex-wrap">
              <div className={`w-16 h-16 rounded-full border-2 flex items-center justify-center ${verdict === 'BUY' ? 'border-up/70 shadow-[0_0_24px_rgba(62,213,152,0.25)]' : verdict === 'SELL' ? 'border-down/70 shadow-[0_0_24px_rgba(244,88,107,0.25)]' : 'border-line2'}`}>
                <span className={`font-disp font-bold text-[15px] ${verdict === 'BUY' ? 'text-up' : verdict === 'SELL' ? 'text-down' : 'text-faint'}`}>{verdict === 'NEUTRAL' ? 'WAIT' : verdict}</span>
              </div>
              <div className="flex-1 min-w-[220px]">
                <div className="label mb-1">Consensus — regime-aware</div>
                <p className="text-[12px] text-dim leading-relaxed">
                  Weighted vote {num(score, 2)} → <span className={verdict === 'BUY' ? 'text-up' : verdict === 'SELL' ? 'text-down' : 'text-warn'}>{verdict === 'NEUTRAL' ? 'NO TRADE bias' : `${verdict} bias`}</span>.
                  The brain emits Entry / SL / TP1-3 with score & explanation; nothing routes to execution without passing all {gates.length} validator gates.
                </p>
              </div>
              <div className="text-right">
                <div className="num text-[26px] font-semibold text-ink">{passed}<span className="text-faint text-[14px]">/{gates.length}</span></div>
                <div className="label !text-[9px]">gates passing</div>
              </div>
            </div>
          </Panel>
        </Reveal>

        <Reveal d={120}>
          <Panel hud>
            <PHead icon="gate" title="Signal Validator — Hard Gates" right={<Badge tone={passed === gates.length ? 'up' : 'warn'}>{passed === gates.length ? 'FIRE ALLOWED' : 'BLOCKING'}</Badge>} />
            <div className="p-3 grid sm:grid-cols-2 gap-2">
              {gates.map((g) => (
                <div key={g.k} className={`flex items-center gap-3 border rounded-[4px] px-3 py-2.5 transition-colors ${g.ok ? 'border-up/30 bg-up/4' : 'border-down/30 bg-down/4'}`}>
                  <span className={g.ok ? 'text-up' : 'text-down'}><I n={g.ok ? 'check' : 'x'} s={14} /></span>
                  <div className="flex-1">
                    <div className="text-[11px] text-ink">{g.k}</div>
                    <div className="num text-[9.5px] text-faint">{g.v} · rule {g.t}</div>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-3 border border-warn/30 bg-warn/4 rounded-[4px] px-3 py-2.5">
                <span className="text-warn"><I n="lock" s={14} /></span>
                <div className="flex-1">
                  <div className="text-[11px] text-ink">Hard risk rules</div>
                  <div className="num text-[9.5px] text-faint">daily_loss &gt; limit → STOP · no revenge · no chase</div>
                </div>
              </div>
            </div>
          </Panel>
        </Reveal>

        <Reveal d={160}>
          <Panel hud>
            <PHead icon="book" title="Decision Log" right={<Btn sm onClick={() => d({ type: 'NAV', view: 'memory' })}>Journal</Btn>} />
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full">
                <tbody>
                  {s.signals.slice(0, 12).map((g) => (
                    <tr key={g.id} className="border-b border-line/40 hover:bg-panel2/40 transition-colors">
                      <Td className="num text-faint !text-[10px]">{ago(g.time)}</Td>
                      <Td className="font-disp font-semibold tracking-wider">{g.sym}</Td>
                      <Td className="text-dim">{g.setup}</Td>
                      <Td><Badge tone={g.dir === 'LONG' ? 'up' : 'down'}>{g.dir}</Badge></Td>
                      <Td right className={g.score >= s.settings.minScore ? 'text-up' : 'text-dim'}>{g.score}</Td>
                      <Td><Badge tone={g.verdict === 'EXECUTED' ? 'up' : 'down'}>{g.verdict}</Badge></Td>
                      <Td className="text-[10px] text-faint max-w-[180px] truncate">{g.reason ?? 'passed'}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </Reveal>
      </div>
    </div>
  );
}

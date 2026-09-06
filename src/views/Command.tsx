import { useApp } from '../store';
import { ago, equityMark, money, num, sgnMoney, REGIME_POLICY, REGIMES } from '../engine/sim';
import type { Regime } from '../engine/types';
import { Badge, Bar, Btn, Dot, I, KV, PHead, Panel, Reveal } from '../components/ui';
import { Equity } from '../components/charts';

const STAGES = ['OBSERVE', 'RECORD', 'ANALYZE', 'BACKTEST', 'VALIDATE', 'PAPER', 'APPROVE', 'DEPLOY'];
const MOD_STAGE: Record<string, string> = {
  SCANNER: 'OBSERVE', SENTINEL: 'OBSERVE', MEMORY: 'RECORD', SYSTEM: 'RECORD',
  LEARNING: 'ANALYZE', BACKTEST: 'BACKTEST', VALIDATOR: 'VALIDATE', RISK: 'VALIDATE',
  EXECUTION: 'PAPER', ROTATOR: 'APPROVE', RANKER: 'VALIDATE',
};

const regimeTone: Record<Regime, string> = {
  TRENDING: 'acc', RANGING: 'info', EXPANSION: 'warn', HIGH_VOL: 'down', UNCLEAR: 'dim',
};

export default function Command() {
  const { s, d } = useApp();
  const eq = equityMark(s);
  const dayPnl = s.realizedToday + s.open.reduce((a, t) => a + t.uPnl, 0);
  const dayPct = (dayPnl / s.equityBase) * 100;
  const limit = (s.equityBase * s.settings.dailyLossPct) / 100;
  const used = Math.max(0, -s.realizedToday);

  const today = s.closed.filter((t) => Date.now() - (t.closeTime ?? 0) < 86400000);
  const wins = today.filter((t) => (t.pnl ?? 0) >= 0).length;
  const rToday = today.reduce((a, t) => a + (t.r ?? 0), 0);
  const exposure = s.open.reduce((a, t) => a + t.risk, 0);

  const stageHeat = new Map<string, number>();
  s.activity.slice(0, 14).forEach((a, i) => {
    const st = MOD_STAGE[a.module];
    if (st) stageHeat.set(st, Math.max(stageHeat.get(st) ?? 0, 14 - i));
  });
  if (s.rotations[0]?.status === 'EXECUTED' && Date.now() - s.rotations[0].time < 10 * 60000) stageHeat.set('DEPLOY', 14);

  const lvlTone: Record<string, string> = { info: 'info', ok: 'up', warn: 'warn', crit: 'down' };

  return (
    <div className="grid grid-cols-12 gap-3">
      {/* equity */}
      <Reveal className="col-span-12 xl:col-span-8">
        <Panel corners hud className="scanlines">
          <PHead icon="pulse" title="Paper Ledger — Mark-to-Market" right={
            <div className="flex items-center gap-2">
              <Badge tone={s.riskLocked ? 'down' : 'up'}>{s.riskLocked ? 'RISK LOCK' : 'ALL GATES GREEN'}</Badge>
              <Badge tone={s.settings.mode === 'LIVE' ? 'down' : 'acc'}>{s.settings.mode}</Badge>
            </div>
          } />
          <div className="px-4 pt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
            <div>
              <div className="label mb-1">Equity</div>
              <div className="num text-[38px] leading-none font-semibold" style={{ color: dayPnl >= 0 ? '#3ed598' : '#f4586b' }}>
                {money(eq)}
              </div>
            </div>
            <div>
              <div className="label mb-1">Session P&L</div>
              <div className={`num text-[22px] leading-none ${dayPnl >= 0 ? 'text-up' : 'text-down'}`}>
                {sgnMoney(dayPnl)} <span className="text-[12px]">({dayPct >= 0 ? '+' : '\u2212'}{Math.abs(dayPct).toFixed(2)}%)</span>
              </div>
            </div>
            <div className="hidden md:block">
              <div className="label mb-1">R Today</div>
              <div className={`num text-[22px] leading-none ${rToday >= 0 ? 'text-up' : 'text-down'}`}>{rToday >= 0 ? '+' : ''}{rToday.toFixed(2)}R</div>
            </div>
            <div className="hidden lg:block">
              <div className="label mb-1">Win Rate 24h</div>
              <div className="num text-[22px] leading-none text-ink">{today.length ? Math.round((wins / today.length) * 100) : 0}%<span className="text-[11px] text-faint"> /{today.length}</span></div>
            </div>
          </div>
          <div className="px-2 pt-1">
            <div className="relative">
              <Equity points={s.equityHist} base={s.equityBase} h={130} compare={s.benchHist} />
              {(() => {
                const eL = s.equityHist[s.equityHist.length - 1];
                const bL = s.benchHist.length ? s.benchHist[s.benchHist.length - 1] * (s.equityHist[0] / s.benchHist[0]) : eL;
                const alpha = ((eL - bL) / bL) * 100;
                return (
                  <div className="absolute top-1 right-2 flex items-center gap-2.5">
                    <span className="flex items-center gap-1 text-[8.5px] num text-faint"><span className="inline-block w-3 h-[2px] bg-up" />engine</span>
                    <span className="flex items-center gap-1 text-[8.5px] num text-faint"><span className="inline-block w-3 border-t border-dashed border-[#8ea3c4]" />buy&hold NAS100</span>
                    <span className={`text-[9px] num px-1.5 py-0.5 rounded-[3px] border ${alpha >= 0 ? 'text-up border-up/40 bg-up/8' : 'text-down border-down/40 bg-down/8'}`}>α {alpha >= 0 ? '+' : ''}{alpha.toFixed(2)}%</span>
                  </div>
                );
              })()}
            </div>
          </div>
          <div className="px-4 pb-3 grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <div className="flex justify-between mb-1"><span className="label !text-[9px]">Loss budget used</span><span className="num text-[10px] text-faint">{money(used)} / {money(limit, 0)}</span></div>
              <Bar v={used} max={limit} tone={used / limit > 0.7 ? 'down' : 'warn'} />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span className="label !text-[9px]">Exposure</span><span className="num text-[10px] text-faint">{money(exposure, 0)} · {s.open.length}/{s.settings.maxOpen} slots</span></div>
              <Bar v={s.open.length} max={s.settings.maxOpen} tone="acc" />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span className="label !text-[9px]">Sentiment</span><span className="num text-[10px] text-faint">{Math.round(s.sentiment)} / 100</span></div>
              <Bar v={s.sentiment} max={100} tone={s.sentiment > 55 ? 'up' : s.sentiment < 40 ? 'down' : 'warn'} />
            </div>
            <div>
              <div className="flex justify-between mb-1"><span className="label !text-[9px]">Vol index</span><span className="num text-[10px] text-faint">{s.volIndex.toFixed(1)}</span></div>
              <Bar v={s.volIndex} max={42} tone={s.volIndex > 28 ? 'down' : 'info'} />
            </div>
          </div>
        </Panel>
      </Reveal>

      {/* system pulse */}
      <Reveal className="col-span-12 xl:col-span-4" d={80}>
        <Panel hud className="h-full">
          <PHead icon="cpu" title="System Pulse — Gated Learning Loop" right={<Dot tone={s.feed.status === 'LIVE' ? 'up' : s.feed.status === 'RECONNECTING' ? 'warn' : 'dim'} pulse />} />
          <div className="p-4">
            <div className="grid grid-cols-4 gap-1.5">
              {STAGES.map((st, i) => {
                const heat = stageHeat.get(st) ?? 0;
                const on = heat > 0;
                return (
                  <div key={st} className={`relative border rounded-[4px] px-1.5 py-2.5 text-center transition-all duration-500 ${on ? 'border-acc/60 bg-acc/8' : 'border-line bg-panel2/40'}`}>
                    <div className={`font-disp text-[9px] font-semibold tracking-[0.14em] ${on ? 'text-acc' : 'text-faint'}`}>{st}</div>
                    {on && <div className="absolute -top-[3px] -right-[3px]"><Dot tone="acc" pulse /></div>}
                    {i < STAGES.length - 1 && <span className={`absolute top-1/2 -right-[7px] z-10 ${on ? 'text-acc' : 'text-line2'}`}><I n="chevR" s={9} /></span>}
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-faint mt-3 leading-relaxed">
              Engines feed each other continuously. Strategy logic changes only via
              <span className="text-dim"> propose → approve → versioned deploy</span> — never on a short loss streak.
            </p>
            <div className="mt-3 border-t border-line/70 pt-2.5 grid grid-cols-2 gap-x-4">
              <KV k="Engine tick" v={`#${s.t}`} />
              <KV k="Signals (session)" v={s.signals.length} />
              <KV k="Open risk" v={money(exposure, 0)} />
              <KV k="Consecutive losses" v={<span className={s.consLosses >= 2 ? 'text-down' : ''}>{s.consLosses}</span>} />
              <KV k="Cooldown" v={s.cooldownLeft > 0 ? `${s.cooldownLeft} ticks` : 'clear'} />
              <KV k="News impact" v={`${Math.round(s.newsImpact)}`} />
            </div>
            <div className="mt-3 flex gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 border rounded-[4px] px-2.5 py-1.5 font-disp text-[10px] uppercase tracking-[0.1em] ${s.feed.status === 'LIVE' ? 'border-up/40 text-up bg-up/8' : s.feed.status === 'RECONNECTING' ? 'border-warn/40 text-warn bg-warn/8' : 'border-line2 text-faint bg-panel2/60'}`}>
                <Dot tone={s.feed.status === 'LIVE' ? 'up' : s.feed.status === 'RECONNECTING' ? 'warn' : 'dim'} pulse />
                {s.feed.status === 'LIVE' ? '24/7 · live feed' : s.feed.status === 'RECONNECTING' ? '24/7 · re-linking' : '24/7 · sim fallback'}
              </span>
              <Btn onClick={() => d({ type: 'FEED_RECONNECT' })}><I n="refresh" s={11} /> Re-sync feed</Btn>
              <Btn onClick={() => d({ type: 'NAV', view: 'learning' })}><I n="loop" s={11} /> Learning loop</Btn>
            </div>
          </div>
        </Panel>
      </Reveal>

      {/* active per regime */}
      <Reveal className="col-span-12 md:col-span-6 xl:col-span-4" d={40}>
        <Panel hud className="h-full">
          <PHead icon="trophy" title="Active Strategy × Regime" right={<Btn sm onClick={() => d({ type: 'NAV', view: 'arena' })}>Arena</Btn>} />
          <div className="p-3 space-y-1.5">
            {REGIMES.map((r) => {
              const top = s.ranks[0]?.tops[r];
              const st = s.strategies.find((x) => x.id === top?.stratId);
              const noTrade = r === 'UNCLEAR';
              return (
                <div key={r} className="flex items-center gap-3 border border-line/70 rounded-[4px] px-2.5 py-2 bg-panel2/30 hover:border-line2 transition-colors">
                  <Badge tone={regimeTone[r]}>{r.replace('_', ' ')}</Badge>
                  {noTrade ? (
                    <span className="font-disp text-[11px] text-down tracking-wider">NO TRADE — stand down</span>
                  ) : (
                    <>
                      <span className="text-[12px] text-ink font-medium flex-1 truncate">{st?.name ?? '—'} <span className="text-faint num text-[10px]">@v{st?.version}</span></span>
                      <div className="w-16"><Bar v={(top?.score ?? 0) * 100} max={100} tone={regimeTone[r]} h={3} /></div>
                      <span className="num text-[10px] text-dim w-9 text-right">{((top?.score ?? 0) * 100).toFixed(0)}</span>
                    </>
                  )}
                </div>
              );
            })}
            <p className="text-[10px] text-faint pt-1 leading-relaxed">{REGIME_POLICY.HIGH_VOL}. UNCLEAR regime blocks all entries at the validator.</p>
          </div>
        </Panel>
      </Reveal>

      {/* regime board */}
      <Reveal className="col-span-12 md:col-span-6 xl:col-span-4" d={100}>
        <Panel hud className="h-full">
          <PHead icon="radar" title="Market Regime Board" right={<Dot tone="acc" pulse />} />
          <div className="p-3 grid grid-cols-2 gap-1.5">
            {s.symbols.map((z) => (
              <button key={z.sym} onClick={() => d({ type: 'NAV', view: 'terminal', sym: z.sym })}
                className="text-left border border-line/70 rounded-[4px] px-2.5 py-2 bg-panel2/30 hover:border-acc/50 hover:bg-acc/5 transition-all group">
                <div className="flex items-center justify-between">
                  <span className="font-disp font-semibold text-[11px] tracking-wider text-ink group-hover:text-acc transition-colors">{z.sym}</span>
                  <Badge tone={regimeTone[z.regime]}>{z.regime.replace('_', ' ')}</Badge>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <Bar v={z.regimeConf} max={100} tone={regimeTone[z.regime]} h={3} className="flex-1" />
                  <span className="num text-[9px] text-faint w-7 text-right">{Math.round(z.regimeConf)}%</span>
                </div>
              </button>
            ))}
          </div>
        </Panel>
      </Reveal>

      {/* activity */}
      <Reveal className="col-span-12 xl:col-span-4" d={140}>
        <Panel hud className="h-full flex flex-col">
          <PHead icon="bolt" title="Activity Feed" right={
            <div className="flex gap-2">
              <Btn sm onClick={() => d({ type: 'FORCE_SCAN' })}><I n="refresh" s={10} /> Sweep</Btn>
            </div>
          } />
          <div className="flex-1 overflow-y-auto max-h-[340px] px-3 py-2 space-y-[7px]">
            {s.activity.slice(0, 26).map((a) => (
              <div key={a.id} className="flex gap-2 items-start text-[11px] leading-snug">
                <span className="mt-[4px]"><Dot tone={lvlTone[a.level]} /></span>
                <div className="min-w-0">
                  <span className="text-dim">{a.text}</span>
                  <div className="flex gap-2 mt-[1px]">
                    <span className="label !text-[8px] !text-acc/70">{a.module}</span>
                    <span className="label !text-[8px]">{ago(a.time)} ago</span>
                  </div>
                </div>
              </div>
            ))}
            {s.activity.length === 0 && <p className="text-[11px] text-faint p-2">Feed cleared — awaiting engine events.</p>}
          </div>
        </Panel>
      </Reveal>

      {/* open positions */}
      <Reveal className="col-span-12 xl:col-span-7" d={60}>
        <Panel hud>
          <PHead icon="candle" title="Open Positions — Trade Manager" right={<Btn sm onClick={() => d({ type: 'NAV', view: 'execution' })}>Execution</Btn>} />
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-line/70 text-faint">
                {['Symbol', 'Dir', 'Strategy', 'Entry', 'Stop', 'Stage', 'R', 'uP&L'].map((h, i) => (
                  <th key={h} className={`label !text-[9px] px-3 py-2 ${i > 3 ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {s.open.map((t) => (
                  <tr key={t.id} className="border-b border-line/40 hover:bg-panel2/50 transition-colors">
                    <td className="px-3 py-2 font-disp font-semibold text-[11.5px] tracking-wider">{t.sym}</td>
                    <td className="px-3 py-2"><Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge></td>
                    <td className="px-3 py-2 text-[11px] text-dim">{t.strategyFullId}</td>
                    <td className="px-3 py-2 num text-[11px] text-right">{num(t.entry, t.sym === 'EURUSD' ? 5 : 2)}</td>
                    <td className="px-3 py-2 num text-[11px] text-right text-down">{num(t.sl, 2)}{t.be && <Badge tone="warn">BE</Badge>}</td>
                    <td className="px-3 py-2"><Badge tone={t.stage === 'RUNNER' ? 'up' : t.stage === 'TP1' ? 'acc' : 'dim'}>{t.stage}</Badge></td>
                    <td className={`px-3 py-2 num text-[11px] text-right ${t.rNow >= 0 ? 'text-up' : 'text-down'}`}>{t.rNow >= 0 ? '+' : ''}{t.rNow.toFixed(2)}R</td>
                    <td className={`px-3 py-2 num text-[11px] text-right font-semibold ${t.uPnl >= 0 ? 'text-up' : 'text-down'}`}>{sgnMoney(t.uPnl + t.locked)}</td>
                  </tr>
                ))}
                {s.open.length === 0 && (
                  <tr><td colSpan={8} className="px-3 py-6 text-center text-[11px] text-faint">Flat — validator waiting for a setup above score gate {s.settings.minScore}.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </Reveal>

      {/* scanner highlights + news */}
      <Reveal className="col-span-12 xl:col-span-5" d={120}>
        <div className="space-y-3">
          <Panel hud>
            <PHead icon="radar" title="Scanner — Top Setups" right={<Btn sm onClick={() => d({ type: 'NAV', view: 'scanner' })}>Open scanner</Btn>} />
            <div className="p-3 space-y-1.5">
              {[...s.scan].sort((a, b) => b.score - a.score).slice(0, 4).map((r) => (
                <button key={r.id} onClick={() => d({ type: 'NAV', view: 'terminal', sym: r.sym })}
                  className="w-full flex items-center gap-3 border border-line/70 rounded-[4px] px-2.5 py-2 bg-panel2/30 hover:border-acc/50 transition-all">
                  <span className="font-disp font-semibold text-[11px] w-16 text-left tracking-wider">{r.sym}</span>
                  <span className="text-[10px] text-dim flex-1 text-left truncate">{r.setup} <span className={r.dir === 'LONG' ? 'text-up' : 'text-down'}>{r.dir}</span></span>
                  <div className="w-20"><Bar v={r.score} max={100} tone={r.score >= s.settings.minScore ? 'up' : 'dim'} h={4} /></div>
                  <span className={`num text-[11px] w-7 text-right font-semibold ${r.score >= s.settings.minScore ? 'text-up' : 'text-dim'}`}>{Math.round(r.score)}</span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel hud>
            <PHead icon="clock" title="Economic Calendar — Sentinel" />
            <div className="p-3 space-y-1.5">
              {s.news.slice(0, 4).map((n) => (
                <div key={n.id} className="flex items-center gap-2.5 text-[11px]">
                  <Badge tone={n.impact === 'HIGH' ? 'down' : n.impact === 'MED' ? 'warn' : 'dim'}>{n.impact}</Badge>
                  <span className="text-dim flex-1 truncate">{n.cur} · {n.event}</span>
                  {n.actual
                    ? <span className="num text-[10px] text-up">✓ {n.actual}</span>
                    : <span className={`num text-[10px] ${n.mins < s.settings.newsBlackout ? 'text-down' : 'text-faint'}`}>T−{Math.max(0, Math.ceil(n.mins))}m</span>}
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </Reveal>
    </div>
  );
}

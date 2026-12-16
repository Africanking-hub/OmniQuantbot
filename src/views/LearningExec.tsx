import { useApp } from '../store';
import { ago, money, num, sgnMoney } from '../engine/sim';
import { Badge, Bar, Btn, Dot, I, PHead, Panel, Reveal, Td, Th, Toggle } from '../components/ui';

/* ================= LEARNING LOOP ================= */
export function LearningView() {
  const { s, d } = useApp();
  const pendingRot = s.rotations.find((r) => r.status === 'PROPOSED');
  const proposedRules = s.rules.filter((r) => r.status === 'PROPOSED');
  const audit = s.activity.filter((a) => a.module === 'LEARNING' || a.module === 'ROTATOR' || a.module === 'VALIDATOR').slice(0, 12);

  const stages = [
    { k: 'OBSERVE', n: s.scan.length + s.symbols.length * 2, d: 'market + scanner events' },
    { k: 'RECORD', n: s.closed.length + s.open.length, d: 'trades → historical DB' },
    { k: 'ANALYZE', n: s.insights.length, d: 'pattern mining' },
    { k: 'VALIDATE', n: s.signals.length, d: 'gated signals' },
    { k: 'PAPER', n: s.open.length + s.closed.filter((t) => Date.now() - t.time < 86400000).length, d: 'simulated execution' },
    { k: 'APPROVE', n: proposedRules.length + (pendingRot ? 1 : 0), d: 'operator gate' },
    { k: 'DEPLOY', n: s.rotations.filter((r) => r.status === 'EXECUTED').length, d: 'versioned writes' },
  ];
  const kindTone: Record<string, string> = { EDGE: 'up', DECAY: 'down', ANOMALY: 'warn', REGIME: 'info' };

  return (
    <div className="space-y-3">
      {/* pipeline */}
      <Reveal>
        <Panel corners hud>
          <PHead icon="loop" title="Gated Learning Loop — Nothing Deploys Without Approval" right={<Badge tone="acc"><Dot tone="acc" pulse />CONTINUOUS</Badge>} />
          <div className="p-4 overflow-x-auto">
            <div className="flex items-stretch gap-1 min-w-[760px]">
              {stages.map((st, i) => {
                const hot = st.k === 'APPROVE' && st.n > 0;
                return (
                  <div key={st.k} className="flex items-center flex-1">
                    <div className={`flex-1 border rounded-[4px] px-3 py-3 text-center transition-all duration-500 ${hot ? 'border-warn/60 bg-warn/6' : st.n > 0 ? 'border-acc/40 bg-acc/5' : 'border-line bg-panel2/30'}`}>
                      <div className={`num text-[20px] font-semibold ${hot ? 'text-warn' : 'text-acc'}`}>{st.n}</div>
                      <div className="font-disp text-[10px] font-bold tracking-[0.16em] text-ink mt-0.5">{st.k}</div>
                      <div className="text-[9px] text-faint mt-0.5">{st.d}</div>
                    </div>
                    {i < stages.length - 1 && <span className={`px-0.5 ${st.n > 0 ? 'text-acc' : 'text-line2'}`}><I n="chevR" s={12} /></span>}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mx-4 mb-4 border border-warn/40 bg-warn/5 rounded-[4px] px-3.5 py-2.5 flex items-start gap-3">
            <span className="text-warn mt-0.5"><I n="shield" s={15} /></span>
            <p className="text-[11px] text-dim leading-relaxed">
              <span className={`font-disp font-bold tracking-wider ${s.settings.autoUpgrade ? 'text-up' : 'text-warn'}`}>{s.settings.autoUpgrade ? 'AUTONOMOUS —' : 'GUARDRAIL —'}</span>
              {s.settings.autoUpgrade ? (
                <> the engine <span className="text-up">self-upgrades within hard bounds</span>: rules write themselves, rotations pass all 12 gates + a review window + rollback watch, and only the minScore entry gate re-tunes (70–85 floor, ≥30-trade sample, WR≥75% across windows, 24h cooldown, automatic rollback). <span className="text-down">Risk %, position sizing and destructive actions stay manual.</span> Every write is versioned with an <span className="text-ink">immutable audit trail</span>.</>
              ) : (
                <> a short loss streak will <span className="text-ink">never</span> auto-rewrite strategy logic.
                Procedural rules {s.settings.autoApproveLearning
                  ? <><span className="text-up">auto-write</span> after a 6-tick review window (switch it off in this view or Settings).</>
                  : <>wait for <span className="text-acc">operator approval</span>.</>}{' '}
                Rotations — the only path that touches strategy logic — <span className="text-warn">always require manual deploy</span>, versioned with rollback.</>
              )}
            </p>
          </div>
        </Panel>
      </Reveal>

      <div className="grid grid-cols-12 gap-3">
        {/* insights */}
        <Reveal className="col-span-12 lg:col-span-5" d={60}>
          <Panel hud className="h-full">
            <PHead icon="brain" title="Insight Stream" right={<span className="num text-[9px] text-faint">{s.insights.length} mined</span>} />
            <div className="p-3 space-y-2 max-h-[430px] overflow-y-auto">
              {s.insights.map((ins) => (
                <div key={ins.id} className="border border-line/60 rounded-[4px] px-3 py-2.5 bg-panel2/30 hover:border-line2 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge tone={kindTone[ins.kind]}>{ins.kind}</Badge>
                    <span className="num text-[9px] text-faint ml-auto">{ago(ins.time)} ago · {ins.source}</span>
                  </div>
                  <p className="text-[11px] text-dim leading-relaxed">{ins.text}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Bar v={ins.conf * 100} max={100} tone={ins.conf > 0.75 ? 'up' : 'warn'} h={3} className="flex-1" />
                    <span className="num text-[9px] text-faint">conf {(ins.conf * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>

        {/* proposals */}
        <Reveal className="col-span-12 lg:col-span-4" d={110}>
          <Panel hud className={`h-full ${s.settings.autoApproveLearning ? 'border-up/30' : 'border-warn/30'}`}>
            <PHead icon="gate" title="Approval Queue — Live" right={
              <span className="flex items-center gap-2">
                <Toggle on={s.settings.autoApproveLearning} onChange={(v) => d({ type: 'SET_SETTINGS', patch: { autoApproveLearning: v } })} />
                <span className={`label !text-[8.5px] ${s.settings.autoApproveLearning ? '!text-up' : '!text-warn'}`}>{s.settings.autoApproveLearning ? 'auto-approve rules' : 'manual gate'}</span>
              </span>
            } />
            <div className="p-3 space-y-2.5 max-h-[240px] overflow-y-auto">
              {pendingRot && (
                <div className="border border-warn/50 rounded-[4px] px-3 py-2.5 bg-warn/5">
                  <div className="flex items-center gap-2 mb-1"><Badge tone="warn">ROTATION</Badge><span className="num text-[9px] text-faint">{pendingRot.regime} · Δ{num(pendingRot.margin, 3)}</span><Badge tone="warn">MANUAL ONLY</Badge></div>
                  <p className="text-[11px] text-dim">{pendingRot.fromId}@v{pendingRot.fromVer} → <span className="text-ink">{pendingRot.toId}@v{pendingRot.toVer}</span></p>
                  <p className="text-[9.5px] text-faint mt-1">Strategy logic never auto-writes — operator deploy required.</p>
                  <Btn tone="acc" sm className="mt-2 w-full" onClick={() => d({ type: 'NAV', view: 'arena' })}><I n="trophy" s={10} /> Review in Strategy Arena</Btn>
                </div>
              )}
              {proposedRules.map((r) => {
                const window = s.settings.autoUpgrade ? 0 : 6;
                const left = Math.max(0, window - (s.t - (r.propTick ?? s.t)));
                const auto = s.settings.autoApproveLearning || s.settings.autoUpgrade;
                return (
                  <div key={r.id} className={`border rounded-[4px] px-3 py-2.5 ${auto ? 'border-up/40 bg-up/5' : 'border-warn/50 bg-warn/5'}`}>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge tone={auto ? 'up' : 'warn'}>RULE</Badge><Badge tone="info">{r.scope}</Badge>
                      {auto
                        ? <span className="num text-[9px] text-up flex items-center gap-1 ml-auto"><Dot tone="up" pulse />{window === 0 ? 'self-writing now' : `auto-write in ${left} tick${left === 1 ? '' : 's'}`}</span>
                        : <span className="num text-[9px] text-warn ml-auto">gated · operator required</span>}
                    </div>
                    <p className="text-[11px] text-dim leading-relaxed">{r.text}</p>
                    <div className="flex gap-2 mt-2">
                      <Btn tone="ok" sm className="flex-1" onClick={() => d({ type: 'APPROVE_RULE', id: r.id })}><I n="check" s={10} /> Write now</Btn>
                      <Btn tone="danger" sm className="flex-1" onClick={() => d({ type: 'REJECT_RULE', id: r.id })}><I n="x" s={10} /> Archive</Btn>
                    </div>
                  </div>
                );
              })}
              {proposedRules.length === 0 && !pendingRot && (
                <div className="text-center py-10">
                  <I n="check" s={26} c="text-up mx-auto" />
                  <p className="text-[11px] text-faint mt-2">
                    Queue clear — engine keeps mining
                    {s.settings.autoUpgrade ? '; rules & qualifying rotations self-execute with immutable audit' : s.settings.autoApproveLearning ? '; new rules auto-write after the review window' : ', approvals will surface here'}.
                  </p>
                </div>
              )}
            </div>
          </Panel>
          <Panel hud className={`mt-3 ${s.settings.autoUpgrade ? 'border-up/40' : ''}`}>
            <PHead icon="loop" title="Self-Upgrade Engine" right={
              <span className="flex items-center gap-2">
                <Toggle on={s.settings.autoUpgrade} onChange={(v) => d({ type: 'SET_SETTINGS', patch: { autoUpgrade: v } })} />
                <span className={`label !text-[8.5px] ${s.settings.autoUpgrade ? '!text-up' : '!text-faint'}`}>{s.settings.autoUpgrade ? 'autonomous' : 'manual'}</span>
              </span>
            } />
            <div className="p-3 space-y-2.5">
              <div className="border border-line/70 rounded-[4px] px-3 py-2.5 bg-panel2/30">
                <div className="flex items-center justify-between">
                  <span className="label !text-[8.5px]">tune generation</span>
                  <span className="num text-[15px] font-semibold text-up">v{s.tuneVer}</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="label !text-[8.5px]">self-writes / rollbacks (session)</span>
                  <span className="num text-[11px] text-dim">{s.activity.filter((a) => a.text.startsWith('SELF-TUNE') || a.text.includes('AUTO-EXECUTED') || a.text.includes('SELF-WRITTEN') || a.text.includes('ROLLBACK')).length}</span>
                </div>
              </div>
              <div>
                <div className="label !text-[8.5px] mb-1.5">what it may change (bounded + reversible)</div>
                <div className="space-y-1">
                  {[
                    ['Procedural rules', 'self-write · audit trail', 'text-up'],
                    ['Qualifying rotations', '12 gates + review + rollback watch', 'text-up'],
                    ['minScore entry gate', '70–85 floor · 24h cd · rollback', 'text-acc'],
                  ].map(([t, d2, tone]) => (
                    <div key={t as string} className="flex items-center justify-between text-[10px] border-b border-line/40 pb-1">
                      <span className="text-dim">{t}</span><span className={`num text-[9px] ${tone}`}>{d2}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="label !text-[8.5px] mb-1.5">score-gate tuning guards</div>
                <div className="flex flex-wrap gap-1">
                  {['sample ≥ 30', 'WR ≥ 75% all windows', 'expR + PF + DD', '24h cooldown', 'auto-rollback', 'floor 70'].map((x) => (
                    <span key={x} className="num text-[8.5px] px-1.5 py-0.5 rounded-[3px] border border-acc/40 text-acc/90 bg-acc/5">{x}</span>
                  ))}
                </div>
              </div>
              <div>
                <div className="label !text-[8.5px] mb-1.5">manual only — never automated</div>
                <div className="flex flex-wrap gap-1">
                  {['risk %', 'position sizing', 'daily-loss limit', 'min RR', 'max open', 'news blackout', 'emergency / destructive'].map((x) => (
                    <span key={x} className="num text-[8.5px] px-1.5 py-0.5 rounded-[3px] border border-down/40 text-down/90 bg-down/5">{x}</span>
                  ))}
                </div>
              </div>
              <div>
                <div className="label !text-[8.5px] mb-1.5">tune ledger — versioned, reversible</div>
                <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
                  {s.tuneLog.map((t) => (
                    <div key={t.id} className={`border rounded-[4px] px-2.5 py-2 ${t.status === 'ROLLED_BACK' ? 'border-down/40 bg-down/5' : t.status === 'LIVE' ? 'border-warn/40 bg-warn/5' : 'border-line/60 bg-panel2/30'}`}>
                      <div className="flex items-center gap-2">
                        <span className="num text-[10px] text-ink font-semibold">minScore {t.from}→{t.to}</span>
                        <Badge tone={t.status === 'ROLLED_BACK' ? 'down' : t.status === 'LIVE' ? 'warn' : 'up'}>{t.status.replace('_', ' ')}</Badge>
                        <span className="num text-[8px] text-faint ml-auto">{ago(t.time)} ago</span>
                      </div>
                      <div className="num text-[8.5px] text-faint mt-0.5 leading-snug">{t.reason}</div>
                    </div>
                  ))}
                  {s.tuneLog.length === 0 && <p className="text-[9.5px] text-faint">No tuning events — the engine waits for ≥30 trades of evidence.</p>}
                </div>
              </div>
              <div>
                <div className="label !text-[8.5px] mb-1.5">recent self-writes & rollbacks</div>
                <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
                  {s.activity.filter((a) => a.text.startsWith('SELF-TUNE') || a.text.includes('AUTO-EXECUTED') || a.text.includes('SELF-WRITTEN') || a.text.includes('ROLLBACK')).slice(0, 5).map((a) => (
                    <div key={a.id} className="text-[9.5px] text-faint leading-snug flex gap-1.5">
                      <span className="shrink-0 mt-[2px]"><Dot tone={a.level === 'crit' ? 'down' : 'up'} /></span>
                      <span><span className="text-dim">{a.text.slice(0, 84)}…</span><span className="num block text-[8px]">{ago(a.time)} ago</span></span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
        </Reveal>

        {/* audit */}
        <Reveal className="col-span-12 lg:col-span-3" d={150}>
          <Panel hud className="h-full">
            <PHead icon="book" title="Gate Audit Trail" />
            <div className="p-3 space-y-2 max-h-[430px] overflow-y-auto">
              {audit.map((a) => (
                <div key={a.id} className="flex gap-2 text-[10.5px] leading-snug">
                  <span className="mt-[3px]"><Dot tone={a.level === 'ok' ? 'up' : a.level === 'warn' ? 'warn' : 'info'} /></span>
                  <div>
                    <span className="text-dim">{a.text}</span>
                    <div className="label !text-[7.5px] mt-0.5">{a.module} · {ago(a.time)} ago</div>
                  </div>
                </div>
              ))}
              {audit.length === 0 && <p className="text-[10.5px] text-faint">No gate events yet this session.</p>}
            </div>
          </Panel>
        </Reveal>
      </div>
    </div>
  );
}

/* ================= EXECUTION ================= */
export function ExecutionView() {
  const { s, d } = useApp();
  const fills = s.closed.filter((t) => Date.now() - (t.closeTime ?? t.time) < 86400000);
  const partialRate = fills.length ? (fills.filter((t) => t.partials > 0).length / fills.length) * 100 : 0;
  const avgHold = s.closed.length ? s.closed.reduce((a, t) => a + ((t.closeTime ?? t.time) - t.time), 0) / s.closed.length / 3600000 : 0;

  const progress = (entry: number, tp3: number, price: number, dir: string) => {
    const total = Math.abs(tp3 - entry) || 1;
    const cur = dir === 'LONG' ? price - entry : entry - price;
    return Math.max(-0.25, Math.min(1, cur / total));
  };

  return (
    <div className="space-y-3">
      <Reveal>
        <Panel corners hud className={s.settings.mode === 'LIVE' ? 'border-down/50' : ''}>
          <div className="p-4 flex items-center gap-4 flex-wrap">
            <div className={`w-11 h-11 rounded-full border-2 flex items-center justify-center ${s.settings.mode === 'LIVE' ? 'border-down/70' : 'border-acc/60'}`}>
              <I n="bolt" s={18} c={s.settings.mode === 'LIVE' ? 'text-down' : 'text-acc'} />
            </div>
            <div className="flex-1 min-w-[240px]">
              <div className="font-disp text-[15px] font-bold tracking-[0.14em]">
                EXECUTION DESK — <span className={s.settings.mode === 'LIVE' ? 'text-down' : 'text-acc'}>{s.settings.mode} ROUTING</span>
              </div>
              <p className="text-[11px] text-faint mt-0.5">
                Orders → partials at TP1 (50%) → stop to break-even → trail at TP2 → flatten at TP3 or invalidation.
                {s.settings.mode === 'LIVE' && <span className="text-down"> Live mode armed: fills remain simulated in this research prototype.</span>}
              </p>
            </div>
            <div className="flex gap-5 text-center">
              <div><div className="num text-[18px] font-semibold text-ink">{fills.length}</div><div className="label !text-[8px]">fills 24h</div></div>
              <div><div className="num text-[18px] font-semibold text-ink">{avgHold.toFixed(1)}h</div><div className="label !text-[8px]">avg hold</div></div>
              <div><div className="num text-[18px] font-semibold text-acc">{partialRate.toFixed(0)}%</div><div className="label !text-[8px]">partial rate</div></div>
              <div><div className="num text-[18px] font-semibold text-ink">0.3</div><div className="label !text-[8px]">slip (ticks)</div></div>
            </div>
          </div>
        </Panel>
      </Reveal>

      <div className="grid grid-cols-12 gap-3">
        <Reveal className="col-span-12 xl:col-span-7" d={60}>
          <Panel hud className="h-full">
            <PHead icon="candle" title="Open Positions — Managed" right={<Badge tone={s.open.length ? 'acc' : 'dim'}>{s.open.length} running</Badge>} />
            <div className="p-3 space-y-2.5">
              {s.open.map((t) => {
                const z = s.symbols.find((x) => x.sym === t.sym)!;
                const p = progress(t.entry, t.tp[2], z.price, t.dir);
                return (
                  <div key={t.id} className="border border-line/70 rounded-[5px] p-3.5 bg-panel2/30 hover:border-line2 transition-colors">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-disp font-bold text-[13px] tracking-wider">{t.sym}</span>
                      <Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge>
                      <span className="text-[10.5px] text-dim">{t.strategyFullId}</span>
                      {t.be && <Badge tone="warn">BE</Badge>}
                      {t.trailed && <Badge tone="acc">TRAIL</Badge>}
                      <Badge tone={t.stage === 'RUNNER' ? 'up' : t.stage === 'TP1' ? 'acc' : 'dim'}>{t.stage}</Badge>
                      <span className={`num text-[13px] font-semibold ml-auto ${t.uPnl + t.locked >= 0 ? 'text-up' : 'text-down'}`}>{sgnMoney(t.uPnl + t.locked)}</span>
                      <Btn tone="ghost" sm onClick={() => d({ type: 'CLOSE_TRADE', id: t.id })} title="Flatten at market"><I n="x" s={10} /> Close</Btn>
                    </div>
                    <div className="mt-3 relative h-[10px] rounded-full bg-line/50 overflow-visible">
                      <div className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ${p >= 0 ? 'bg-up/70' : 'bg-down/70'}`} style={{ width: `${Math.max(2, Math.abs(p) * 100)}%` }} />
                      {[1 / 3.2, 2 / 3.2, 1].map((m, i) => (
                        <span key={i} className="absolute top-[-3px] w-[2px] h-[16px] bg-acc/70" style={{ left: `${m * 100}%` }} title={`TP${i + 1}`} />
                      ))}
                      <span className="absolute top-[-3px] w-[2px] h-[16px] bg-down/80" style={{ left: `${Math.max(0, -0.25 / 1.25) * 100}%` }} />
                    </div>
                    <div className="flex justify-between mt-1.5 num text-[9px] text-faint">
                      <span>SL {num(t.sl, 2)}{t.be ? ' (BE)' : ''}</span>
                      <span>entry {num(t.entry, z.dp)}</span>
                      <span>TP1 {num(t.tp[0], 1)} · TP2 {num(t.tp[1], 1)} · TP3 {num(t.tp[2], 1)}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 mt-2 pt-2 border-t border-line/50">
                      <div><div className="label !text-[7.5px]">R now</div><div className={`num text-[11px] ${t.rNow >= 0 ? 'text-up' : 'text-down'}`}>{t.rNow >= 0 ? '+' : ''}{t.rNow.toFixed(2)}R</div></div>
                      <div><div className="label !text-[7.5px]">Banked</div><div className="num text-[11px] text-up">{money(t.locked, 0)}</div></div>
                      <div><div className="label !text-[7.5px]">Risk</div><div className="num text-[11px] text-dim">{money(t.risk, 0)}</div></div>
                      <div><div className="label !text-[7.5px]">Age</div><div className="num text-[11px] text-dim">{Math.round(t.age * 1.4 / 60)}m</div></div>
                    </div>
                  </div>
                );
              })}
              {s.open.length === 0 && (
                <div className="text-center py-10">
                  <I n="pulse" s={26} c="text-faint mx-auto" />
                  <p className="text-[11px] text-faint mt-2">Flat. The desk waits for validated signals — or send a manual order from the Terminal.</p>
                </div>
              )}
            </div>
          </Panel>
        </Reveal>

        <Reveal className="col-span-12 xl:col-span-5" d={110}>
          <Panel hud className="h-full">
            <PHead icon="book" title="Fills Ledger" right={<Btn sm onClick={() => d({ type: 'NAV', view: 'memory' })}>Journal</Btn>} />
            <div className="overflow-y-auto max-h-[560px]">
              <table className="w-full">
                <thead className="sticky top-0 bg-panel"><tr className="border-b border-line/70 text-faint">
                  <Th>Time</Th><Th>Symbol</Th><Th>Strategy</Th><Th>Dir</Th><Th right>R</Th><Th right>P&L</Th>
                </tr></thead>
                <tbody>
                  {s.closed.slice(0, 14).map((t) => (
                    <tr key={t.id} className="border-b border-line/40 hover:bg-panel2/50 transition-colors">
                      <Td className="num text-faint !text-[10px]">{ago(t.closeTime ?? t.time)}</Td>
                      <Td className="font-disp font-semibold tracking-wider">{t.sym}</Td>
                      <Td className="text-[10px] text-dim">{t.strategyFullId}</Td>
                      <Td><Badge tone={t.dir === 'LONG' ? 'up' : 'down'}>{t.dir}</Badge></Td>
                      <Td right className={(t.r ?? 0) >= 0 ? 'text-up' : 'text-down'}>{(t.r ?? 0) >= 0 ? '+' : ''}{(t.r ?? 0).toFixed(2)}</Td>
                      <Td right className={(t.pnl ?? 0) >= 0 ? 'text-up' : 'text-down'}>{sgnMoney(t.pnl ?? 0)}</Td>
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

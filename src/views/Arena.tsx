import { useState } from 'react';
import { useApp } from '../store';
import { ago, hm, num, sgnMoney, SCORING_VERSION } from '../engine/sim';
import type { Regime, Strategy } from '../engine/types';
import { Badge, Bar, Btn, Dot, I, KV, Modal, PHead, Panel, Reveal, Tabs, Td, Th } from '../components/ui';

const statusTone: Record<string, string> = { ACTIVE: 'up', STANDBY: 'info', PAPER: 'warn', RETIRED: 'dim', CANDIDATE: 'acc' };

export default function Arena() {
  const { s, d } = useApp();
  const [regime, setRegime] = useState<Regime>('TRENDING');
  const [modal, setModal] = useState<null | 'approve' | 'reject'>(null);
  const [why, setWhy] = useState('Insufficient conviction — keep shadowing');
  const [confirm, setConfirm] = useState('');

  const pending = s.rotations.find((r) => r.status === 'PROPOSED') ?? null;
  const sorted = [...s.strategies].sort((a, b) => (b.scores[regime] ?? 0) - (a.scores[regime] ?? 0));
  const prevSnap = s.ranks[1];

  const inc = sorted.filter((x) => x.status === 'ACTIVE')[0];
  const chal = sorted.filter((x) => x.status === 'STANDBY' || x.status === 'PAPER')[0];
  const margin = inc && chal ? (chal.scores[regime] ?? 0) - (inc.scores[regime] ?? 0) : 0;
  const latestExec = s.rotations.find((r) => r.status === 'EXECUTED');
  const coolOk = !latestExec || s.t - latestExec.tick > 300;
  const guards = chal ? [
    { k: 'Score margin ≥ 0.060', ok: margin >= 0.06, v: num(margin, 3) },
    { k: 'Backtest sample ≥ 150', ok: chal.m.trades >= 150, v: `${chal.m.trades}` },
    { k: 'OOS degradation ≤ 15%', ok: chal.m.oosDeg <= 15, v: `${chal.m.oosDeg}%` },
    { k: 'Paper trades ≥ 30', ok: chal.m.paperTrades >= 30, v: `${chal.m.paperTrades}` },
    { k: 'Rotation cooldown elapsed', ok: coolOk, v: coolOk ? 'ready' : 'cooling' },
    { k: 'No active risk lock', ok: !s.riskLocked, v: s.riskLocked ? 'LOCKED' : 'clear' },
  ] : [];

  return (
    <div className="grid grid-cols-12 gap-3">
      {/* leaderboard */}
      <Reveal className="col-span-12 xl:col-span-8">
        <Panel corners hud>
          <PHead icon="trophy" title="Strategy Universe — Composite by Regime" right={
            <div className="flex items-center gap-3">
              <span className="num text-[9px] text-faint">{SCORING_VERSION} · {hm(s.ranks[0]?.time ?? Date.now())} UTC</span>
              <Btn onClick={() => d({ type: 'SNAPSHOT' })}><I n="db" s={11} /> Snapshot</Btn>
            </div>
          } />
          <div className="px-3 pt-2"><Tabs items={[...Object.keys({ TRENDING: 1, RANGING: 1, EXPANSION: 1, HIGH_VOL: 1, UNCLEAR: 1 })].map((k) => ({ k, label: k.replace('_', ' ') }))} val={regime} onChange={(k) => setRegime(k as Regime)} /></div>
          <div className="overflow-x-auto mt-1">
            <table className="w-full">
              <thead><tr className="border-b border-line/70 text-faint">
                <Th>#</Th><Th>Strategy</Th><Th>Status</Th><Th right>PF</Th><Th right>Exp R</Th><Th right>Sharpe</Th><Th right>MaxDD</Th><Th right>Sample</Th><Th right>WF</Th><Th right>OOS Δ</Th><Th right>Paper</Th><Th className="w-40">Composite</Th>
              </tr></thead>
              <tbody>
                {sorted.map((st, i) => {
                  const sc = st.scores[regime] ?? 0;
                  const prev = prevSnap?.byStrategy[st.id]?.[regime];
                  const delta = prev !== undefined ? sc - prev : 0;
                  return (
                    <tr key={st.id} className={`border-b border-line/40 transition-colors hover:bg-panel2/50 ${st.status === 'ACTIVE' ? 'bg-up/3' : ''}`}>
                      <Td className={`num font-semibold ${i === 0 ? 'text-acc' : 'text-faint'}`}>{i + 1}</Td>
                      <Td>
                        <span className="text-ink font-medium">{st.name}</span>
                        <span className="num text-[9px] text-faint ml-1.5">@v{st.version}</span>
                        <span className="block label !text-[8px] !text-faint">{st.family} · {st.risk}</span>
                      </Td>
                      <Td><Badge tone={statusTone[st.status]}>{st.status === 'STANDBY' && <I n="eye" s={9} />}{st.status}</Badge></Td>
                      <Td right className={st.m.pf >= 1.8 ? 'text-up' : st.m.pf < 1.3 ? 'text-down' : ''}>{st.m.pf.toFixed(2)}</Td>
                      <Td right className={st.m.expR >= 0.5 ? 'text-up' : ''}>{st.m.expR.toFixed(2)}</Td>
                      <Td right>{st.m.sharpe.toFixed(2)}</Td>
                      <Td right className={st.m.maxDD > 18 ? 'text-down' : 'text-dim'}>−{st.m.maxDD.toFixed(1)}%</Td>
                      <Td right className="text-dim">{st.m.trades}</Td>
                      <Td right className={st.m.wfStab >= 0.75 ? 'text-up' : st.m.wfStab < 0.55 ? 'text-down' : ''}>{st.m.wfStab.toFixed(2)}</Td>
                      <Td right className={st.m.oosDeg > 15 ? 'text-down' : ''}>{st.m.oosDeg}%</Td>
                      <Td right className="text-dim">{st.m.paperTrades}</Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Bar v={sc * 100} max={100} tone={st.status === 'ACTIVE' ? 'up' : st.status === 'RETIRED' ? 'dim' : 'acc'} h={5} className="flex-1" />
                          <span className="num text-[11px] font-semibold w-9 text-right">{(sc * 100).toFixed(1)}</span>
                          <span className={`num text-[9px] w-10 ${delta > 0.001 ? 'text-up' : delta < -0.001 ? 'text-down' : 'text-faint'}`}>
                            {delta > 0.001 ? '▲' : delta < -0.001 ? '▼' : '·'}{Math.abs(delta * 100).toFixed(1)}
                          </span>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-2.5 text-[10px] text-faint border-t border-line/60">
            STANDBY strategies shadow live price for fair ranking — hypothetical P&L is banked to memory, never to the ledger.
            {chal && chal.status === 'STANDBY' && <span className="text-info ml-1">{chal.name} shadow: {sgnMoney(chal.shadowPnl)}</span>}
          </p>
        </Panel>
      </Reveal>

      {/* right column */}
      <div className="col-span-12 xl:col-span-4 space-y-3">
        {pending && (
          <Reveal>
            <Panel corners hud className="border-warn/40">
              <PHead icon="alert" title="Rotation Proposal — Approval Required" right={<Badge tone="warn"><Dot tone="warn" pulse />PENDING</Badge>} />
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 border border-line rounded-[4px] px-3 py-2 text-center">
                    <div className="label !text-[8px]">Incumbent</div>
                    <div className="text-[12px] text-dim">{pending.fromId}</div>
                    <div className="num text-[9px] text-faint">@v{pending.fromVer} → STANDBY</div>
                  </div>
                  <I n="chevR" s={16} c="text-warn" />
                  <div className="flex-1 border border-warn/50 rounded-[4px] px-3 py-2 text-center bg-warn/5">
                    <div className="label !text-[8px] !text-warn">Challenger</div>
                    <div className="text-[12px] text-ink">{pending.toId}</div>
                    <div className="num text-[9px] text-faint">@v{pending.toVer} → ACTIVE</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-4">
                  <KV k="Regime" v={pending.regime} />
                  <KV k="Score margin" v={`+${num(pending.margin, 3)}`} />
                  <KV k="Paper trades" v={pending.paper} />
                  <KV k="OOS degrade" v={`${pending.oos}%`} />
                  <KV k="Raised" v={ago(pending.time)} />
                  <KV k="Event" v={pending.id} />
                </div>
                <div className="mt-3.5 flex gap-2">
                  <Btn tone="ok" className="flex-1" onClick={() => { setConfirm(''); setModal('approve'); }}><I n="check" s={11} /> Approve</Btn>
                  <Btn tone="danger" className="flex-1" onClick={() => setModal('reject')}><I n="x" s={11} /> Reject</Btn>
                </div>
                <p className="text-[9.5px] text-faint mt-2 leading-relaxed">Approving writes an immutable RotationEvent, bumps the version and keeps rollback. The Learning Engine proposes — only you deploy.</p>
              </div>
            </Panel>
          </Reveal>
        )}

        <Reveal d={70}>
          <Panel hud>
            <PHead icon="shield" title={`Auto-Rotator Guardrails — ${regime.replace('_', ' ')}`} />
            <div className="p-3 space-y-1.5">
              {inc && chal ? (
                <>
                  <p className="text-[10.5px] text-dim mb-2">
                    Challenger <span className="text-ink">{chal.name}@v{chal.version}</span> vs incumbent <span className="text-ink">{inc.name}@v{inc.version}</span>
                  </p>
                  {guards.map((g) => (
                    <div key={g.k} className="flex items-center gap-2.5">
                      <span className={g.ok ? 'text-up' : 'text-down'}><I n={g.ok ? 'check' : 'x'} s={12} /></span>
                      <span className="text-[10.5px] text-dim flex-1">{g.k}</span>
                      <span className={`num text-[10px] ${g.ok ? 'text-up' : 'text-down'}`}>{g.v}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-line/60 mt-2">
                    <Bar v={guards.filter((g) => g.ok).length} max={guards.length} tone={guards.every((g) => g.ok) ? 'up' : 'warn'} h={5} />
                    <div className="label !text-[8px] mt-1.5">{guards.filter((g) => g.ok).length}/{guards.length} conditions — {guards.every((g) => g.ok)
                      ? (s.settings.autoUpgrade ? 'self-executes next tick · approver LEARNING-Ω · audit immutable' : 'proposal will raise on next rank tick')
                      : 'waiting on conditions'}</div>
                  </div>
                </>
              ) : <p className="text-[11px] text-faint p-1">No challenger available for this regime.</p>}
            </div>
          </Panel>
        </Reveal>

        <Reveal d={120}>
          <Panel hud>
            <PHead icon="version" title="Rotation Events — Immutable Ledger" />
            <div className="p-3 space-y-2 max-h-72 overflow-y-auto">
              {s.rotations.map((r) => (
                <div key={r.id} className="border border-line/60 rounded-[4px] px-3 py-2 bg-panel2/30">
                  <div className="flex items-center gap-2">
                    <Badge tone={r.status === 'EXECUTED' ? 'up' : r.status === 'PROPOSED' ? 'warn' : 'down'}>{r.status}</Badge>
                    <span className="text-[10.5px] text-ink flex-1 truncate">{r.fromId}@v{r.fromVer} → {r.toId}@v{r.toVer}</span>
                    <span className="num text-[9px] text-faint">{ago(r.time)}</span>
                  </div>
                  <div className="num text-[9px] text-faint mt-1">{r.id} · {r.regime} · Δ{num(r.margin, 3)} · paper {r.paper} · oos {r.oos}%{r.approver ? ` · by ${r.approver}` : ''}</div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
      </div>

      {/* approve modal */}
      <Modal open={modal === 'approve'} onClose={() => setModal(null)} title="Confirm Rotation Deploy" icon="version">
        <p className="text-[12px] text-dim leading-relaxed">
          Deploy <span className="text-ink font-semibold">{pending?.toId}@v{pending ? pending.toVer + 1 : ''}</span> as
          <span className="text-up"> ACTIVE</span> for <span className="text-acc">{pending?.regime}</span>?
          The incumbent moves to STANDBY shadowing. An immutable RotationEvent is written and the previous version stays one click away (rollback).
        </p>
        <div className="mt-3">
          <div className="label mb-1.5">Type <span className="text-acc">DEPLOY</span> to confirm</div>
          <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DEPLOY"
            className="w-full bg-bg1 border border-line rounded-[4px] px-3 py-2 num text-[12px] tracking-[0.2em]" />
        </div>
        <div className="mt-4 flex gap-2 justify-end">
          <Btn onClick={() => setModal(null)}>Cancel</Btn>
          <Btn tone="ok" disabled={confirm !== 'DEPLOY'} onClick={() => { d({ type: 'APPROVE_ROTATION' }); setModal(null); }}>
            <I n="check" s={11} /> Approve & deploy
          </Btn>
        </div>
      </Modal>

      {/* reject modal */}
      <Modal open={modal === 'reject'} onClose={() => setModal(null)} title="Reject Rotation" icon="x">
        <p className="text-[12px] text-dim">Record why this rotation is rejected — it feeds the ranker's priors and the audit trail.</p>
        <select value={why} onChange={(e) => setWhy(e.target.value)}
          className="mt-3 w-full bg-bg1 border border-line rounded-[4px] px-3 py-2 text-[12px]">
          <option>Insufficient conviction — keep shadowing</option>
          <option>OOS sample too thin for this regime</option>
          <option>Regime outlook changing — hold incumbent</option>
          <option>Risk profile too aggressive for current vol</option>
        </select>
        <div className="mt-4 flex gap-2 justify-end">
          <Btn onClick={() => setModal(null)}>Cancel</Btn>
          <Btn tone="danger" onClick={() => { d({ type: 'REJECT_ROTATION', why }); setModal(null); }}>
            <I n="x" s={11} /> Reject proposal
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

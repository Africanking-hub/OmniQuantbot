import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { LS_KEY, num } from '../engine/sim';
import { Badge, Btn, I, Modal, PHead, Panel, Reveal, Toggle } from '../components/ui';

/* ================= ARCHITECTURE ================= */
const NODES: { id: string; x: number; y: number; w: number; label: string; sub: string; layer: string }[] = [
  { id: 'md', x: 15, y: 52, w: 172, label: 'MARKET DATA', sub: 'live crypto WS · FX · indices · calendar', layer: 'SENSE' },
  { id: 'scan', x: 15, y: 142, w: 172, label: 'MARKET SCANNER', sub: 'breakouts · sweeps · setups 24/7', layer: 'SENSE' },
  { id: 'news', x: 15, y: 232, w: 172, label: 'NEWS & SENTIMENT', sub: 'events · fear/greed · impact score', layer: 'SENSE' },
  { id: 'pa', x: 15, y: 322, w: 172, label: 'PRICE ACTION INTEL', sub: 'BOS · CHoCH · OB · FVG · liquidity', layer: 'SENSE' },
  { id: 'brain', x: 240, y: 120, w: 172, label: 'DECISION BRAIN', sub: 'regime-aware BUY/SELL/NO TRADE', layer: 'DECIDE' },
  { id: 'val', x: 240, y: 250, w: 172, label: 'SIGNAL VALIDATOR', sub: 'min score · regime · news · RR', layer: 'DECIDE' },
  { id: 'risk', x: 465, y: 30, w: 172, label: 'RISK ENGINE', sub: 'loss lock · sizing · no revenge', layer: 'GOVERN' },
  { id: 'uni', x: 465, y: 120, w: 172, label: 'STRATEGY UNIVERSE', sub: 'versioned params · allowed regimes', layer: 'GOVERN' },
  { id: 'rank', x: 465, y: 210, w: 172, label: 'RANKER', sub: 'composite per regime · snapshots', layer: 'GOVERN' },
  { id: 'rot', x: 465, y: 300, w: 172, label: 'AUTO-ROTATOR', sub: 'margin · OOS · paper · cooldown', layer: 'GOVERN' },
  { id: 'exec', x: 690, y: 120, w: 162, label: 'EXECUTION', sub: 'orders · partials · BE · trail', layer: 'EXECUTE' },
  { id: 'paper', x: 690, y: 250, w: 162, label: 'PAPER SIMULATOR', sub: 'default routing · fills + slip', layer: 'EXECUTE' },
  { id: 'mem', x: 895, y: 80, w: 92, label: 'MEMORY', sub: 'working · procedural · trade DB', layer: 'LEARN' },
  { id: 'learn', x: 895, y: 240, w: 92, label: 'LEARNING', sub: 'insights → gated rules', layer: 'LEARN' },
];
const EDGES: [string, string, string?][] = [
  ['md', 'brain'], ['scan', 'brain'], ['pa', 'brain'], ['news', 'val'],
  ['brain', 'val'], ['val', 'risk'], ['risk', 'exec'], ['uni', 'rank'],
  ['rank', 'rot'], ['exec', 'paper'], ['exec', 'mem'], ['mem', 'learn'],
  ['val', 'mem'], ['rot', 'brain', 'curve'], ['learn', 'rot', 'curve'],
];

const ENTITIES: { n: string; f: string[] }[] = [
  { n: 'Strategy', f: ['id', 'version', 'status', 'params{}', 'allowed_regimes', 'risk_profile'] },
  { n: 'BacktestReport', f: ['strategy_id', 'metrics{}', 'wf{}', 'oos', 'monte_carlo', 'costs'] },
  { n: 'RankSnapshot', f: ['weights{}', 'scoring_version', 'by_regime{}', 'created_at'] },
  { n: 'RotationEvent', f: ['regime', 'from→to', 'margin', 'status', 'approver', 'IMMUTABLE'] },
  { n: 'SignalRecord', f: ['setup', 'score', 'rr', 'verdict', 'reject_reason'] },
  { n: 'TradeRecord', f: ['strategy_full_id', 'rotation_event_id', 'r', 'pnl', 'tags[]', 'IMMUTABLE pnl'] },
  { n: 'MarketContextSnapshot', f: ['regimes{}', 'sentiment', 'news_impact', 'vol'] },
  { n: 'WorkingMemory', f: ['kind', 'text', 'ttl'] },
  { n: 'Insight', f: ['kind', 'text', 'confidence', 'source'] },
  { n: 'ProceduralRule', f: ['scope', 'status', 'source_insight', 'approved_by'] },
  { n: 'PaperRun', f: ['strategy_id', 'fills', 'slippage', 'shadow_pnl'] },
  { n: 'Settings', f: ['mode', 'min_score', 'min_rr', 'risk_pct', 'daily_loss_pct'] },
];

function nodePos(id: string) {
  const n = NODES.find((x) => x.id === id)!;
  return { cx: n.x + n.w / 2, cy: n.y + 27, r: n.x + n.w, l: n.x, t: n.y };
}

export function ArchitectureView() {
  const { s } = useApp();
  return (
    <div className="space-y-3">
      <Reveal>
        <Panel corners hud className="scanlines">
          <PHead icon="map" title="System Map — Specialized Engines, One Loop" right={<Badge tone="acc">{NODES.length} MODULES · 5 LAYERS</Badge>} />
          <div className="p-3 overflow-x-auto">
            <svg viewBox="0 0 1000 400" className="w-full h-auto min-w-[860px]">
              {/* layer labels */}
              {[['SENSE', 100], ['DECIDE', 325], ['GOVERN', 550], ['EXECUTE', 770], ['LEARN', 940]].map(([l, x]) => (
                <text key={l as string} x={x as number} y={20} textAnchor="middle" fontSize="11" fontFamily="Chakra Petch" letterSpacing="3" fill="#5b6d8f">{l}</text>
              ))}
              {EDGES.map(([a, b, kind], i) => {
                const A = nodePos(a), B = nodePos(b);
                const x1 = A.r, y1 = A.cy, x2 = B.l, y2 = B.cy;
                const d = kind === 'curve'
                  ? `M ${x1} ${y1} C ${x1 + 90} ${y1}, ${x2 - 90} ${y2 + (a === 'learn' ? 60 : -60)}, ${x2} ${y2}`
                  : `M ${x1} ${y1} L ${x2} ${y2}`;
                const gated = kind === 'curve';
                return <path key={i} d={d} fill="none" stroke={gated ? '#f2b54a' : '#4fd9e8'} strokeWidth="1.1" opacity={gated ? 0.55 : 0.4} className="flow-line" />;
              })}
              {NODES.map((n) => {
                const active = (n.id === 'scan' || n.id === 'exec' || n.id === 'mem') && s.feed.status !== 'SIM';
                return (
                  <g key={n.id}>
                    <rect x={n.x} y={n.y} width={n.w} height={54} rx="4" fill="#0c1421" stroke={active ? '#4fd9e8' : '#28395c'} strokeWidth="1" opacity="1" />
                    {active && <rect x={n.x} y={n.y} width={n.w} height={54} rx="4" fill="#4fd9e8" opacity="0.05" />}
                    <circle cx={n.x + 12} cy={n.y + 14} r="3" fill={active ? '#3ed598' : '#5b6d8f'} className={active ? 'glow-pulse' : ''} />
                    <text x={n.x + 22} y={n.y + 18} fontSize="10.5" fontWeight="700" fontFamily="Chakra Petch" letterSpacing="1.2" fill="#dce8f9">{n.label}</text>
                    <text x={n.x + 10} y={n.y + 38} fontSize="8.3" fontFamily="IBM Plex Mono" fill="#5b6d8f">{n.sub}</text>
                  </g>
                );
              })}
              <text x={500} y={390} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono" fill="#3c4d6e">
                amber flows are gated — proposals only; writes require operator approval
              </text>
            </svg>
          </div>
        </Panel>
      </Reveal>

      <div className="grid lg:grid-cols-2 gap-3">
        <Reveal d={70}>
          <Panel hud className="h-full">
            <PHead icon="db" title="Data Entities — Postgres + JSONB Target Schema" />
            <div className="p-3 grid sm:grid-cols-2 gap-2">
              {ENTITIES.map((e) => (
                <div key={e.n} className="border border-line/70 rounded-[4px] px-3 py-2.5 bg-panel2/30 hover:border-acc/40 transition-colors">
                  <div className="font-disp font-semibold text-[11.5px] tracking-wider text-acc mb-1.5">{e.n}</div>
                  <div className="flex flex-wrap gap-1">
                    {e.f.map((f) => (
                      <span key={f} className={`num text-[8.5px] px-1.5 py-0.5 rounded-[3px] border ${f === 'IMMUTABLE' || f === 'IMMUTABLE pnl' ? 'border-warn/50 text-warn bg-warn/6' : 'border-line text-faint'}`}>{f}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
        <Reveal d={120}>
          <div className="space-y-3">
            <Panel hud>
              <PHead icon="shield" title="Design Principles" />
              <div className="p-3.5 space-y-2.5">
                {[
                  ['Not one giant agent', 'Specialized modules continuously feed each other — each owns one job.'],
                  ['Learning is gated', 'OBSERVE → RECORD → ANALYZE → BACKTEST → VALIDATE → PAPER → APPROVE → DEPLOY.'],
                  ['No silent mutation', 'Strategy logic is never auto-rewritten; every deploy bumps a version with rollback.'],
                  ['Immutable facts', 'RotationEvents and closed-trade P&L are append-only audit anchors.'],
                  ['Shadow fairness', 'STANDBY strategies shadow live price so ranking compares like-for-like.'],
                  ['Risk is a veto', 'The Risk Engine can stop everything; nothing else can override it.'],
                ].map(([t, d]) => (
                  <div key={t} className="flex gap-3">
                    <span className="text-acc mt-0.5"><I n="check" s={13} /></span>
                    <div><div className="text-[12px] text-ink font-medium">{t}</div><div className="text-[10.5px] text-faint leading-relaxed">{d}</div></div>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel hud className="border-warn/30">
              <div className="p-3.5 flex gap-3">
                <span className="text-warn mt-0.5"><I n="alert" s={15} /></span>
                <p className="text-[10.5px] text-faint leading-relaxed">
                  <span className="font-disp font-bold text-warn tracking-wider">DISCLAIMER —</span> research prototype, not financial advice. No profit guarantee.
                  Simulated market data. Paper mode is the default and live routing remains simulated in this build.
                </p>
              </div>
            </Panel>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

/* ================= SETTINGS ================= */
export function SettingsView() {
  const { s, d } = useApp();
  const [liveModal, setLiveModal] = useState(false);
  const [resetModal, setResetModal] = useState(false);
  const [typed, setTyped] = useState('');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const set = s.settings;

  useEffect(() => {
    setSavedAt(Date.now());
  }, [set]);

  const Slider = ({ k, label, min, max, step, fmt, hint }: { k: keyof typeof set; label: string; min: number; max: number; step: number; fmt: (v: number) => string; hint: string }) => {
    const v = set[k] as number;
    return (
      <div>
        <div className="flex justify-between mb-1">
          <span className="text-[11px] text-dim">{label} <span className="text-[9px] text-faint num">· {hint}</span></span>
          <span className="num text-[11px] text-acc font-semibold">{fmt(v)}</span>
        </div>
        <input type="range" min={min} max={max} step={step} value={v}
          onChange={(e) => d({ type: 'SET_SETTINGS', patch: { [k]: +e.target.value } })}
          className="w-full" style={{ ['--fill' as never]: `${((v - min) / (max - min)) * 100}%` }} />
      </div>
    );
  };

  const exportState = () => {
    const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), settings: s.settings, closedTrades: s.closed.length, rotations: s.rotations }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'jarvis-omega-state.json'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-12 gap-3">
      <Reveal className="col-span-12 lg:col-span-4">
        <Panel corners hud className={set.mode === 'LIVE' ? 'border-down/50' : ''}>
          <PHead icon="gear" title="Execution Mode" right={savedAt && <span className="num text-[9px] text-up flex items-center gap-1"><I n="check" s={10} />saved · localStorage</span>} />
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => set.mode !== 'PAPER' && d({ type: 'SET_MODE', mode: 'PAPER' })}
                className={`border rounded-[4px] p-3.5 text-left transition-all ${set.mode === 'PAPER' ? 'border-acc/70 bg-acc/8 shadow-[0_0_16px_rgba(79,217,232,0.12)]' : 'border-line hover:border-line2'}`}>
                <div className={`font-disp font-bold text-[13px] tracking-[0.14em] ${set.mode === 'PAPER' ? 'text-acc' : 'text-faint'}`}>PAPER</div>
                <div className="text-[9.5px] text-faint mt-1">simulator routing · default</div>
              </button>
              <button onClick={() => { if (set.mode !== 'LIVE') { setTyped(''); setLiveModal(true); } }}
                className={`border rounded-[4px] p-3.5 text-left transition-all ${set.mode === 'LIVE' ? 'border-down/70 bg-down/8 shadow-[0_0_16px_rgba(244,88,107,0.15)]' : 'border-line hover:border-down/40'}`}>
                <div className={`font-disp font-bold text-[13px] tracking-[0.14em] ${set.mode === 'LIVE' ? 'text-down' : 'text-faint'}`}>LIVE</div>
                <div className="text-[9.5px] text-faint mt-1">armed · gated · typed confirm</div>
              </button>
            </div>
            {set.mode === 'LIVE' && (
              <div className="border border-down/40 bg-down/5 rounded-[4px] px-3 py-2.5 text-[10.5px] text-down leading-relaxed flex gap-2">
                <I n="alert" s={13} c="shrink-0 mt-0.5" /> Live mode armed. Hard gates remain enforced; this prototype still simulates fills.
              </div>
            )}
            <div className="border-t border-line/60 pt-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-dim">Interface motion</div>
                <div className="text-[9px] text-faint">ticker, pulses, scanlines</div>
              </div>
              <Toggle on={set.motion} onChange={(v) => d({ type: 'SET_SETTINGS', patch: { motion: v } })} />
            </div>
            <div className="border-t border-line/60 pt-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-dim">Learning auto-approve</div>
                <div className="text-[9px] text-faint">rules self-write after 6-tick review · rotations stay manual</div>
              </div>
              <Toggle on={set.autoApproveLearning} onChange={(v) => d({ type: 'SET_SETTINGS', patch: { autoApproveLearning: v } })} />
            </div>
            <div className={`border rounded-[4px] px-3 py-2.5 flex items-center justify-between ${set.autoUpgrade ? 'border-up/40 bg-up/5' : 'border-line/70 bg-panel2/30'}`}>
              <div>
                <div className={`text-[11px] ${set.autoUpgrade ? 'text-up' : 'text-dim'}`}>Autonomous self-upgrade</div>
                <div className="text-[9px] text-faint">rules self-write · rotations pass 12 gates + review + rollback · minScore 70–85 (sample≥30, WR≥75% windows, 24h cd) — risk/sizing manual</div>
              </div>
              <Toggle on={set.autoUpgrade} onChange={(v) => d({ type: 'SET_SETTINGS', patch: { autoUpgrade: v } })} />
            </div>
          </div>
        </Panel>
      </Reveal>

      <Reveal className="col-span-12 lg:col-span-5" d={70}>
        <Panel hud className="h-full">
          <PHead icon="gate" title="Validator & Risk Thresholds" right={<Badge tone="acc">hot-reload to gates</Badge>} />
          <div className="p-4 space-y-4">
            <Slider k="minScore" label="Minimum setup score" min={50} max={95} step={1} fmt={(v) => `${v}`} hint="below → NO TRADE" />
            <Slider k="minRR" label="Minimum reward : risk" min={1} max={4} step={0.1} fmt={(v) => `${v.toFixed(1)}R`} hint="reject weaker setups" />
            <Slider k="riskPct" label="Risk per trade" min={0.1} max={2} step={0.05} fmt={(v) => `${v.toFixed(2)}%`} hint="of equity" />
            <Slider k="dailyLossPct" label="Daily loss limit" min={1} max={6} step={0.25} fmt={(v) => `${v.toFixed(2)}%`} hint="breach → risk lock" />
            <Slider k="maxOpen" label="Max open positions" min={1} max={6} step={1} fmt={(v) => `${v}`} hint="concurrent slots" />
            <Slider k="cooldownTicks" label="Revenge cooldown" min={4} max={24} step={1} fmt={(v) => `${v} ticks`} hint="after 2 straight losses" />
            <Slider k="newsBlackout" label="News blackout window" min={5} max={45} step={5} fmt={(v) => `${v}m`} hint="pre HIGH-impact" />
          </div>
        </Panel>
      </Reveal>

      <Reveal className="col-span-12 lg:col-span-3" d={120}>
        <div className="space-y-3">
          <Panel hud>
            <PHead icon="db" title="Persistence" />
            <div className="p-3.5 space-y-2 text-[10.5px] text-faint">
              <div className="flex justify-between"><span>key</span><span className="num text-dim">{LS_KEY}</span></div>
              <div className="flex justify-between"><span>scope</span><span className="text-dim">settings + thresholds</span></div>
              <div className="flex justify-between"><span>last write</span><span className="num text-up">{savedAt ? new Date(savedAt).toISOString().slice(11, 19) : '—'}</span></div>
              <p className="pt-1 leading-relaxed">Thresholds reload into the validator and risk engine instantly; the demo ledger reseeds each boot by design.</p>
            </div>
          </Panel>
          <Panel hud>
            <PHead icon="download" title="Data Operations" />
            <div className="p-3.5 space-y-2">
              <Btn className="w-full" onClick={exportState}><I n="download" s={11} /> Export state JSON</Btn>
              <Btn tone="danger" className="w-full" onClick={() => { setTyped(''); setResetModal(true); }}><I n="refresh" s={11} /> Reset demo state</Btn>
            </div>
          </Panel>
          <Panel hud>
            <div className="p-3.5 grid grid-cols-2 gap-y-1.5 text-[10px] num text-faint">
              <span>build</span><span className="text-dim text-right">omega-2.4.1</span>
              <span>scoring</span><span className="text-dim text-right">sc-2.4.1</span>
              <span>tick</span><span className="text-dim text-right">#{s.t} · {num(1.4, 1)}s</span>
              <span>entities</span><span className="text-dim text-right">12 tracked</span>
            </div>
          </Panel>
        </div>
      </Reveal>

      <Modal open={liveModal} onClose={() => setLiveModal(false)} title="Arm Live Mode" icon="alert" w={440}>
        <p className="text-[12px] text-dim leading-relaxed">
          LIVE arms production routing semantics: the risk engine veto stays absolute and every deploy remains gated.
          In this research build, fills are still simulated — no real orders leave the machine.
        </p>
        <div className="mt-3">
          <div className="label mb-1.5">Type <span className="text-down">ENABLE LIVE</span> to arm</div>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ENABLE LIVE"
            className="w-full bg-bg1 border border-line rounded-[4px] px-3 py-2 num text-[12px] tracking-[0.2em]" />
        </div>
        <div className="mt-4 flex gap-2 justify-end">
          <Btn onClick={() => setLiveModal(false)}>Cancel</Btn>
          <Btn tone="danger" disabled={typed !== 'ENABLE LIVE'} onClick={() => { d({ type: 'SET_MODE', mode: 'LIVE' }); setLiveModal(false); }}>
            <I n="alert" s={11} /> Arm live
          </Btn>
        </div>
      </Modal>

      <Modal open={resetModal} onClose={() => setResetModal(false)} title="Reset Demo State" icon="refresh" w={420}>
        <p className="text-[12px] text-dim leading-relaxed">Reseeds the market, strategy universe, journal and audit trail. Saved settings are cleared and restored to defaults.</p>
        <div className="mt-3">
          <div className="label mb-1.5">Type <span className="text-down">RESET</span> to confirm</div>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="RESET"
            className="w-full bg-bg1 border border-line rounded-[4px] px-3 py-2 num text-[12px] tracking-[0.2em]" />
        </div>
        <div className="mt-4 flex gap-2 justify-end">
          <Btn onClick={() => setResetModal(false)}>Cancel</Btn>
          <Btn tone="danger" disabled={typed !== 'RESET'} onClick={() => { d({ type: 'RESET' }); setResetModal(false); }}>
            <I n="refresh" s={11} /> Reset everything
          </Btn>
        </div>
      </Modal>
    </div>
  );
}

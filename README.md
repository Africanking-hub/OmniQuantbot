# JARVIS OMEGA — Trading Intelligence OS

A multi-engine trading intelligence system, not one giant trading agent. Specialized modules
continuously feed each other; the system improves only through the gated loop:

**OBSERVE → RECORD → ANALYZE → BACKTEST → VALIDATE → PAPER → APPROVE → DEPLOY**

## Engines

| Engine | Job |
|---|---|
| Market Data | FX · crypto · indices · commodities — **live Binance WS for BTC/ETH**, sim fallback with auto-reconnect, L2 depth ladder |
| Market Scanner | 24/7 setups: breakouts, sweeps, armed→triggered lifecycle |
| Price Action Intel | BOS / CHoCH, S/R, liquidity, order blocks, FVG (data-derived chart overlays) |
| News & Sentiment | Economic calendar, fear/greed, impact score → sizing & blackouts |
| Decision Brain | Regime-aware BUY / SELL / NO TRADE with sub-engine votes + explanation |
| Signal Validator | min score · regime allowlist · news filter · min RR — every decision recorded |
| Strategy Universe | Versioned strategies, params, allowed regimes, risk profile (`ACTIVE/STANDBY/PAPER/RETIRED/CANDIDATE`) |
| Backtest Lab | Walk-forward, OOS, Monte Carlo ×2000, sensitivity grid, cost model |
| Ranker | Composite per regime (PF + expectancy-R + Sharpe + WF stability + sample − DD/OOS penalties), snapshots with `scoring_version` |
| Auto-Rotator | Proposes/executes only on margin ≥ 0.06, sample ≥ 150, OOS ≤ 15%, paper ≥ 30, cooldown, no risk-lock — immutable RotationEvents |
| Risk Engine | risk%, daily-loss lock, max open, min RR, no revenge, no chase — a veto nothing overrides |
| Execution | Partials at TP1, stop-to-BE, trail at TP2, flatten at TP3 |
| Memory | Working (decaying) + Procedural (rules) + Historical trade DB (`strategy_full_id`, `rotation_event_id`, tags) |
| Learning | Insights → ProceduralRules. **Autonomous mode (hardened):** rules self-write; rotations must pass a **12-gate protocol** (6-tick review, margin, sample ≥ 150, +expectancy, PF ≥ 1.5, DD ≤ 20%, OOS ≤ 15%, no cross-regime degradation, backtest+paper validation, risk params unchanged, policy clear, immutable audit) plus a live rollback watch; **only minScore** re-tunes (70–85 floor, ≥30-trade sample, WR ≥ 75% across rolling windows, ≈24h cooldown, auto-rollback). Risk %, sizing & destructive actions are manual-only. |

Market structure is **measured, not guessed**: regimes are re-classified from candle statistics (Kaufman efficiency ratio + range expansion), news releases apply decaying ATR-scaled impulses to the specific symbols they affect, and a rolling 60-tick **correlation matrix** feeds concentration warnings into the risk engine. Strategy equity curves drift with live shadow/paper performance and are benchmarked against NAS100 buy&hold (α chip). All engine events persist in a **notification center** drawer.

## Regime policy

`TRENDING/EXPANSION → trend & breakout · RANGING → mean reversion · HIGH_VOL → reduced risk · UNCLEAR → NO TRADE`

## Hard rules (never auto-tuned)

- daily loss > limit → **risk lock**, all entries blocked
- setup score < threshold → NO TRADE
- RR < min_rr → reject
- HIGH-impact news blackout, max-open cap, revenge cooldown

## UI

Dark fintech HUD · 12 modules: Command Center, Terminal (multi-symbol candles + L2 depth + MTF confluence + order ticket),
Scanner, Brain, Strategy Arena, Backtest Lab, Risk, Memory (journal filters + CSV export), Learning Loop (self-upgrade engine),
Execution, Architecture, Settings · Paper/Live gating with typed arm · ⌘K command palette · live ticker · localStorage persistence.

## Backend handoff

- `docs/schema.sql` — Postgres DDL for all core entities (JSONB params/metrics, immutable `rotation_event`,
  trigger-frozen closed-trade P&L, paper-mode default).
- Next phase: API (`POST /signals`, `POST /trades`, `GET /ranks`, `POST /rotations/:id/approve`) against the
  same state contract in `src/engine/types.ts`; swap the local reducer for the API client.

## Run

```
npm install
npm run dev      # local
npm run build    # production
```

## Disclaimer

Research prototype. **Not financial advice. No profit guarantee.** Market data is simulated except the
BTC/ETH public Binance feed; all fills are simulated and nothing is routed to a broker.

-- ============================================================
-- JARVIS OMEGA — Trading Intelligence OS
-- Postgres DDL · core entities (mirrors src/engine/types.ts)
-- Conventions: JSONB for flexible params/metrics · append-only
-- audit tables · paper mode default · no silent live mutation
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE regime_t        AS ENUM ('TRENDING','RANGING','EXPANSION','HIGH_VOL','UNCLEAR');
CREATE TYPE direction_t     AS ENUM ('LONG','SHORT');
CREATE TYPE strat_status_t  AS ENUM ('ACTIVE','STANDBY','PAPER','RETIRED','CANDIDATE');
CREATE TYPE risk_profile_t  AS ENUM ('LOW','MED','AGGRO');
CREATE TYPE rotation_status AS ENUM ('PROPOSED','EXECUTED','REJECTED');
CREATE TYPE verdict_t       AS ENUM ('EXECUTED','REJECTED');
CREATE TYPE rule_status_t   AS ENUM ('ACTIVE','PROPOSED','ARCHIVED');
CREATE TYPE insight_kind_t  AS ENUM ('EDGE','DECAY','ANOMALY','REGIME');

-- ---------- Strategy Universe (versioned, never mutated in place) ----------
CREATE TABLE strategy (
  id              text PRIMARY KEY,
  version         int  NOT NULL DEFAULT 1,
  name            text NOT NULL,
  family          text NOT NULL,
  status          strat_status_t NOT NULL DEFAULT 'CANDIDATE',
  allowed_regimes regime_t[] NOT NULL,
  risk_profile    risk_profile_t NOT NULL DEFAULT 'MED',
  params          jsonb NOT NULL DEFAULT '{}',          -- flexible strategy params
  metrics         jsonb NOT NULL DEFAULT '{}',          -- pf, expR, sharpe, wr, maxDD, oosDeg, wfStab...
  shadow_pnl      numeric(14,2) NOT NULL DEFAULT 0,     -- STANDBY shadow ledger (fair ranking)
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, version)
);

-- ---------- Backtest Lab ----------
CREATE TABLE backtest_report (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id     text NOT NULL REFERENCES strategy(id),
  strategy_version int NOT NULL,
  scoring_version text NOT NULL,
  metrics         jsonb NOT NULL,                        -- pf, expR, sharpe, wr, maxDD, trades, oosDeg, wfStab
  walk_forward    jsonb NOT NULL DEFAULT '[]',           -- per-window IS/OOS results
  monte_carlo     jsonb NOT NULL DEFAULT '{}',           -- percentiles, permutations
  sensitivity     jsonb NOT NULL DEFAULT '{}',           -- SL x TP grid
  costs           jsonb NOT NULL DEFAULT '{}',           -- spread model, commission, slippage
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------- Ranker ----------
CREATE TABLE rank_snapshot (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_version text NOT NULL,
  weights         jsonb NOT NULL,                        -- profit_factor, expectancy_R, sharpe, ...
  by_regime       jsonb NOT NULL,                        -- { TRENDING: { stratId: score, ... }, ... }
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------- Rotations — IMMUTABLE audit anchor ----------
CREATE TABLE rotation_event (
  id              text PRIMARY KEY,
  tick            bigint NOT NULL,
  regime          regime_t NOT NULL,
  from_strategy   text NOT NULL,
  from_version    int NOT NULL,
  to_strategy     text NOT NULL,
  to_version      int NOT NULL,
  margin          numeric(8,4) NOT NULL,
  oos_deg         numeric(6,2) NOT NULL,
  paper_trades    int NOT NULL,
  cooldown_ok     boolean NOT NULL,
  status          rotation_status NOT NULL,
  approver        text,                                  -- OPERATOR | LEARNING-Ω
  created_at      timestamptz NOT NULL DEFAULT now()
);
-- immutability: no UPDATE/DELETE path; append-only by policy
CREATE RULE rotation_no_update AS ON UPDATE TO rotation_event DO INSTEAD NOTHING;
CREATE RULE rotation_no_delete AS ON DELETE TO rotation_event DO INSTEAD NOTHING;

-- ---------- Signals ----------
CREATE TABLE signal_record (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol          text NOT NULL,
  direction       direction_t NOT NULL,
  setup           text NOT NULL,
  strategy_id     text NOT NULL,
  score           numeric(5,2) NOT NULL,
  rr              numeric(5,2) NOT NULL,
  entry_px        numeric(18,8) NOT NULL,
  stop_px         numeric(18,8) NOT NULL,
  targets_px      numeric(18,8)[3] NOT NULL,
  regime          regime_t NOT NULL,
  verdict         verdict_t NOT NULL,
  reject_reason   text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ---------- Trades — closed P&L IMMUTABLE ----------
CREATE TABLE trade_record (
  id                 text PRIMARY KEY,
  symbol             text NOT NULL,
  direction          direction_t NOT NULL,
  strategy_full_id   text NOT NULL,                      -- e.g. vwap-fade@v4
  rotation_event_id  text REFERENCES rotation_event(id), -- lineage
  entry_px           numeric(18,8) NOT NULL,
  stop_init_px       numeric(18,8) NOT NULL,
  targets_px         numeric(18,8)[3] NOT NULL,
  risk_amount        numeric(14,2) NOT NULL,
  status             text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED')),
  exit_px            numeric(18,8),
  r_multiple         numeric(8,3),
  pnl                numeric(14,2),                      -- immutable once CLOSED
  tags               text[] NOT NULL DEFAULT '{}',
  opened_at          timestamptz NOT NULL DEFAULT now(),
  closed_at          timestamptz
);
-- freeze P&L on close: block changes to pnl/r_multiple/exit once closed
CREATE OR REPLACE FUNCTION freeze_closed_trade() RETURNS trigger AS $$
BEGIN
  IF OLD.status = 'CLOSED' AND (
       NEW.pnl IS DISTINCT FROM OLD.pnl
    OR NEW.r_multiple IS DISTINCT FROM OLD.r_multiple
    OR NEW.exit_px IS DISTINCT FROM OLD.exit_px
  ) THEN
    RAISE EXCEPTION 'closed-trade P&L is immutable';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_freeze_closed_trade
  BEFORE UPDATE ON trade_record
  FOR EACH ROW EXECUTE FUNCTION freeze_closed_trade();

-- ---------- Market context ----------
CREATE TABLE market_context_snapshot (
  id          bigserial PRIMARY KEY,
  regimes     jsonb NOT NULL,          -- per-symbol regime + confidence
  sentiment   numeric(5,2) NOT NULL,
  news_impact numeric(5,2) NOT NULL,
  vol_index   numeric(6,2) NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- Memory ----------
CREATE TABLE working_memory (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL,
  body        text NOT NULL,
  ttl_ticks   int NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE insight (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        insight_kind_t NOT NULL,
  body        text NOT NULL,
  confidence  numeric(4,3) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  source      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE procedural_rule (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope           text NOT NULL,
  body            text NOT NULL,
  status          rule_status_t NOT NULL DEFAULT 'PROPOSED',
  source_insight  uuid REFERENCES insight(id),
  approved_by     text,                -- OPERATOR | LEARNING-Ω (autonomous mode)
  created_at      timestamptz NOT NULL DEFAULT now(),
  decided_at      timestamptz
);

-- ---------- Paper runs ----------
CREATE TABLE paper_run (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id  text NOT NULL REFERENCES strategy(id),
  fills        jsonb NOT NULL DEFAULT '[]',
  slippage     jsonb NOT NULL DEFAULT '{}',
  shadow_pnl   numeric(14,2) NOT NULL DEFAULT 0,
  started_at   timestamptz NOT NULL DEFAULT now(),
  ended_at     timestamptz
);

-- ---------- Operator settings (paper mode default enforced at app layer) ----------
CREATE TABLE settings (
  id                      int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mode                    text NOT NULL DEFAULT 'PAPER' CHECK (mode IN ('PAPER','LIVE')),
  min_score               numeric(5,2) NOT NULL DEFAULT 72,
  min_rr                  numeric(4,2) NOT NULL DEFAULT 2.0,
  risk_pct                numeric(5,3) NOT NULL DEFAULT 0.75,
  daily_loss_pct          numeric(5,3) NOT NULL DEFAULT 3.0,
  max_open                int NOT NULL DEFAULT 3,
  cooldown_ticks          int NOT NULL DEFAULT 10,
  news_blackout_min       int NOT NULL DEFAULT 20,
  auto_approve_learning   boolean NOT NULL DEFAULT true,
  auto_upgrade            boolean NOT NULL DEFAULT true,
  updated_at              timestamptz NOT NULL DEFAULT now()
);
INSERT INTO settings DEFAULT VALUES;

CREATE INDEX idx_signal_time     ON signal_record (created_at DESC);
CREATE INDEX idx_trade_closed    ON trade_record (closed_at DESC) WHERE status = 'CLOSED';
CREATE INDEX idx_rotation_time   ON rotation_event (created_at DESC);
CREATE INDEX idx_rank_time       ON rank_snapshot (created_at DESC);
CREATE INDEX idx_context_time    ON market_context_snapshot (created_at DESC);

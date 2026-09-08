export type Regime = 'TRENDING' | 'RANGING' | 'EXPANSION' | 'HIGH_VOL' | 'UNCLEAR';
export type Dir = 'LONG' | 'SHORT';
export type StratStatus = 'ACTIVE' | 'STANDBY' | 'PAPER' | 'RETIRED' | 'CANDIDATE';
export type RiskProfile = 'LOW' | 'MED' | 'AGGRO';

export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }

export interface SymbolState {
  sym: string; name: string; cls: string; dp: number;
  price: number; prev: number; dayOpen: number; spread: number; atr: number;
  candles: Candle[]; regime: Regime; regimeConf: number; trend: 1 | -1; anchor: number;
  rets: number[]; shockLeft: number; shockPer: number;
  liveSym: string | null; liveRef: number | null; liveRebased: boolean;
}

export interface FeedState {
  status: 'LIVE' | 'RECONNECTING' | 'SIM';
  live: Record<string, number>;
  lastMsg: number;
  reconnects: number;
  uptimeStart: number;
}

export interface StrategyMetrics {
  pf: number; expR: number; sharpe: number; wr: number; maxDD: number;
  trades: number; oosDeg: number; wfStab: number; paperTrades: number;
}

export interface Strategy {
  id: string; name: string; role: string; version: number; status: StratStatus; family: string;
  allowedRegimes: Regime[]; risk: RiskProfile; params: Record<string, number>;
  m: StrategyMetrics; shadowPnl: number; equityCurve: number[];
  scores: Partial<Record<Regime, number>>;
}

export interface Trade {
  id: string; time: number; sym: string; dir: Dir;
  stratId: string; strategyFullId: string; rotationId: string | null;
  entry: number; sl: number; slInit: number; tp: [number, number, number];
  risk: number; qty: number;
  status: 'OPEN' | 'CLOSED';
  rNow: number; uPnl: number; locked: number; partials: number;
  be: boolean; trailed: boolean; stage: 'ENTRY' | 'TP1' | 'RUNNER' | 'DONE'; age: number;
  closeTime?: number; exit?: number; r?: number; pnl?: number; tags: string[];
}

export interface SignalRecord {
  id: string; time: number; sym: string; dir: Dir; setup: string; stratId: string;
  score: number; rr: number; entry: number; sl: number; tp: [number, number, number];
  regime: Regime; verdict: 'EXECUTED' | 'REJECTED'; reason?: string;
}

export interface RankSnapshot {
  id: string; time: number; scoringVersion: string;
  weights: Record<string, number>;
  tops: Record<Regime, { stratId: string; score: number }>;
  byStrategy: Record<string, Partial<Record<Regime, number>>>;
}

export interface RotationEvent {
  id: string; tick: number; time: number; regime: Regime;
  fromId: string; fromVer: number; toId: string; toVer: number;
  margin: number; oos: number; paper: number; coolOk: boolean;
  status: 'PROPOSED' | 'EXECUTED' | 'REJECTED'; approver: string | null;
}

export interface Insight {
  id: string; time: number; kind: 'EDGE' | 'DECAY' | 'ANOMALY' | 'REGIME';
  text: string; conf: number; source: string;
}

export interface ProceduralRule {
  id: string; time: number; text: string; scope: string;
  status: 'ACTIVE' | 'PROPOSED' | 'ARCHIVED'; from: string | null;
  propTick?: number;
}

export interface NewsItem {
  id: string; time: number; cur: string; event: string;
  impact: 'HIGH' | 'MED' | 'LOW'; forecast: string; previous: string;
  actual: string | null; mins: number; syms: string[];
}

export interface Notif { id: string; time: number; level: 'info' | 'ok' | 'warn' | 'crit'; text: string; read: boolean }

export interface TuneEntry {
  id: string; tick: number; time: number; param: 'minScore';
  from: number; to: number;
  status: 'LIVE' | 'CONFIRMED' | 'ROLLED_BACK';
  reason: string;
}

export interface WorkingMem {
  id: string; time: number; kind: string; text: string; ttl: number; max: number;
}

export interface ActivityItem {
  id: string; time: number; level: 'info' | 'ok' | 'warn' | 'crit';
  text: string; module: string;
}

export interface FundamentalData {
  sym: string;
  gdpGrowth: number;
  inflation: number;
  interestRate: number;
  unemployment: number;
  tradeBalance: number;
  centralBank: string;
  policy: 'HAWKISH' | 'DOVISH' | 'NEUTRAL';
  score: number;
}

export interface StressTestResult {
  scenario: string;
  impact: number;
  probability: number;
  maxDrawdown: number;
  recoveryDays: number;
}

export interface PortfolioMetrics {
  totalExposure: number;
  netExposure: number;
  grossExposure: number;
  var95: number;
  var99: number;
  cvar95: number;
  correlation: number[][];
  concentration: number;
}

export interface RedFlag {
  id: string;
  time: number;
  severity: 'LOW' | 'MED' | 'HIGH' | 'CRITICAL';
  category: string;
  message: string;
  affectedSymbols: string[];
}

export interface AnalystReport {
  id: string;
  time: number;
  analyst: string;
  verdict: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  confidence: number;
  keyPoints: string[];
  risks: string[];
}

export interface Toast { id: string; level: 'info' | 'ok' | 'warn' | 'crit'; text: string }

export interface ScanRow {
  id: string; sym: string; setup: string; dir: Dir; score: number; rr: number;
  regime: Regime; fit: boolean; status: 'WATCH' | 'ARMED' | 'TRIGGERED' | 'SPENT';
  age: number; newsRisk: 'LOW' | 'ELEV' | 'HIGH';
}

export interface Settings {
  mode: 'PAPER' | 'LIVE';
  minScore: number; minRR: number; riskPct: number; dailyLossPct: number;
  maxOpen: number; cooldownTicks: number; newsBlackout: number; motion: boolean;
  autoApproveLearning: boolean; autoUpgrade: boolean;
}

export interface UiState { view: string; termSym: string }

export interface AppState {
  t: number;
  equityBase: number; realizedToday: number; equityHist: number[]; lossHist: number[];
  symbols: SymbolState[];
  strategies: Strategy[];
  open: Trade[]; closed: Trade[];
  signals: SignalRecord[];
  scan: ScanRow[];
  ranks: RankSnapshot[];
  rotations: RotationEvent[];
  insights: Insight[];
  rules: ProceduralRule[];
  news: NewsItem[];
  sentiment: number; newsImpact: number; volIndex: number;
  memory: WorkingMem[];
  activity: ActivityItem[];
  settings: Settings;
  riskLocked: boolean; lockReason: string | null; lockTick: number;
  consLosses: number; cooldownLeft: number; tuneVer: number;
  tuneLog: TuneEntry[];
  toasts: Toast[]; notifs: Notif[]; benchHist: number[];
  feed: FeedState;
  ui: UiState;
  
  // Analyst modules
  fundamentals: FundamentalData[];
  stressTests: StressTestResult[];
  portfolio: PortfolioMetrics;
  redFlags: RedFlag[];
  analystReports: AnalystReport[];
}

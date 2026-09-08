import { useState } from 'react';
import { useApp } from '../store';
import { Panel, PHead, Badge, Bar, Tabs, KV, I } from '../components/ui';
import { money, num } from '../engine/sim';

export default function Analysts() {
  const { s } = useApp();
  const [tab, setTab] = useState('fundamental');

  const tabs = [
    { k: 'fundamental', label: 'Fundamental', icon: 'book' },
    { k: 'technical', label: 'Technical', icon: 'candle' },
    { k: 'quant', label: 'Quant', icon: 'cpu' },
    { k: 'news', label: 'News', icon: 'alert' },
    { k: 'risk', label: 'Risk Manager', icon: 'shield' },
    { k: 'portfolio', label: 'Portfolio', icon: 'layers' },
    { k: 'stress', label: 'Stress Test', icon: 'target' },
    { k: 'downside', label: 'Downside', icon: 'alert' },
    { k: 'position', label: 'Position Risk', icon: 'bolt' },
    { k: 'rules', label: 'Rules Check', icon: 'gate' },
    { k: 'flags', label: 'Red Flags', icon: 'alert' },
    { k: 'reports', label: 'Reports', icon: 'book' },
  ];

  return (
    <div className="space-y-3">
      <Panel corners hud>
        <PHead icon="cpu" title="Institutional Analyst Desk — 12 Specialized Modules" right={
          <Badge tone="acc">{s.redFlags.length} flags · {s.analystReports.length} reports</Badge>
        } />
        <div className="p-3">
          <Tabs val={tab} onChange={setTab} items={tabs} className="flex-wrap" />
        </div>
      </Panel>

      {tab === 'fundamental' && <FundamentalPanel />}
      {tab === 'technical' && <TechnicalPanel />}
      {tab === 'quant' && <QuantPanel />}
      {tab === 'news' && <NewsPanel />}
      {tab === 'risk' && <RiskManagerPanel />}
      {tab === 'portfolio' && <PortfolioPanel />}
      {tab === 'stress' && <StressTestPanel />}
      {tab === 'downside' && <DownsidePanel />}
      {tab === 'position' && <PositionRiskPanel />}
      {tab === 'rules' && <RulesCheckPanel />}
      {tab === 'flags' && <RedFlagsPanel />}
      {tab === 'reports' && <ReportsPanel />}
    </div>
  );
}

function FundamentalPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="book" title="Fundamental Analysis — Economic Indicators & Central Bank Policy" />
      <div className="p-4 grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {s.fundamentals.map(f => (
          <div key={f.sym} className="border border-line/70 rounded-[4px] p-3 bg-panel2/30">
            <div className="flex items-center justify-between mb-2">
              <span className="font-disp font-semibold text-[13px] tracking-wider">{f.sym}</span>
              <Badge tone={f.policy === 'HAWKISH' ? 'up' : f.policy === 'DOVISH' ? 'down' : 'info'}>{f.policy}</Badge>
            </div>
            <div className="space-y-1">
              <KV k="Central Bank" v={f.centralBank} />
              <KV k="GDP Growth" v={`${f.gdpGrowth}%`} />
              <KV k="Inflation" v={`${f.inflation}%`} />
              <KV k="Interest Rate" v={`${f.interestRate}%`} />
              <KV k="Unemployment" v={`${f.unemployment}%`} />
              <KV k="Trade Balance" v={`$${f.tradeBalance}B`} />
              <div className="pt-2">
                <div className="label !text-[8px] mb-1">Fundamental Score</div>
                <Bar v={f.score} max={100} tone={f.score > 60 ? 'up' : f.score > 40 ? 'warn' : 'down'} h={5} />
                <div className="num text-[9px] text-faint mt-0.5">{f.score}/100</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function TechnicalPanel() {
  const { s } = useApp();
  const setups = s.scan.filter(r => r.score > 70);
  return (
    <Panel hud>
      <PHead icon="candle" title="Technical Analysis — Multi-Timeframe & Pattern Recognition" />
      <div className="p-4 space-y-3">
        <div className="grid md:grid-cols-3 gap-3">
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">Active Setups</div>
            <div className="num text-[24px] font-semibold text-acc">{setups.length}</div>
            <div className="text-[10px] text-faint">score &gt; 70</div>
          </div>
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">Avg Setup Score</div>
            <div className="num text-[24px] font-semibold text-up">
              {setups.length > 0 ? (setups.reduce((sum, r) => sum + r.score, 0) / setups.length).toFixed(1) : '0'}
            </div>
            <div className="text-[10px] text-faint">out of 100</div>
          </div>
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">Regime Distribution</div>
            <div className="num text-[14px] font-semibold text-ink">
              {s.symbols.filter(z => z.regime === 'TRENDING').length}T / {s.symbols.filter(z => z.regime === 'RANGING').length}R
            </div>
            <div className="text-[10px] text-faint">trending / ranging</div>
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Top Setups</div>
          <div className="space-y-1.5">
            {setups.slice(0, 5).map(r => (
              <div key={r.id} className="flex items-center justify-between text-[11px]">
                <span className="text-dim">{r.sym} · {r.setup}</span>
                <Badge tone={r.dir === 'LONG' ? 'up' : 'down'}>{r.dir}</Badge>
                <span className="num text-acc">{r.score.toFixed(0)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function QuantPanel() {
  const { s } = useApp();
  const recent = s.closed.slice(0, 20);
  const avgR = recent.length > 0 ? recent.reduce((sum, t) => sum + (t.r || 0), 0) / recent.length : 0;
  const winRate = recent.length > 0 ? (recent.filter(t => (t.r || 0) > 0).length / recent.length) * 100 : 0;
  
  return (
    <Panel hud>
      <PHead icon="cpu" title="Quantitative Analysis — Statistical Models & Factor Analysis" />
      <div className="p-4 grid md:grid-cols-2 gap-3">
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Performance Metrics</div>
          <div className="space-y-1">
            <KV k="Avg R-Multiple (20)" v={`${avgR >= 0 ? '+' : ''}${avgR.toFixed(2)}R`} />
            <KV k="Win Rate (20)" v={`${winRate.toFixed(1)}%`} />
            <KV k="Total Trades" v={s.closed.length} />
            <KV k="Profit Factor" v={s.strategies[0]?.m.pf.toFixed(2) || 'N/A'} />
            <KV k="Sharpe Ratio" v={s.strategies[0]?.m.sharpe.toFixed(2) || 'N/A'} />
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Statistical Edge</div>
          <div className="space-y-1">
            <KV k="Expectancy" v={`${s.strategies[0]?.m.expR.toFixed(2) || '0'}R`} />
            <KV k="Max Drawdown" v={`-${s.strategies[0]?.m.maxDD.toFixed(1) || '0'}%`} />
            <KV k="Walk-Forward Stability" v={s.strategies[0]?.m.wfStab.toFixed(2) || '0'} />
            <KV k="OOS Degradation" v={`${s.strategies[0]?.m.oosDeg || '0'}%`} />
            <KV k="Paper Trades" v={s.strategies[0]?.m.paperTrades || '0'} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function NewsPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="alert" title="News Analyst — Sentiment & Event Impact Scoring" />
      <div className="p-4 space-y-3">
        <div className="grid md:grid-cols-3 gap-3">
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">Market Sentiment</div>
            <div className={`num text-[24px] font-semibold ${s.sentiment > 60 ? 'text-up' : s.sentiment > 40 ? 'text-warn' : 'text-down'}`}>
              {s.sentiment.toFixed(1)}
            </div>
            <Bar v={s.sentiment} max={100} tone={s.sentiment > 60 ? 'up' : s.sentiment > 40 ? 'warn' : 'down'} h={5} className="mt-2" />
          </div>
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">News Impact Score</div>
            <div className="num text-[24px] font-semibold text-acc">{s.newsImpact.toFixed(1)}</div>
            <div className="text-[10px] text-faint mt-1">out of 100</div>
          </div>
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-1">High Impact Events</div>
            <div className="num text-[24px] font-semibold text-warn">
              {s.news.filter(n => n.impact === 'HIGH').length}
            </div>
            <div className="text-[10px] text-faint mt-1">within 24h</div>
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Upcoming Events</div>
          <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
            {s.news.slice(0, 8).map(n => (
              <div key={n.id} className="flex items-center justify-between text-[11px] border-b border-line/40 pb-1">
                <span className="text-dim">{n.cur} · {n.event}</span>
                <Badge tone={n.impact === 'HIGH' ? 'down' : n.impact === 'MED' ? 'warn' : 'info'}>{n.impact}</Badge>
                <span className="num text-faint">{n.mins > 0 ? `T-${Math.ceil(n.mins)}m` : 'released'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function RiskManagerPanel() {
  const { s } = useApp();
  const limit = (s.equityBase * s.settings.dailyLossPct) / 100;
  const used = Math.max(0, -s.realizedToday);
  
  return (
    <Panel hud>
      <PHead icon="shield" title="Risk Manager — Drawdown Analysis & Risk Controls" />
      <div className="p-4 grid md:grid-cols-2 gap-3">
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Risk Status</div>
          <div className="space-y-1">
            <KV k="Daily Loss Budget" v={`${money(used)} / ${money(limit, 0)}`} />
            <KV k="Risk Locked" v={s.riskLocked ? 'YES' : 'NO'} />
            <KV k="Consecutive Losses" v={s.consLosses} />
            <KV k="Cooldown Remaining" v={`${s.cooldownLeft} ticks`} />
            <KV k="Max Open Positions" v={`${s.open.length} / ${s.settings.maxOpen}`} />
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Drawdown Metrics</div>
          <div className="space-y-1">
            <KV k="Current DD" v={`${((Math.max(...s.equityHist) - s.equityHist[s.equityHist.length - 1]) / Math.max(...s.equityHist) * 100).toFixed(2)}%`} />
            <KV k="Max DD (session)" v={`${s.strategies[0]?.m.maxDD.toFixed(1) || '0'}%`} />
            <KV k="Recovery Factor" v={(s.equityHist[s.equityHist.length - 1] / Math.max(...s.equityHist)).toFixed(2)} />
            <KV k="Volatility Index" v={s.volIndex.toFixed(1)} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function PortfolioPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="layers" title="Portfolio Manager — Exposure & Diversification" />
      <div className="p-4 grid md:grid-cols-2 gap-3">
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Exposure Metrics</div>
          <div className="space-y-1">
            <KV k="Total Exposure" v={money(s.portfolio.totalExposure, 0)} />
            <KV k="Net Exposure" v={money(s.portfolio.netExposure, 0)} />
            <KV k="Gross Exposure" v={money(s.portfolio.grossExposure, 0)} />
            <KV k="Exposure %" v={`${(s.portfolio.totalExposure / s.equityBase * 100).toFixed(1)}%`} />
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Risk Metrics</div>
          <div className="space-y-1">
            <KV k="VaR 95%" v={money(s.portfolio.var95)} />
            <KV k="VaR 99%" v={money(s.portfolio.var99)} />
            <KV k="CVaR 95%" v={money(s.portfolio.cvar95)} />
            <KV k="Concentration" v={s.portfolio.concentration.toFixed(4)} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function StressTestPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="target" title="Stress Testing — Monte Carlo Scenarios & Tail Risk" />
      <div className="p-4">
        <div className="space-y-2">
          {s.stressTests.map((test, i) => (
            <div key={i} className="border border-line/70 rounded-[4px] p-3 bg-panel2/30">
              <div className="flex items-center justify-between mb-2">
                <span className="font-disp font-semibold text-[12px]">{test.scenario}</span>
                <Badge tone={test.probability > 0.05 ? 'down' : 'warn'}>{(test.probability * 100).toFixed(0)}% prob</Badge>
              </div>
              <div className="grid grid-cols-4 gap-2 text-[11px]">
                <div>
                  <div className="label !text-[8px]">Impact</div>
                  <div className="num text-down">{(test.impact * 100).toFixed(1)}%</div>
                </div>
                <div>
                  <div className="label !text-[8px]">Max DD</div>
                  <div className="num text-down">{(test.maxDrawdown * 100).toFixed(1)}%</div>
                </div>
                <div>
                  <div className="label !text-[8px]">Recovery</div>
                  <div className="num text-dim">{test.recoveryDays}d</div>
                </div>
                <div>
                  <div className="label !text-[8px]">Est. Loss</div>
                  <div className="num text-down">{money(s.equityBase * test.impact, 0)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function DownsidePanel() {
  const { s } = useApp();
  const losses = s.closed.filter(t => (t.pnl || 0) < 0);
  const avgLoss = losses.length > 0 ? losses.reduce((sum, t) => sum + (t.pnl || 0), 0) / losses.length : 0;
  
  return (
    <Panel hud>
      <PHead icon="alert" title="Downside Focus — Loss Analysis & Tail Risk" />
      <div className="p-4 grid md:grid-cols-2 gap-3">
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Loss Metrics</div>
          <div className="space-y-1">
            <KV k="Total Losses" v={losses.length} />
            <KV k="Avg Loss" v={money(avgLoss)} />
            <KV k="Worst Trade" v={money(Math.min(...s.closed.map(t => t.pnl || 0), 0))} />
            <KV k="Loss Streak" v={s.consLosses} />
          </div>
        </div>
        <div className="border border-line/70 rounded-[4px] p-3">
          <div className="label !text-[9px] mb-2">Tail Risk</div>
          <div className="space-y-1">
            <KV k="VaR 95%" v={money(s.portfolio.var95)} />
            <KV k="CVaR 95%" v={money(s.portfolio.cvar95)} />
            <KV k="Max Drawdown" v={`${s.strategies[0]?.m.maxDD.toFixed(1) || '0'}%`} />
            <KV k="Recovery Days" v={s.stressTests[0]?.recoveryDays || 'N/A'} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function PositionRiskPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="bolt" title="Position Risk — Individual Trade Risk Metrics" />
      <div className="p-4">
        <div className="space-y-2">
          {s.open.map(trade => {
            const sym = s.symbols.find(z => z.sym === trade.sym);
            const riskPct = (trade.risk / s.equityBase) * 100;
            return (
              <div key={trade.id} className="border border-line/70 rounded-[4px] p-3 bg-panel2/30">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-disp font-semibold text-[13px]">{trade.sym}</span>
                    <Badge tone={trade.dir === 'LONG' ? 'up' : 'down'}>{trade.dir}</Badge>
                    <Badge tone={trade.stage === 'RUNNER' ? 'up' : 'info'}>{trade.stage}</Badge>
                  </div>
                  <span className={`num text-[14px] font-semibold ${trade.uPnl + trade.locked >= 0 ? 'text-up' : 'text-down'}`}>
                    {money(trade.uPnl + trade.locked)}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 text-[11px]">
                  <div>
                    <div className="label !text-[8px]">Risk $</div>
                    <div className="num text-dim">{money(trade.risk, 0)}</div>
                  </div>
                  <div>
                    <div className="label !text-[8px]">Risk %</div>
                    <div className="num text-dim">{riskPct.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="label !text-[8px]">R Now</div>
                    <div className={`num ${trade.rNow >= 0 ? 'text-up' : 'text-down'}`}>{trade.rNow >= 0 ? '+' : ''}{trade.rNow.toFixed(2)}R</div>
                  </div>
                  <div>
                    <div className="label !text-[8px]">Banked</div>
                    <div className="num text-up">{money(trade.locked, 0)}</div>
                  </div>
                  <div>
                    <div className="label !text-[8px]">BE</div>
                    <div className="num text-dim">{trade.be ? 'YES' : 'NO'}</div>
                  </div>
                </div>
              </div>
            );
          })}
          {s.open.length === 0 && (
            <div className="text-center py-8 text-faint text-[11px]">No open positions</div>
          )}
        </div>
      </div>
    </Panel>
  );
}

function RulesCheckPanel() {
  const { s } = useApp();
  const activeRules = s.rules.filter(r => r.status === 'ACTIVE');
  
  return (
    <Panel hud>
      <PHead icon="gate" title="Rules Check — Compliance & Hard Gates" />
      <div className="p-4 space-y-3">
        <div className="grid md:grid-cols-2 gap-3">
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-2">Active Rules</div>
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {activeRules.map(r => (
                <div key={r.id} className="text-[11px] border-b border-line/40 pb-1">
                  <Badge tone="up" sm>{r.scope}</Badge>
                  <span className="text-dim ml-2">{r.text.slice(0, 60)}...</span>
                </div>
              ))}
            </div>
          </div>
          <div className="border border-line/70 rounded-[4px] p-3">
            <div className="label !text-[9px] mb-2">Gate Status</div>
            <div className="space-y-1">
              <KV k="Score Gate" v={`≥ ${s.settings.minScore}`} />
              <KV k="RR Gate" v={`≥ ${s.settings.minRR}R`} />
              <KV k="Daily Loss" v={`${s.settings.dailyLossPct}%`} />
              <KV k="Max Open" v={s.settings.maxOpen} />
              <KV k="News Blackout" v={`${s.settings.newsBlackout}m`} />
              <KV k="Risk Lock" v={s.riskLocked ? 'ENGAGED' : 'CLEAR'} />
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function RedFlagsPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="alert" title="Red Flags — Anomaly Detection & Warning System" right={
        <Badge tone={s.redFlags.length > 0 ? 'down' : 'up'}>{s.redFlags.length} active</Badge>
      } />
      <div className="p-4">
        <div className="space-y-2">
          {s.redFlags.map(flag => (
            <div key={flag.id} className={`border rounded-[4px] p-3 ${
              flag.severity === 'CRITICAL' ? 'border-down/60 bg-down/5' :
              flag.severity === 'HIGH' ? 'border-warn/60 bg-warn/5' :
              flag.severity === 'MED' ? 'border-info/60 bg-info/5' :
              'border-line/70 bg-panel2/30'
            }`}>
              <div className="flex items-center justify-between mb-1">
                <Badge tone={flag.severity === 'CRITICAL' ? 'down' : flag.severity === 'HIGH' ? 'warn' : flag.severity === 'MED' ? 'info' : 'dim'}>
                  {flag.severity}
                </Badge>
                <span className="text-[9px] text-faint">{flag.category}</span>
              </div>
              <div className="text-[11px] text-dim">{flag.message}</div>
              <div className="text-[9px] text-faint mt-1">
                Affected: {flag.affectedSymbols.join(', ')}
              </div>
            </div>
          ))}
          {s.redFlags.length === 0 && (
            <div className="text-center py-8 text-faint text-[11px]">
              <I n="check" s={24} c="text-up mx-auto mb-2" />
              No red flags detected
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

function ReportsPanel() {
  const { s } = useApp();
  return (
    <Panel hud>
      <PHead icon="book" title="Analyst Reports — Consolidated Intelligence" />
      <div className="p-4">
        <div className="space-y-3">
          {s.analystReports.map(report => (
            <div key={report.id} className="border border-line/70 rounded-[4px] p-3 bg-panel2/30">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-disp font-semibold text-[13px]">{report.analyst}</span>
                  <Badge tone={report.verdict === 'BULLISH' ? 'up' : report.verdict === 'BEARISH' ? 'down' : 'info'}>
                    {report.verdict}
                  </Badge>
                </div>
                <div className="num text-[11px] text-faint">
                  Confidence: {report.confidence.toFixed(0)}%
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-3 text-[11px]">
                <div>
                  <div className="label !text-[8px] mb-1">Key Points</div>
                  <ul className="space-y-0.5">
                    {report.keyPoints.map((point, i) => (
                      <li key={i} className="text-dim flex gap-1">
                        <span className="text-up">•</span> {point}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="label !text-[8px] mb-1">Risks</div>
                  <ul className="space-y-0.5">
                    {report.risks.map((risk, i) => (
                      <li key={i} className="text-dim flex gap-1">
                        <span className="text-warn">•</span> {risk}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

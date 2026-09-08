import type { AppState, FundamentalData, StressTestResult, PortfolioMetrics, RedFlag, AnalystReport, SymbolState } from './types';

// Fundamental Analysis - economic data and central bank policy
export function analyzeFundamentals(symbols: SymbolState[]): FundamentalData[] {
  return symbols.map(sym => {
    const base = sym.cls === 'FX' ? 2.5 : sym.cls === 'INDEX' ? 3.2 : 2.8;
    const inflation = base + (Math.random() - 0.5) * 1.5;
    const gdpGrowth = 2.0 + (Math.random() - 0.5) * 2;
    const interestRate = inflation + 1.5 + (Math.random() - 0.5) * 0.5;
    const unemployment = 4.5 + (Math.random() - 0.5) * 2;
    const tradeBalance = (Math.random() - 0.5) * 100;
    
    const centralBank = sym.cls === 'FX' ? 
      (sym.sym.includes('USD') ? 'Fed' : sym.sym.includes('EUR') ? 'ECB' : 
       sym.sym.includes('GBP') ? 'BoE' : sym.sym.includes('JPY') ? 'BoJ' : 'Central Bank') :
      sym.cls === 'INDEX' ? 'Market' : 'Commodity Market';
    
    const policy: FundamentalData['policy'] = 
      interestRate > inflation + 2 ? 'HAWKISH' : 
      interestRate < inflation + 1 ? 'DOVISH' : 'NEUTRAL';
    
    const score = policy === 'HAWKISH' ? 75 : policy === 'DOVISH' ? 35 : 55;
    
    return {
      sym: sym.sym,
      gdpGrowth: +gdpGrowth.toFixed(2),
      inflation: +inflation.toFixed(2),
      interestRate: +interestRate.toFixed(2),
      unemployment: +unemployment.toFixed(2),
      tradeBalance: +tradeBalance.toFixed(1),
      centralBank,
      policy,
      score
    };
  });
}

// Stress Testing - Monte Carlo scenarios
export function runStressTests(state: AppState): StressTestResult[] {
  const scenarios: StressTestResult[] = [
    { scenario: 'Flash Crash (-10% in 1 day)', impact: -0.10, probability: 0.02, maxDrawdown: 0.15, recoveryDays: 45 },
    { scenario: 'Volatility Spike (VIX > 40)', impact: -0.06, probability: 0.08, maxDrawdown: 0.08, recoveryDays: 20 },
    { scenario: 'Liquidity Crisis', impact: -0.12, probability: 0.05, maxDrawdown: 0.18, recoveryDays: 60 },
    { scenario: 'Black Swan Event', impact: -0.20, probability: 0.01, maxDrawdown: 0.25, recoveryDays: 90 },
    { scenario: 'Rate Hike Surprise (+50bps)', impact: -0.04, probability: 0.10, maxDrawdown: 0.06, recoveryDays: 15 },
    { scenario: 'Geopolitical Shock', impact: -0.08, probability: 0.06, maxDrawdown: 0.12, recoveryDays: 30 },
  ];
  
  // Adjust based on current portfolio
  const exposure = state.open.reduce((sum, t) => sum + t.risk, 0);
  const exposureRatio = exposure / state.equityBase;
  
  return scenarios.map(s => ({
    ...s,
    impact: s.impact * (1 + exposureRatio),
    maxDrawdown: s.maxDrawdown * (1 + exposureRatio)
  }));
}

// Portfolio Metrics - correlation, VaR, exposure
export function computePortfolioMetrics(state: AppState): PortfolioMetrics {
  const openTrades = state.open;
  const totalExposure = openTrades.reduce((sum, t) => sum + t.risk, 0);
  const longExposure = openTrades.filter(t => t.dir === 'LONG').reduce((sum, t) => sum + t.risk, 0);
  const shortExposure = openTrades.filter(t => t.dir === 'SHORT').reduce((sum, t) => sum + t.risk, 0);
  
  const netExposure = longExposure - shortExposure;
  const grossExposure = longExposure + shortExposure;
  
  // VaR calculation (simplified)
  const returns = state.equityHist.slice(-30).map((v, i, arr) => 
    i === 0 ? 0 : (v - arr[i-1]) / arr[i-1]
  ).slice(1);
  
  const sortedReturns = [...returns].sort((a, b) => a - b);
  const var95Index = Math.floor(sortedReturns.length * 0.05);
  const var99Index = Math.floor(sortedReturns.length * 0.01);
  
  const var95 = Math.abs(sortedReturns[var95Index] || 0) * state.equityBase;
  const var99 = Math.abs(sortedReturns[var99Index] || 0) * state.equityBase;
  const cvar95 = sortedReturns.slice(0, var95Index + 1).reduce((sum, r) => sum + Math.abs(r), 0) / (var95Index + 1) * state.equityBase;
  
  // Correlation matrix (simplified)
  const symbols = state.symbols;
  const correlation = symbols.map((_, i) => 
    symbols.map((_, j) => {
      if (i === j) return 1;
      // Random correlation for demo
      return Math.random() * 0.6 - 0.3;
    })
  );
  
  // Concentration (Herfindahl index)
  const weights = openTrades.map(t => t.risk / totalExposure);
  const concentration = weights.reduce((sum, w) => sum + w * w, 0);
  
  return {
    totalExposure,
    netExposure,
    grossExposure,
    var95: +var95.toFixed(2),
    var99: +var99.toFixed(2),
    cvar95: +cvar95.toFixed(2),
    correlation,
    concentration: +concentration.toFixed(4)
  };
}

// Red Flag Detection - anomaly detection
export function detectRedFlags(state: AppState): RedFlag[] {
  const flags: RedFlag[] = [];
  const now = Date.now();
  
  // Check for high correlation
  const symbols = state.symbols;
  for (let i = 0; i < symbols.length; i++) {
    for (let j = i + 1; j < symbols.length; j++) {
      const corr = Math.abs(state.portfolio.correlation[i][j]);
      if (corr > 0.8) {
        flags.push({
          id: `flag-${Date.now()}-${i}-${j}`,
          time: now,
          severity: 'HIGH',
          category: 'Correlation',
          message: `High correlation detected between ${symbols[i].sym} and ${symbols[j].sym} (${corr.toFixed(2)})`,
          affectedSymbols: [symbols[i].sym, symbols[j].sym]
        });
      }
    }
  }
  
  // Check for concentration risk
  if (state.portfolio.concentration > 0.3) {
    flags.push({
      id: `flag-${Date.now()}-conc`,
      time: now,
      severity: 'MED',
      category: 'Concentration',
      message: `Portfolio concentration risk: ${state.portfolio.concentration.toFixed(4)}`,
      affectedSymbols: state.open.map(t => t.sym)
    });
  }
  
  // Check for VaR breach
  if (state.portfolio.var95 > state.equityBase * 0.05) {
    flags.push({
      id: `flag-${Date.now()}-var`,
      time: now,
      severity: 'HIGH',
      category: 'Risk',
      message: `VaR 95% exceeds 5% of equity: $${state.portfolio.var95.toFixed(2)}`,
      affectedSymbols: state.open.map(t => t.sym)
    });
  }
  
  // Check for regime mismatch
  state.open.forEach(trade => {
    const sym = symbols.find(s => s.sym === trade.sym);
    if (sym && sym.regime === 'HIGH_VOL' && trade.dir === 'LONG') {
      flags.push({
        id: `flag-${Date.now()}-regime-${trade.id}`,
        time: now,
        severity: 'MED',
        category: 'Regime',
        message: `${trade.sym} in HIGH_VOL regime with LONG position`,
        affectedSymbols: [trade.sym]
      });
    }
  });
  
  // Check for news impact
  const highImpactNews = state.news.filter(n => n.impact === 'HIGH' && n.mins < 30);
  if (highImpactNews.length > 0) {
    flags.push({
      id: `flag-${Date.now()}-news`,
      time: now,
      severity: 'CRITICAL',
      category: 'News',
      message: `${highImpactNews.length} high-impact news event(s) within 30 minutes`,
      affectedSymbols: highImpactNews.flatMap(n => n.syms)
    });
  }
  
  return flags;
}

// Generate analyst reports
export function generateAnalystReports(state: AppState): AnalystReport[] {
  const reports: AnalystReport[] = [];
  const now = Date.now();
  
  // Technical Analyst
  const techSignals = state.scan.filter(s => s.score > 75);
  reports.push({
    id: `report-${now}-tech`,
    time: now,
    analyst: 'Technical Analyst',
    verdict: techSignals.length > 3 ? 'BULLISH' : techSignals.length > 1 ? 'NEUTRAL' : 'BEARISH',
    confidence: Math.min(95, 50 + techSignals.length * 10),
    keyPoints: [
      `${techSignals.length} high-confidence setups detected`,
      `Market regime: ${state.symbols[0]?.regime || 'UNKNOWN'}`,
      `Average setup score: ${(techSignals.reduce((sum, s) => sum + s.score, 0) / Math.max(1, techSignals.length)).toFixed(1)}`
    ],
    risks: [
      'Overbought conditions in some pairs',
      'Potential regime change incoming'
    ]
  });
  
  // Quant Analyst
  const avgReturn = state.closed.slice(-20).reduce((sum, t) => sum + (t.r || 0), 0) / Math.max(1, state.closed.slice(-20).length);
  reports.push({
    id: `report-${now}-quant`,
    time: now,
    analyst: 'Quant Analyst',
    verdict: avgReturn > 0.3 ? 'BULLISH' : avgReturn > 0 ? 'NEUTRAL' : 'BEARISH',
    confidence: Math.min(90, 60 + Math.abs(avgReturn) * 50),
    keyPoints: [
      `Average R-multiple (last 20): ${avgReturn.toFixed(2)}R`,
      `Win rate: ${(state.closed.filter(t => (t.r || 0) > 0).length / Math.max(1, state.closed.length) * 100).toFixed(1)}%`,
      `Profit factor: ${state.strategies[0]?.m.pf.toFixed(2) || 'N/A'}`
    ],
    risks: [
      'Sample size may be insufficient',
      'Regime dependency not fully captured'
    ]
  });
  
  // News Analyst
  const sentiment = state.sentiment;
  reports.push({
    id: `report-${now}-news`,
    time: now,
    analyst: 'News Analyst',
    verdict: sentiment > 60 ? 'BULLISH' : sentiment > 40 ? 'NEUTRAL' : 'BEARISH',
    confidence: Math.min(85, 40 + Math.abs(sentiment - 50)),
    keyPoints: [
      `Market sentiment: ${sentiment.toFixed(1)}`,
      `${state.news.filter(n => n.impact === 'HIGH').length} high-impact events today`,
      `News impact score: ${state.newsImpact.toFixed(1)}`
    ],
    risks: [
      'Unexpected policy shifts',
      'Geopolitical escalation'
    ]
  });
  
  // Risk Manager
  const dd = state.equityHist.length > 1 ? 
    Math.max(...state.equityHist.map((v, i) => 
      i === 0 ? 0 : (state.equityHist.slice(0, i).reduce((max, h) => Math.max(max, h), 0) - v)
    )) / state.equityBase * 100 : 0;
  
  reports.push({
    id: `report-${now}-risk`,
    time: now,
    analyst: 'Risk Manager',
    verdict: dd < 5 ? 'BULLISH' : dd < 10 ? 'NEUTRAL' : 'BEARISH',
    confidence: Math.min(95, 70 + (10 - dd) * 2),
    keyPoints: [
      `Current drawdown: ${dd.toFixed(2)}%`,
      `Daily loss: ${state.realizedToday < 0 ? '-' : ''}$${Math.abs(state.realizedToday).toFixed(2)}`,
      `Risk locked: ${state.riskLocked ? 'YES' : 'NO'}`
    ],
    risks: [
      'Correlation breakdown possible',
      'Liquidity risk in volatile markets'
    ]
  });
  
  // Portfolio Manager
  const exposure = state.portfolio.totalExposure / state.equityBase * 100;
  reports.push({
    id: `report-${now}-portfolio`,
    time: now,
    analyst: 'Portfolio Manager',
    verdict: exposure < 30 ? 'BULLISH' : exposure < 50 ? 'NEUTRAL' : 'BEARISH',
    confidence: Math.min(90, 60 + (50 - exposure)),
    keyPoints: [
      `Total exposure: ${exposure.toFixed(1)}%`,
      `Net exposure: ${(state.portfolio.netExposure / state.equityBase * 100).toFixed(1)}%`,
      `VaR 95%: $${state.portfolio.var95.toFixed(2)}`
    ],
    risks: [
      'Concentration in correlated assets',
      'Insufficient diversification'
    ]
  });
  
  return reports;
}

// Update all analyst modules
export function updateAnalysts(state: AppState): void {
  state.fundamentals = analyzeFundamentals(state.symbols);
  state.stressTests = runStressTests(state);
  state.portfolio = computePortfolioMetrics(state);
  state.redFlags = detectRedFlags(state);
  state.analystReports = generateAnalystReports(state);
}

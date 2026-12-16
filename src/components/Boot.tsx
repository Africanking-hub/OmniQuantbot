import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import { I } from './ui';

const LINES: { t: string; tag?: string }[] = [
  { t: 'JARVIS OMEGA OS · build omega-2.4.1 · scoring sc-2.4.1' },
  { t: 'mounting memory banks — working / procedural / trade-db', tag: 'OK' },
  { t: 'engines online — scanner · brain · validator · risk · rotator · learning', tag: '8/8' },
  { t: 'handshake wss://stream.binance.com:9443 — btcusdt@miniTicker · ethusdt@miniTicker', tag: 'LINK' },
  { t: 'regime policy loaded — TRENDING / RANGING / EXPANSION / HIGH_VOL / UNCLEAR' },
  { t: 'hard gates armed — daily-loss veto · min-RR · news blackout · no-revenge', tag: 'LOCKED' },
  { t: 'paper routing default · live fills simulated · immutable audit tail on', tag: 'SAFE' },
  { t: 'all systems nominal — handing over to operator', tag: 'GO' },
];

export function Boot({ onDone }: { onDone: () => void }) {
  const { s } = useApp();
  const fast = !s.settings.motion;
  const [n, setN] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    setTimeout(onDone, fast ? 80 : 420);
  };

  useEffect(() => {
    const iv = setInterval(() => setN((x) => x + 1), fast ? 45 : 190);
    return () => clearInterval(iv);
  }, [fast]);

  useEffect(() => {
    if (n >= LINES.length + 2) finish();
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const h = () => finish();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = Math.min(100, Math.round((n / (LINES.length + 1)) * 100));

  return (
    <div onClick={finish}
      className={`fixed inset-0 z-[100] bg-[#04070c] flex items-center justify-center cursor-pointer transition-opacity duration-500 ${leaving ? 'opacity-0' : 'opacity-100'}`}
      style={{ backgroundImage: 'radial-gradient(900px 600px at 50% 42%, rgba(79,217,232,0.06), transparent 65%), linear-gradient(rgba(79,217,232,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(79,217,232,0.03) 1px, transparent 1px)', backgroundSize: 'auto, 44px 44px, 44px 44px' }}>
      <div className="w-[560px] max-w-[92vw]">
        {/* brand */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-[6px] border border-acc/60 flex items-center justify-center" style={{ boxShadow: '0 0 18px rgba(79,217,232,.3) inset, 0 0 22px rgba(79,217,232,.18)' }}>
            <I n="cpu" s={20} c="text-acc glow-pulse" />
          </div>
          <div>
            <div className="font-disp font-bold text-[19px] tracking-[0.3em] text-ink leading-none">JARVIS <span className="text-acc">OMEGA</span></div>
            <div className="font-disp text-[9px] tracking-[0.42em] text-faint leading-none mt-1.5">TRADING INTELLIGENCE OS</div>
          </div>
          <span className="ml-auto num text-[10px] text-faint">{pct}%</span>
        </div>

        {/* boot log */}
        <div className="border border-line rounded-[5px] bg-bg1/80 px-4 py-3.5 min-h-[210px]" style={{ boxShadow: '0 0 0 1px rgba(79,217,232,.05), 0 20px 50px -20px rgba(0,0,0,.9)' }}>
          {LINES.slice(0, n).map((l, i) => (
            <div key={i} className="flex items-baseline gap-2.5 py-[3px]" style={{ animation: 'fadeUp .25s ease-out' }}>
              <span className={`num text-[9px] shrink-0 ${l.tag === 'GO' ? 'text-up' : l.tag === 'LOCKED' || l.tag === 'SAFE' ? 'text-warn' : 'text-acc'}`}>
                [{l.tag ?? 'OK'}]
              </span>
              <span className={`num text-[10.5px] leading-relaxed ${i === 0 ? 'text-ink' : 'text-dim'}`}>{l.t}</span>
            </div>
          ))}
          <div className="num text-[10.5px] text-acc">
            <span className="blink">▊</span>
          </div>
        </div>

        {/* progress */}
        <div className="mt-4 h-[5px] rounded-full bg-line/60 overflow-hidden">
          <div className="h-full bar-live rounded-full bg-acc/85 transition-all duration-200" style={{ width: `${pct}%`, boxShadow: '0 0 10px rgba(79,217,232,.5)' }} />
        </div>
        <div className="flex justify-between mt-2.5">
          <span className="label !text-[8.5px]">initializing engines</span>
          <span className="label !text-[8.5px] !text-faint">click or press any key to skip</span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import type { GameState } from '../api';
import { BUSINESSES, nextMilestone } from '@vice-empire/game-config';
import { BUSINESS_ICONS } from '../icons';
import { fmtN } from '../format';

export default function Businesses({ state, onBuy, busy }: {
  state: GameState;
  onBuy: (id: string) => void;
  busy: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="px-3 pb-2 pt-3.5 lg:px-0">
      <h3 className="mb-2.5 flex items-baseline justify-between text-[15px] font-bold">
        Negocios <span className="text-[11px] font-normal text-mut">hito ×2 a los 25 / 50 / 100 / 200</span>
      </h3>
      <div className="lg:grid lg:grid-cols-2 lg:gap-2.5">
      {state.businesses.map((b) => {
        const def = BUSINESSES.find((d) => d.id === b.id)!;
        const Icon = BUSINESS_ICONS[b.id];
        const afford = state.player.cash >= b.cost;
        const cyclePct = b.owned > 0 ? ((now / 1000) % def.cycleSec) / def.cycleSec * 100 : 0;
        const nm = nextMilestone(b.owned);
        return (
          <div key={b.id} className="mb-2.5 flex items-center gap-3 rounded-[18px] border border-white/10 bg-card p-3 lg:mb-0">
            <div className="flex h-14 w-14 flex-none items-center justify-center rounded-[15px] border border-white/10"
              style={{ background: `linear-gradient(135deg, ${def.colors[0]}, ${def.colors[1]})` }}>
              {Icon && <Icon size={28} color="#fdf4ff" strokeWidth={1.8} />}
            </div>
            <div className="min-w-0 flex-1">
              <b className="flex items-center gap-2 text-sm">
                {b.name}
                <span className="rounded-full bg-gold/20 px-2 py-px text-[11px] font-black text-gold">×{b.owned}</span>
              </b>
              <small className="mt-0.5 block text-[11.5px] text-mut">
                {fmtN(def.payPerCycle * state.totals.mult * b.milestoneMult)} / {def.cycleSec}s · {fmtN(b.incomePerSec)}/s
              </small>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#150830]">
                <div className="h-full rounded-full bg-gradient-to-r from-mint to-cian" style={{ width: `${cyclePct}%` }} />
              </div>
              {nm
                ? <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-gold"><Target size={11} /> {b.owned}/{nm} → paga ×2</div>
                : <div className="mt-1 text-[10px] font-bold text-gold">Máx. hitos</div>}
            </div>
            <button
              disabled={busy}
              onClick={() => onBuy(b.id)}
              className={`min-w-[86px] flex-none rounded-[13px] px-2.5 py-3 text-[13px] font-black leading-tight ${
                afford
                  ? 'anim-pulse-glow bg-gradient-to-b from-[#ffd166] to-gold text-[#3a1c00] shadow-[0_4px_14px_rgba(255,184,48,.35)]'
                  : 'bg-[#3a2069] text-[#8f83b8]'
              }`}
            >
              COMPRAR
              <small className="block text-[10px] font-bold opacity-85">{fmtN(b.cost)}</small>
            </button>
          </div>
        );
      })}
      </div>
    </div>
  );
}

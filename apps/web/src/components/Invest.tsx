import { useCallback, useEffect, useState } from 'react';
import { Check, TrendingDown, TrendingUp } from 'lucide-react';
import { api, type GameState, type StockState } from '../api';
import { LUXURY_ICONS } from '../icons';
import { fmtN, fmtPrice } from '../format';

export default function Invest({ state, onBuyLuxury, refreshState, notify }: {
  state: GameState;
  onBuyLuxury: (id: string) => void;
  refreshState: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [stocks, setStocks] = useState<StockState[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const selected = stocks.find((s) => s.symbol === sel) ?? stocks[0];

  const load = useCallback(async () => {
    try { const r = await api.stocks(); setStocks(r.stocks); } catch { /* sin conexión */ }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => { void load(); }, 3000);
    return () => clearInterval(t);
  }, [load]);

  const trade = async (symbol: string, shares: number, side: 'buy' | 'sell') => {
    try {
      const r = side === 'buy' ? await api.buyStock(symbol, shares) : await api.sellStock(symbol, shares);
      setStocks(r.stocks);
      await refreshState();
    } catch (e) { notify((e as Error).message); }
  };

  // Datos del panel de detalle (solo escritorio): gráfico grande de la acción elegida.
  const detail = selected ? (() => {
    const h = selected.history;
    const min = Math.min(...h), max = Math.max(...h);
    const pts = h.map((p, i) => `${(i / (h.length - 1)) * 632 + 4},${182 - ((p - min) / ((max - min) || 1)) * 168}`).join(' ');
    const chg = h.length > 1 && h[0] > 0 ? ((h[h.length - 1] - h[0]) / h[0]) * 100 : 0;
    return { pts, chg, up: chg >= 0 };
  })() : null;

  return (
    <div className="px-3 pb-2 pt-3.5 lg:px-0">
      <h3 className="mb-2.5 flex items-baseline justify-between text-[15px] font-bold">
        Bolsa <span className="text-[11px] font-normal text-mut">cartera {fmtN(state.totals.portfolioValue)} · valores ficticios</span>
      </h3>
      <div className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-4">
      <div>
      {stocks.map((s) => {
        const min = Math.min(...s.history), max = Math.max(...s.history);
        const pts = s.history.map((p, i) => `${(i / (s.history.length - 1)) * 96 + 2},${30 - ((p - min) / ((max - min) || 1)) * 26}`).join(' ');
        const up = s.history[s.history.length - 1] >= s.history[0];
        return (
          <div key={s.symbol} onClick={() => setSel(s.symbol)}
            className={`mb-2.5 cursor-pointer rounded-[18px] border bg-card p-3 ${selected?.symbol === s.symbol ? 'border-white/10 lg:border-neon/60 lg:shadow-[0_0_0_1px_rgba(255,93,162,.35)]' : 'border-white/10'}`}>
            <div className="flex items-center gap-2.5">
              <div className="min-w-0 flex-1">
                <b className="text-sm">{s.name} <span className="text-mut">({s.symbol})</span></b>
                <small className="block text-[11.5px] text-mut">Tienes {s.shares} · {fmtN(s.shares * s.price)}</small>
              </div>
              <svg width="98" height="32" className="flex-none">
                <polyline points={pts} fill="none" stroke={up ? '#4ade80' : '#fb7185'} strokeWidth="2" />
              </svg>
              <div className="text-right">
                <div className="text-[17px] font-black">{fmtPrice(s.price)}</div>
                <div className={`flex items-center justify-end gap-1 text-[11px] font-extrabold ${up ? 'text-mint' : 'text-[#fb7185]'}`}>
                  {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {up ? 'subiendo' : 'bajando'}
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex gap-1.5">
              <button onClick={() => void trade(s.symbol, 1, 'buy')} className="flex-1 rounded-[10px] bg-[#123f2c] py-2 text-xs font-extrabold text-mint">Comprar</button>
              <button onClick={() => void trade(s.symbol, 10, 'buy')} className="flex-1 rounded-[10px] bg-[#123f2c] py-2 text-xs font-extrabold text-mint">×10</button>
              <button onClick={() => void trade(s.symbol, 1, 'sell')} className="flex-1 rounded-[10px] bg-[#4a1530] py-2 text-xs font-extrabold text-[#fda4af]">Vender</button>
              <button onClick={() => void trade(s.symbol, 10, 'sell')} className="flex-1 rounded-[10px] bg-[#4a1530] py-2 text-xs font-extrabold text-[#fda4af]">×10</button>
            </div>
          </div>
        );
      })}
      </div>
      {/* Panel de detalle de escritorio: gráfico grande + operar en grande */}
      {selected && detail && (
        <div className="hidden rounded-[18px] border border-white/10 bg-card p-5 lg:block">
          <div className="flex items-baseline justify-between">
            <b className="text-lg">{selected.name} <span className="text-mut">({selected.symbol})</span></b>
            <span className={`flex items-center gap-1 text-sm font-extrabold ${detail.up ? 'text-mint' : 'text-[#fb7185]'}`}>
              {detail.up ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
              {detail.up ? '+' : ''}{detail.chg.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1 text-[34px] font-black leading-tight">{fmtPrice(selected.price)}</div>
          <svg viewBox="0 0 640 190" className="mt-2 w-full" role="img" aria-label={`Gráfico de ${selected.name}`}>
            <polyline points={detail.pts} fill="none" stroke={detail.up ? '#4ade80' : '#fb7185'} strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <div className="flex justify-between text-xs text-mut">
            <span>Tienes {selected.shares} · {fmtN(selected.shares * selected.price)}</span>
            <span>Spread 2% · precios en vivo</span>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => void trade(selected.symbol, 1, 'buy')} className="flex-1 rounded-xl bg-[#123f2c] py-3 text-sm font-extrabold text-mint">Comprar</button>
            <button onClick={() => void trade(selected.symbol, 10, 'buy')} className="flex-1 rounded-xl bg-[#123f2c] py-3 text-sm font-extrabold text-mint">Comprar ×10</button>
            <button onClick={() => void trade(selected.symbol, 1, 'sell')} className="flex-1 rounded-xl bg-[#4a1530] py-3 text-sm font-extrabold text-[#fda4af]">Vender</button>
            <button onClick={() => void trade(selected.symbol, 10, 'sell')} className="flex-1 rounded-xl bg-[#4a1530] py-3 text-sm font-extrabold text-[#fda4af]">Vender ×10</button>
          </div>
        </div>
      )}
      </div>

      <h3 className="mb-2.5 mt-4 flex items-baseline justify-between text-[15px] font-bold">
        Lujos <span className="text-[11px] font-normal text-mut">multiplicador permanente</span>
      </h3>
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
        {state.luxuries.map((l) => {
          const Icon = LUXURY_ICONS[l.id];
          return (
            <button key={l.id} onClick={() => onBuyLuxury(l.id)} disabled={l.owned}
              className={`rounded-2xl border p-3 text-center ${
                l.owned ? 'border-mint/50 bg-mint/10' : 'border-white/10 bg-card'
              }`}>
              <div className={`flex justify-center ${l.owned ? '' : 'opacity-60 grayscale'}`}>
                {Icon && <Icon size={30} strokeWidth={1.7} />}
              </div>
              <div className="mt-1.5 text-[11px] font-bold leading-tight">{l.name}</div>
              <div className={`mt-1 flex items-center justify-center gap-1 text-[11px] font-extrabold ${l.owned ? 'text-mint' : 'text-gold'}`}>
                {l.owned ? <><Check size={12} /> Tuyo · +{Math.round(l.bonus * 100)}%</> : <>{fmtN(l.price)} · +{Math.round(l.bonus * 100)}%</>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

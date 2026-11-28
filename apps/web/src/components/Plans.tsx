import { Check, Share2 } from 'lucide-react';
import { api, type GameState } from '../api';
import { PLANS } from '@vice-empire/game-config';
import { fmtUsd2 } from '../format';

export default function Plans({ state, onState, notify, goWallet }: {
  state: GameState;
  onState: (s: GameState) => void;
  notify: (msg: string) => void;
  goWallet: () => void;
}) {
  const buy = async (planId: string, price: number) => {
    if (state.player.depositCents < price * 100) { notify('Deposita primero en la Wallet'); goWallet(); return; }
    try {
      const s = await api.buyPlan(planId);
      onState(s);
      notify('Plan activado');
    } catch (e) { notify((e as Error).message); }
  };

  return (
    <div className="px-3 pb-2 pt-3.5 lg:px-0">
      <h3 className="mb-2.5 text-[15px] font-bold">Planes VIP</h3>
      <div className="lg:grid lg:grid-cols-3 lg:items-stretch lg:gap-3">
      {PLANS.map((p) => {
        const current = state.player.plan === p.id;
        const features = [
          `Ingresos ×${p.incomeMult}`,
          `Sin conexión: ${p.offlineCapH} h`,
          `Retiro cripto mín. $${p.withdrawMinCrypto}`,
        ];
        return (
          <div key={p.id} className={`mb-2.5 rounded-[18px] border p-3.5 lg:mb-0 lg:flex lg:flex-col ${p.id === 'pro' ? 'border-neon/70 bg-gradient-to-b from-[#33185f] to-card' : 'border-white/10 bg-card'}`}>
            <div className="flex items-center justify-between text-base font-black">
              <span>{p.name}</span>
              {current
                ? <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold">TU PLAN</span>
                : <span className="text-gold">{p.priceUsd ? `$${p.priceUsd}` : 'Gratis'}</span>}
            </div>
            <ul className="my-2 text-[12.5px] leading-[1.8] text-[#eadfff] lg:flex-1">
              {features.map((f) => (
                <li key={f} className="flex items-center gap-1.5"><Check size={13} className="text-cian" /> {f}</li>
              ))}
              <li className="text-mut">La ganancia en USDT no sube con el plan</li>
            </ul>
            {!current && p.priceUsd > 0 && (
              <button onClick={() => void buy(p.id, p.priceUsd)} className="w-full rounded-[13px] bg-gradient-to-r from-neon to-[#ff8a5c] py-3 text-[15px] font-extrabold text-[#2b0215]">
                Comprar · depósitos {fmtUsd2(state.player.depositCents)}
              </button>
            )}
          </div>
        );
      })}
      </div>

      <h3 className="mb-2.5 mt-4 text-[15px] font-bold">Referidos</h3>
      <div className="rounded-2xl border border-white/10 bg-card p-3">
        <b className="break-all text-[13px]">t.me/ViceEmpireBot?startapp=ref_{state.player.id.slice(0, 8)}</b>
        <small className="mt-1 block text-[11.5px] text-mut">+$0.10 real por amigo activo el día 7 · tope 10 por temporada</small>
        <button onClick={() => notify('Enlace copiado (demo)')} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-[13px] bg-gradient-to-r from-[#0891b2] to-cian py-3 text-sm font-extrabold text-[#03252b]">
          <Share2 size={16} /> Compartir enlace
        </button>
      </div>
    </div>
  );
}

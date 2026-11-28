import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Landmark } from 'lucide-react';
import { api, type GameState, type TxItem } from '../api';
import { planDef } from '@vice-empire/game-config';
import { fmtUsd2, fmtUsd3 } from '../format';

const ASSETS = [
  { id: 'USDT', label: 'USDT', sub: 'red TON' },
  { id: 'TON', label: 'TON', sub: 'Toncoin' },
  { id: 'GRAM', label: 'GRAM', sub: 'ex TON' },
];

export default function Wallet({ state, onState, notify }: {
  state: GameState;
  onState: (s: GameState) => void;
  notify: (msg: string) => void;
}) {
  const [asset, setAsset] = useState('USDT');
  const [depAmount, setDepAmount] = useState('10');
  const [qpAmount, setQpAmount] = useState('');
  const [rail, setRail] = useState<'CRYPTO' | 'QVAPAY'>('CRYPTO');
  const [wdAmount, setWdAmount] = useState('');
  const [dest, setDest] = useState('');
  const [txs, setTxs] = useState<{ deposits: TxItem[]; withdrawals: TxItem[] }>({ deposits: [], withdrawals: [] });

  const loadTx = async () => { try { setTxs(await api.transactions()); } catch { /* noop */ } };
  useEffect(() => { void loadTx(); }, []);

  const minCrypto = planDef(state.player.plan).withdrawMinCrypto;
  const wdNum = parseFloat(wdAmount) || 0;

  const doDepositCrypto = async () => {
    try {
      const r = await api.depositCrypto(asset, parseFloat(depAmount) || 0);
      notify(`Depósito ${asset} creado · dirección en la ficha`);
      void r; onState(await api.me()); void loadTx();
    } catch (e) { notify((e as Error).message); }
  };
  const doDepositQvapay = async () => {
    try {
      const r = await api.depositQvapay(parseFloat(qpAmount) || 0);
      if (r.payUrl) window.open(r.payUrl, '_blank');
      notify(r.dev ? 'QvaPay acreditado (modo desarrollo)' : 'Factura QvaPay creada: completa el pago');
      onState(await api.me()); void loadTx();
    } catch (e) { notify((e as Error).message); }
  };
  const doWithdraw = async () => {
    try {
      const destination = rail === 'CRYPTO' ? (dest || 'wallet-ton-vinculada') : dest;
      const r = await api.withdraw(rail, wdNum, destination);
      onState(r.state);
      notify('Retiro solicitado: queda en cola del lote');
      setWdAmount(''); void loadTx();
    } catch (e) { notify((e as Error).message); }
  };

  return (
    <div className="px-3 pb-2 pt-3.5 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5 lg:px-0">
     <div className="min-w-0">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-white/10 bg-card p-3">
          <div className="text-[10px] uppercase tracking-wide text-mut">Retirable (USDT)</div>
          <div className="mt-0.5 text-lg font-black text-cian">{fmtUsd3(state.player.earnedMilli)}</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-card p-3">
          <div className="text-[10px] uppercase tracking-wide text-mut">Depósitos</div>
          <div className="mt-0.5 text-lg font-black">{fmtUsd2(state.player.depositCents)}</div>
        </div>
      </div>

      <h3 className="mb-2.5 mt-4 flex items-center gap-1.5 text-[15px] font-bold"><ArrowDownToLine size={16} className="text-mint" /> Depositar <span className="text-[11px] font-normal text-mut">sin Stars</span></h3>
      <div className="grid grid-cols-3 gap-2">
        {ASSETS.map((a) => (
          <button key={a.id} onClick={() => setAsset(a.id)}
            className={`rounded-xl border py-2.5 text-[13px] font-extrabold ${asset === a.id ? 'border-neon bg-neon/15 text-neon' : 'border-white/10 bg-card2'}`}>
            {a.label}<small className="block text-[10.5px] font-normal text-mut">{a.sub}</small>
          </button>
        ))}
      </div>
      <div className="mt-2 break-all rounded-xl border border-dashed border-white/25 bg-[#150830] p-2.5 text-center text-[11.5px] text-[#e6dcff]">
        Dirección del juego en la red TON · se acredita al confirmar en cadena
      </div>
      <div className="mt-2 flex gap-2">
        <input value={depAmount} onChange={(e) => setDepAmount(e.target.value)} type="number" min="0" step="0.01"
          className="w-28 flex-none rounded-xl border border-white/10 bg-[#150830] p-3 text-center text-base font-extrabold" />
        <button onClick={() => void doDepositCrypto()} className="flex-1 rounded-[13px] bg-gradient-to-r from-neon to-[#ff8a5c] py-3 text-[15px] font-extrabold text-[#2b0215]">
          Depositar {asset}
        </button>
      </div>
      <div className="mt-2 flex gap-2">
        <input value={qpAmount} onChange={(e) => setQpAmount(e.target.value)} type="number" min="0" step="0.01" placeholder="USD"
          className="w-28 flex-none rounded-xl border border-white/10 bg-[#150830] p-3 text-center text-base font-extrabold" />
        <button onClick={() => void doDepositQvapay()} className="flex flex-1 items-center justify-center gap-2 rounded-[13px] bg-gradient-to-r from-[#16a34a] to-mint py-3 text-[15px] font-extrabold text-[#05240f]">
          <Landmark size={17} /> Depositar con QvaPay
        </button>
      </div>

      <h3 className="mb-2.5 mt-4 flex items-center gap-1.5 text-[15px] font-bold"><ArrowUpFromLine size={16} className="text-gold" /> Retirar saldo real</h3>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setRail('CRYPTO')} className={`rounded-xl border py-2.5 text-[13px] font-extrabold ${rail === 'CRYPTO' ? 'border-neon bg-neon/15 text-neon' : 'border-white/10 bg-card2'}`}>
          Cripto<small className="block text-[10.5px] font-normal text-mut">mín. ${minCrypto} · lote semanal</small>
        </button>
        <button onClick={() => setRail('QVAPAY')} className={`rounded-xl border py-2.5 text-[13px] font-extrabold ${rail === 'QVAPAY' ? 'border-mint bg-mint/15 text-mint' : 'border-white/10 bg-card2'}`}>
          QvaPay<small className="block text-[10.5px] font-normal text-mut">mín. $1 · sin comisión</small>
        </button>
      </div>
      {rail === 'QVAPAY' && (
        <input value={dest} onChange={(e) => setDest(e.target.value)} placeholder="Usuario / email / teléfono QvaPay"
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#150830] p-3 text-center text-[13px]" />
      )}
      {rail === 'CRYPTO' && (
        <input value={dest} onChange={(e) => setDest(e.target.value)} placeholder="Tu dirección TON (opcional: wallet vinculada)"
          className="mt-2 w-full rounded-xl border border-white/10 bg-[#150830] p-3 text-center text-[13px]" />
      )}
      <input value={wdAmount} onChange={(e) => setWdAmount(e.target.value)} type="number" min="0" step="0.01" placeholder="Importe en USD"
        className="mt-2 w-full rounded-xl border border-white/10 bg-[#150830] p-3 text-center text-base font-extrabold" />
      <div className="mb-2 mt-1 text-center text-[11.5px] text-mut">
        Mínimo {rail === 'QVAPAY' ? '$1.00' : `$${minCrypto.toFixed(2)}`} · tienes {fmtUsd3(state.player.earnedMilli)}
        {wdNum > 0 && wdNum < (rail === 'QVAPAY' ? 1 : minCrypto) && <span className="font-bold text-[#fb7185]"> · te faltan ${(rail === 'QVAPAY' ? 1 : minCrypto) - wdNum > 0 ? ((rail === 'QVAPAY' ? 1 : minCrypto) - wdNum).toFixed(2) : '0'}</span>}
      </div>
      <button onClick={() => void doWithdraw()} className="w-full rounded-[13px] bg-gradient-to-r from-neon to-[#ff8a5c] py-3 text-[15px] font-extrabold text-[#2b0215]">
        Solicitar retiro
      </button>
     </div>

     {/* Columna derecha en escritorio: historial de movimientos */}
     <div className="min-w-0">
      {(txs.deposits.length > 0 || txs.withdrawals.length > 0) ? (
        <>
          <h3 className="mb-2 mt-4 text-[15px] font-bold lg:mt-0">Movimientos</h3>
          {[...txs.deposits.map((t) => ({ ...t, label: `Depósito ${t.rail} ${t.asset ?? ''}` })),
            ...txs.withdrawals.map((t) => ({ ...t, label: `Retiro ${t.rail}` }))].map((t) => (
            <div key={t.id} className="mb-1.5 flex items-center justify-between rounded-xl border border-white/10 bg-card px-3 py-2 text-xs">
              <span>{t.label}</span>
              <span className="font-bold">{fmtUsd2(t.amountCents)}</span>
              <span className="text-mut">{t.status}</span>
            </div>
          ))}
        </>
      ) : (
        <div className="mt-4 hidden rounded-2xl border border-white/10 bg-card p-4 text-sm text-mut lg:mt-0 lg:block">
          <b className="text-white">Movimientos</b>
          <p className="mt-1">Todavía no hay depósitos ni retiros. Cuando los haya, aparecerán aquí con su estado.</p>
        </div>
      )}
     </div>
    </div>
  );
}

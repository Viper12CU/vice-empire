import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crown, Gem, Home, Landmark, Play, Rocket, Glasses, Target, TrendingUp, Wallet as WalletIcon, X,
} from 'lucide-react';
import { api, hasToken, setToken, type GameState } from './api';
import { fmtN, fmtUsd2, fmtUsd3 } from './format';
import { prestigeGain } from '@vice-empire/game-config';
import Scene from './components/Scene';
import Businesses from './components/Businesses';
import Invest from './components/Invest';
import Missions from './components/Missions';
import Plans from './components/Plans';
import Wallet from './components/Wallet';
import DesktopRail from './components/DesktopRail';

type Tab = 'juego' | 'bolsa' | 'misiones' | 'planes' | 'wallet';

function useAnimatedNumber(target: number): number {
  const [shown, setShown] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const diff = target - ref.current;
      if (Math.abs(diff) < Math.max(1, Math.abs(target) * 0.002)) { ref.current = target; setShown(target); return; }
      ref.current += diff * 0.18;
      setShown(ref.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [tab, setTab] = useState<Tab>('juego');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [coins, setCoins] = useState<number[]>([]);
  const [floats, setFloats] = useState<{ id: number; text: string }[]>([]);
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [, setTick] = useState(0);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const load = useCallback(async () => {
    const s = await api.me();
    setState(s);
    setLoadedAt(Date.now());
  }, []);

  // Arranque: login con Telegram si estamos dentro de la Mini App; si no, sesión guardada o pantalla de acceso.
  useEffect(() => {
    (async () => {
      try {
        const tg = window.Telegram?.WebApp;
        if (tg?.initData) {
          tg.ready(); tg.expand();
          const r = await api.telegramLogin(tg.initData);
          setToken(r.token);
        }
        if (hasToken()) await load();
      } catch (e) { setAuthError((e as Error).message); }
      setReady(true);
    })();
  }, [load]);

  // Refresco periódico: la caja se llena en el servidor.
  useEffect(() => {
    if (!state) return;
    const t = setInterval(() => { void load().catch(() => undefined); }, 5000);
    return () => clearInterval(t);
  }, [state?.player.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reloj local para que la caja parezca llenarse en vivo entre refrescos.
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 500);
    return () => clearInterval(t);
  }, []);

  const devLogin = async () => {
    try {
      const r = await api.devLogin();
      setToken(r.token);
      await load();
    } catch (e) { setAuthError((e as Error).message); }
  };

  const logout = () => { setToken(null); setState(null); };

  const guard = async (fn: () => Promise<GameState>) => {
    if (busy) return;
    setBusy(true);
    try { const s = await fn(); setState(s); setLoadedAt(Date.now()); }
    catch (e) { notify((e as Error).message); }
    setBusy(false);
  };

  const collect = async () => {
    if (!state || state.player.pendingCash <= 0) return;
    const amount = state.player.pendingCash;
    setCoins(Array.from({ length: 10 }, (_, i) => i));
    setTimeout(() => setCoins([]), 950);
    const id = Date.now();
    setFloats((f) => [...f, { id, text: '+' + fmtN(amount) }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1200);
    await guard(() => api.collect());
  };

  const cashShown = useAnimatedNumber(state?.player.cash ?? 0);

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-mut">Cargando Vice Empire…</div>;
  }

  if (!state) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-neon to-gold shadow-xl">
          <Crown size={42} color="#2b0215" />
        </div>
        <h1 className="text-2xl font-black">VICE EMPIRE</h1>
        <p className="text-sm text-mut">De sin techo a Leyenda de Vice. Negocios, bolsa, lujos y un saldo real con tope diario.</p>
        {authError && <p className="rounded-xl bg-[#4a1530] px-3 py-2 text-xs text-[#fda4af]">{authError}</p>}
        <button onClick={() => void devLogin()} className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-neon to-[#ff8a5c] px-6 py-3.5 font-extrabold text-[#2b0215]">
          <Play size={18} /> Entrar (modo desarrollo)
        </button>
        <p className="text-[11px] text-mut">Dentro de Telegram el acceso es automático con tu cuenta.</p>
      </div>
    );
  }

  const p = state.player;
  const elapsedSec = (Date.now() - loadedAt) / 1000;
  const pendingShown = p.pendingCash + state.totals.incomePerSec * Math.min(elapsedSec, 5);
  const gain = prestigeGain(state.totals.netWorth);
  const anyAffordable = state.businesses.some((b) => p.cash >= b.cost) || state.luxuries.some((l) => !l.owned && p.cash >= l.price);
  const withdrawReady = p.earnedMilli >= 1000;

  const tabs: { id: Tab; label: string; Icon: typeof Home; dot: boolean }[] = [
    { id: 'juego', label: 'Juego', Icon: Home, dot: pendingShown >= 1 },
    { id: 'bolsa', label: 'Bolsa', Icon: TrendingUp, dot: anyAffordable },
    { id: 'misiones', label: 'Misiones', Icon: Target, dot: false },
    { id: 'planes', label: 'Planes', Icon: Crown, dot: false },
    { id: 'wallet', label: 'Wallet', Icon: WalletIcon, dot: withdrawReady },
  ];

  return (
    <div className="mx-auto min-h-screen w-full max-w-[430px] pb-24 lg:max-w-none lg:pb-10">
      {/* Sidebar de escritorio (≥1024 px): sustituye a la barra inferior */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-white/10 bg-[#170a33] px-4 py-5 lg:flex">
        <div className="px-2 pb-5">
          <div className="text-[22px] font-black leading-none tracking-tight">
            <span className="text-neon">VICE</span> <span className="text-cian">EMPIRE</span>
          </div>
          <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[3px] text-mut">Ciudad de Vice</div>
        </div>
        <nav className="flex flex-col gap-1.5">
          {tabs.map(({ id, label, Icon, dot }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-bold transition-colors ${
                tab === id
                  ? 'bg-gradient-to-r from-neon/25 to-cian/10 text-white shadow-[inset_0_0_0_1px_rgba(255,93,162,.4)]'
                  : 'text-[#c4b2f2] hover:bg-white/5 hover:text-white'
              }`}>
              <Icon size={20} />
              {label}
              {dot && <span className="ml-auto h-2 w-2 rounded-full bg-[#fb7185] shadow-[0_0_6px_#fb7185]" />}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <div className="rounded-2xl border border-white/10 bg-card p-3.5">
          <div className="text-sm font-extrabold text-gold">{state.totals.tier}</div>
          <div className="mt-0.5 text-xs text-mut">Patrimonio: {fmtN(state.totals.netWorth)}</div>
          <div className="mt-2.5 h-[7px] overflow-hidden rounded-full bg-[#150830]">
            <div className="h-full rounded-full bg-gradient-to-r from-neon to-cian"
              style={{ width: `${state.totals.nextTier ? Math.min(100, (state.totals.netWorth / state.totals.nextTier.at) * 100) : 100}%` }} />
          </div>
          <div className="mt-1.5 text-[11px] text-mut">
            {state.totals.nextTier ? <>Siguiente: {state.totals.nextTier.name} · {fmtN(state.totals.nextTier.at)}</> : 'Máximo estatus'}
            {p.influence > 0 && <> · Influencia {p.influence} (+{p.influence * 3}%)</>}
          </div>
        </div>
        <button onClick={logout} className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-bold text-mut hover:bg-white/5 hover:text-white">
          <X size={15} /> Salir
        </button>
      </aside>

      <div className="lg:pl-[248px]">
      {/* HUD */}
      <header className="sticky top-0 z-30 bg-gradient-to-b from-[#1d0b3d] to-[#1d0b3df2] px-3.5 pb-2.5 pt-3 backdrop-blur lg:px-7">
       <div className="lg:mx-auto lg:w-full lg:max-w-[1240px]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-gradient-to-br from-neon to-[#7c3aed]">
            <Glasses size={21} color="#fff" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-extrabold">{state.totals.tier}</div>
            <div className="truncate text-[10.5px] text-mut">
              {state.totals.nextTier ? <>Siguiente: {state.totals.nextTier.name} · {fmtN(state.totals.netWorth)} / {fmtN(state.totals.nextTier.at)}</> : 'Máximo estatus'}
            </div>
          </div>
          <button onClick={() => setTab('wallet')} className="flex flex-none items-center gap-1.5 rounded-full border border-cian/40 bg-cian/10 px-3 py-1.5 text-[13px] font-black text-cian">
            <Gem size={14} /> {fmtUsd3(p.earnedMilli)}
          </button>
          {/* Solo escritorio: chip de depósitos y Recoger siempre a mano */}
          <button onClick={() => setTab('wallet')} className="hidden flex-none items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-[13px] font-black text-gold lg:flex">
            <Landmark size={14} /> {fmtUsd2(p.depositCents)}
          </button>
          <button onClick={() => void collect()} disabled={busy || p.pendingCash <= 0}
            className={`hidden flex-none rounded-full px-4 py-1.5 text-[13px] font-black lg:block ${
              p.pendingCash > 0 ? 'bg-gradient-to-r from-neon to-[#ff8a5c] text-[#2b0215]' : 'bg-white/5 text-mut'
            }`}>
            RECOGER {fmtN(p.pendingCash)}
          </button>
          <button onClick={logout} aria-label="Salir" className="flex-none rounded-full bg-white/5 p-1.5 text-mut lg:hidden"><X size={14} /></button>
        </div>
        <div className="mt-1.5 flex items-end justify-between">
          <div className="text-[30px] font-black leading-none tracking-tight">{fmtN(cashShown)}</div>
          <div className="rounded-full bg-mint/15 px-2.5 py-1 text-xs font-extrabold text-mint">+{fmtN(state.totals.incomePerSec)}/s</div>
        </div>
        <div className="mt-1 text-[10.5px] text-mut">
          Hoy en saldo real: {fmtUsd3(p.earnedTodayMilli)} / $0.020 · Puntos de liga: {p.seasonPts}
          {p.influence > 0 && <> · Influencia: {p.influence} (+{p.influence * 3}%)</>}
        </div>
       </div>
      </header>

      {tab === 'juego' && (
        <main className="anim-pop" key="juego">
         <div className="lg:mx-auto lg:grid lg:w-full lg:max-w-[1240px] lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-5 lg:px-7 lg:pt-3">
          <div className="min-w-0">
          <Scene tier={state.totals.tier} />
          {/* Caja / recoger */}
          <div className="relative mx-3 mt-3 lg:mx-0">
            <div className="flex items-center gap-3 rounded-[20px] border border-gold/35 bg-gradient-to-b from-[#3a2070] to-card px-3.5 py-3">
              <div className="min-w-0 flex-1">
                <small className="text-[10px] uppercase tracking-wide text-mut">Caja sin recoger</small>
                <div className="text-[26px] font-black leading-tight text-gold">{fmtN(pendingShown)}</div>
                <small className="text-[11px] text-mut">
                  {p.adsToday < 5 ? 'Anuncio = caja ×2' : 'Anuncios de hoy agotados'} · tope sin conexión según tu plan
                </small>
              </div>
              {p.adsToday < 5 && p.pendingCash > 0 && (
                <button onClick={() => void guard(() => api.adDouble())} disabled={busy}
                  className="flex flex-none items-center gap-1.5 rounded-[13px] bg-gradient-to-b from-[#67e8f9] to-[#0891b2] px-3 py-3 text-[13px] font-black text-[#03252b]">
                  <Play size={15} /> ×2
                </button>
              )}
              <button onClick={() => void collect()} disabled={busy || p.pendingCash <= 0}
                className={`relative flex-none rounded-2xl px-5 py-3.5 text-base font-black ${
                  p.pendingCash > 0
                    ? 'anim-pulse-glow bg-gradient-to-b from-[#ffd166] to-gold text-[#3a1c00] shadow-[0_6px_20px_rgba(255,184,48,.4)]'
                    : 'bg-[#3a2069] text-[#8f83b8]'
                }`}>
                RECOGER
                {coins.map((i) => (
                  <span key={i} className="pointer-events-none absolute h-3 w-3 rounded-full border border-[#a16207] bg-[radial-gradient(circle_at_35%_35%,#fde68a,#f59e0b)]"
                    style={{
                      left: '50%', top: '40%',
                      ['--dx' as string]: `${(i - 4.5) * 16}px`,
                      animation: 'coinFly .9s cubic-bezier(.2,.7,.3,1) forwards',
                    }} />
                ))}
              </button>
            </div>
            {floats.map((f) => (
              <div key={f.id} className="pointer-events-none absolute -top-2 right-8 text-xl font-black text-mint" style={{ textShadow: '0 2px 10px rgba(0,0,0,.5)' }}>{f.text}</div>
            ))}
          </div>

          <Businesses state={state} busy={busy} onBuy={(id) => void guard(() => api.buyBusiness(id))} />

          {gain > 0 && (
            <div className="mx-3 mb-3 rounded-[18px] border border-white/10 bg-card p-3.5 lg:hidden">
              <b className="flex items-center gap-1.5 text-sm"><Rocket size={15} className="text-neon" /> Nuevo capítulo</b>
              <p className="mt-1 text-xs text-mut">Reinicia negocios, lujos y bolsa. Ganas +{gain} de Influencia (+{gain * 3}% de ingresos para siempre). Se conservan saldo real, depósitos y plan.</p>
              <button onClick={() => void guard(() => api.prestige())} disabled={busy}
                className="mt-2.5 w-full rounded-[13px] bg-gradient-to-r from-[#7c3aed] to-neon py-3 text-sm font-extrabold text-white">
                Empezar nuevo capítulo · +{gain} Influencia
              </button>
            </div>
          )}
          </div>
          {/* Riel derecho de escritorio: misiones, liga y prestigio de un vistazo */}
          <DesktopRail gain={gain} busy={busy}
            onPrestige={() => void guard(() => api.prestige())}
            goMissions={() => setTab('misiones')} />
         </div>
        </main>
      )}

      {tab === 'bolsa' && (
        <main className="anim-pop lg:mx-auto lg:w-full lg:max-w-[1240px] lg:px-7" key="bolsa">
          <Invest state={state} refreshState={load} notify={notify}
            onBuyLuxury={(id) => void guard(() => api.buyLuxury(id))} />
        </main>
      )}
      {tab === 'misiones' && (
        <main className="anim-pop lg:mx-auto lg:w-full lg:max-w-[1240px] lg:px-7" key="misiones">
          <Missions onState={(s) => { setState(s); setLoadedAt(Date.now()); }} notify={notify} />
        </main>
      )}
      {tab === 'planes' && (
        <main className="anim-pop lg:mx-auto lg:w-full lg:max-w-[1240px] lg:px-7" key="planes">
          <Plans state={state} notify={notify} goWallet={() => setTab('wallet')}
            onState={(s) => { setState(s); setLoadedAt(Date.now()); }} />
        </main>
      )}
      {tab === 'wallet' && (
        <main className="anim-pop lg:mx-auto lg:w-full lg:max-w-[1240px] lg:px-7" key="wallet">
          <Wallet state={state} notify={notify}
            onState={(s) => { setState(s); setLoadedAt(Date.now()); }} />
        </main>
      )}

      {/* Navegación inferior (solo móvil; en escritorio manda la sidebar) */}
      <nav className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-[430px] -translate-x-1/2 grid-cols-5 border-t border-white/10 bg-[#1a0a38f5] px-1.5 pb-3 pt-2 backdrop-blur lg:hidden">
        {tabs.map(({ id, label, Icon, dot }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${tab === id ? 'text-gold' : 'text-[#9d8fc7]'}`}>
            <Icon size={21} />
            {label}
            {dot && <span className="absolute right-[22%] top-0.5 h-2 w-2 rounded-full bg-[#fb7185] shadow-[0_0_6px_#fb7185]" />}
          </button>
        ))}
      </nav>

      {toast && (
        <div className="anim-toast fixed bottom-24 left-1/2 z-40 max-w-[86vw] -translate-x-1/2 rounded-full bg-[#0d5c46] px-4 py-2.5 text-center text-[13px] font-bold shadow-xl lg:bottom-10">
          {toast}
        </div>
      )}
      </div>
    </div>
  );
}

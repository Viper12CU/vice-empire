import { useCallback, useEffect, useState } from 'react';
import { Check, Palmtree, Trophy } from 'lucide-react';
import { api, type GameState, type MissionState } from '../api';
import { fmtN } from '../format';

const MISSION_ICONS: Record<string, string> = { collects: 'collect', buys: 'buy', puzzle: 'puzzle' };

export default function Missions({ onState, notify }: {
  onState: (s: GameState) => void;
  notify: (msg: string) => void;
}) {
  const [missions, setMissions] = useState<MissionState[]>([]);
  const [puzzleDone, setPuzzleDone] = useState(false);
  const [options, setOptions] = useState<number[]>([2, 3, 5]);
  const [league, setLeague] = useState<{ rank: number; name: string; pts: number; me: boolean }[]>([]);

  const load = useCallback(async () => {
    try {
      const [m, l] = await Promise.all([api.missions(), api.league()]);
      setMissions(m.missions); setPuzzleDone(m.puzzleDone); setOptions(m.puzzleOptions);
      setLeague(l.entries);
    } catch { /* sin conexión */ }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const claim = async (key: string) => {
    try {
      const r = await api.claimMission(key);
      onState(r.state);
      notify(`Misión cobrada · saldo real +$${(r.earnedAdded / 1000).toFixed(3)}`);
      void load();
    } catch (e) { notify((e as Error).message); }
  };

  const answer = async (choice: number) => {
    try {
      const r = await api.puzzle(choice);
      if (!r.correct) { notify('No: cuenta otra vez las palmeras'); return; }
      if (r.state) onState(r.state);
      notify(`Puzzle correcto · saldo real +$${((r.earnedAdded ?? 0) / 1000).toFixed(3)}`);
      void load();
    } catch (e) { notify((e as Error).message); }
  };

  const top3 = league.slice(0, 3);
  const rest = league.slice(3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);
  const heights = [46, 64, 54];

  return (
    <div className="px-3 pb-2 pt-3.5 lg:flex lg:flex-col lg:px-0">
      <h3 className="mb-2.5 flex items-baseline justify-between text-[15px] font-bold">
        Misiones diarias <span className="text-[11px] font-normal text-mut">el saldo con rombo es USDT real</span>
      </h3>
      <div className="lg:order-2 lg:grid lg:grid-cols-2 lg:gap-2">
      {missions.map((m) => {
        const ready = !m.claimed && m.progress >= m.goal;
        return (
          <div key={m.key} className="mb-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-card p-3 lg:mb-0">
            <div className="flex-1">
              <b className="text-[13.5px]">{m.title}</b>
              <small className="block text-[11.5px] text-mut">{fmtN(m.cashReward)} + ${(m.earnMilli / 1000).toFixed(3)} real</small>
              <div className="mt-1.5 h-[7px] overflow-hidden rounded-full bg-[#150830]">
                <div className="h-full rounded-full bg-gradient-to-r from-gold to-cian" style={{ width: `${Math.min(100, (m.progress / m.goal) * 100)}%` }} />
              </div>
            </div>
            {m.claimed
              ? <span className="flex items-center gap-1 font-black text-mint"><Check size={16} /> Hecha</span>
              : <button onClick={() => void claim(m.key)} disabled={!ready}
                  className={`rounded-[11px] px-3 py-2.5 text-xs font-black ${ready ? 'anim-pulse-glow bg-gradient-to-b from-[#5eead4] to-[#14b8a6] text-[#03211c]' : 'bg-[#3a2069] text-[#8f83b8]'}`}>
                  {ready ? 'COBRAR' : `${m.progress}/${m.goal}`}
                </button>}
          </div>
        );
      })}
      </div>

      <div className="mb-2 rounded-2xl border border-white/10 bg-card p-3 lg:order-1">
        <b className="text-[13.5px]">Puzzle · ¿Cuántas palmeras hay hoy en Ocean Drive?</b>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {options.map((o) => (
            <button key={o} onClick={() => void answer(o)} disabled={puzzleDone}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-card2 py-3 text-base font-black disabled:opacity-40">
              <Palmtree size={17} className="text-mint" /> ×{o}
            </button>
          ))}
        </div>
        <div className="mt-2 text-center text-[11px] text-mut">
          {puzzleDone ? 'Resuelto hoy · vuelve mañana' : `Premio: ${fmtN(2500)} + $0.005 real`}
        </div>
      </div>

      <h3 className="mb-2.5 mt-4 flex items-baseline justify-between text-[15px] font-bold lg:order-3">
        <span className="flex items-center gap-1.5"><Trophy size={16} className="text-gold" /> Liga de Magnates</span>
        <span className="text-[11px] font-normal text-mut">premios $5-12 al cierre de temporada</span>
      </h3>
      {top3.length === 3 && (
        <div className="mb-3 flex items-end justify-center gap-2.5 lg:order-4">
          {podiumOrder.map((r, i) => (
            <div key={r.rank} className="w-[86px] text-center">
              <div className="flex justify-center"><Trophy size={r.rank === 1 ? 30 : 22} className={r.rank === 1 ? 'text-gold' : 'text-mut'} /></div>
              <div className="mt-0.5 truncate text-[11px] font-bold">{r.name}{r.me ? ' (tú)' : ''}</div>
              <div className="text-[11px] font-extrabold text-gold">{r.pts} pts</div>
              <div className="mt-1.5 flex items-center justify-center rounded-t-[10px] border border-b-0 border-white/10 bg-gradient-to-b from-card2 to-card text-lg font-black"
                style={{ height: heights[i] }}>{r.rank}</div>
            </div>
          ))}
        </div>
      )}
      <div className="lg:order-5 lg:grid lg:grid-cols-2 lg:gap-1.5">
      {rest.map((r) => (
        <div key={r.rank} className={`mb-1.5 flex items-center gap-2.5 rounded-[13px] border px-3 py-2 text-[13px] lg:mb-0 ${r.me ? 'border-gold/60 bg-[#33185f]' : 'border-white/10 bg-card'}`}>
          <span className="w-[22px] text-center font-black text-mut">{r.rank}</span>
          <span className="flex-1 font-semibold">{r.name}{r.me ? ' (tú)' : ''}</span>
          <span className="font-black text-gold">{r.pts} pts</span>
        </div>
      ))}
      </div>
      <span className="hidden">{MISSION_ICONS.collects}</span>
    </div>
  );
}

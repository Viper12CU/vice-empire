import { useCallback, useEffect, useState } from 'react';
import { Check, Rocket, Trophy } from 'lucide-react';
import { api, type MissionState } from '../api';

/**
 * Riel derecho de la vista Juego en escritorio (≥1024 px): misiones del
 * día, mini-liga y prestigio, visibles sin cambiar de pestaña. En móvil
 * no se renderiza (hidden hasta lg). Lee los mismos endpoints que la
 * pestaña de Misiones; no añade lógica de juego.
 */
export default function DesktopRail({ gain, busy, onPrestige, goMissions }: {
  gain: number;
  busy: boolean;
  onPrestige: () => void;
  goMissions: () => void;
}) {
  const [missions, setMissions] = useState<MissionState[]>([]);
  const [puzzleDone, setPuzzleDone] = useState(false);
  const [league, setLeague] = useState<{ rank: number; name: string; pts: number; me: boolean }[]>([]);

  const load = useCallback(async () => {
    try {
      const [m, l] = await Promise.all([api.missions(), api.league()]);
      setMissions(m.missions);
      setPuzzleDone(m.puzzleDone);
      setLeague(l.entries.slice(0, 4));
    } catch { /* sin conexión */ }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => { void load(); }, 15000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="hidden min-w-0 flex-col gap-3.5 lg:flex">
      <div className="rounded-[18px] border border-white/10 bg-card p-4">
        <h3 className="mb-2 text-[12px] font-extrabold uppercase tracking-[1.5px] text-[#e6dcff]">
          Misiones de hoy · USDT
        </h3>
        {missions.map((m) => {
          const ready = !m.claimed && m.progress >= m.goal;
          return (
            <div key={m.key} className="flex items-center justify-between gap-2 border-b border-dashed border-white/10 py-[7px] text-[13.5px] last:border-b-0">
              <span className="min-w-0 truncate">{m.title}</span>
              {m.claimed
                ? <span className="flex flex-none items-center gap-1 font-black text-mint"><Check size={14} /> +${(m.earnMilli / 1000).toFixed(3)}</span>
                : <span className={ready ? 'flex-none font-black text-gold' : 'flex-none text-xs text-mut'}>
                    {ready ? '¡A cobrar!' : `${m.progress}/${m.goal} · $${(m.earnMilli / 1000).toFixed(3)}`}
                  </span>}
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-2 py-[7px] text-[13.5px]">
          <span>Puzzle diario</span>
          {puzzleDone
            ? <span className="flex items-center gap-1 font-black text-mint"><Check size={14} /> +$0.005</span>
            : <span className="text-xs text-mut">$0.005</span>}
        </div>
        <button onClick={goMissions} className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-[13px] font-extrabold text-white hover:bg-white/10">
          Ir a Misiones
        </button>
      </div>

      <div className="rounded-[18px] border border-white/10 bg-card p-4">
        <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[1.5px] text-[#e6dcff]">
          <Trophy size={14} className="text-gold" /> Liga
        </h3>
        {league.map((r) => (
          <div key={r.rank} className="flex items-center gap-2.5 py-[5px] text-sm">
            <span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full bg-white/10 text-xs font-black">{r.rank}</span>
            <span className={`min-w-0 flex-1 truncate ${r.me ? 'font-bold text-gold' : ''}`}>{r.name}{r.me ? ' (tú)' : ''}</span>
            <span className="font-bold text-gold">{r.pts} pts</span>
          </div>
        ))}
      </div>

      {gain > 0 && (
        <div className="rounded-[18px] border border-white/10 bg-card p-4">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[1.5px] text-[#e6dcff]">
            <Rocket size={14} className="text-neon" /> Nuevo capítulo
          </h3>
          <p className="text-[13px] leading-relaxed text-mut">
            Reinicia negocios, lujos y bolsa. Ganas <b className="text-white">+{gain} de Influencia</b> (+{gain * 3}% de ingresos para siempre).
          </p>
          <button onClick={onPrestige} disabled={busy}
            className="mt-3 w-full rounded-xl bg-gradient-to-r from-[#7c3aed] to-neon py-2.5 text-[13px] font-extrabold text-white disabled:opacity-50">
            Empezar nuevo capítulo
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { MoonStar, Sun, Sunrise, Sunset } from 'lucide-react';
import { TIER_ICONS } from '../icons';

type Bucket = 'amanecer' | 'dia' | 'atardecer' | 'noche';

const BUCKETS: Record<Bucket, { label: string; img: string }> = {
  amanecer: { label: 'Amanecer', img: '/scene/amanecer.jpg' },
  dia: { label: 'Día', img: '/scene/dia.jpg' },
  atardecer: { label: 'Atardecer', img: '/scene/atardecer.jpg' },
  noche: { label: 'Noche', img: '/scene/noche.jpg' },
};

function bucketFor(hour: number): Bucket {
  if (hour >= 5 && hour < 8) return 'amanecer';
  if (hour >= 8 && hour < 17) return 'dia';
  if (hour >= 17 && hour < 20) return 'atardecer';
  return 'noche';
}

/** Hora de pruebas: ?hora=21 — sin el parámetro se usa la hora local real. */
function currentHour(): number {
  const q = new URLSearchParams(window.location.search).get('hora');
  if (q !== null) {
    const h = Number(q);
    if (Number.isFinite(h)) return Math.min(23, Math.max(0, Math.floor(h)));
  }
  return new Date().getHours();
}

function currentMinutes(): number {
  const q = new URLSearchParams(window.location.search).get('hora');
  if (q !== null) return currentHour() * 60;
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * Posición del sol/luna en un arco: t=0 sale por la izquierda,
 * t=1 se pone por la derecha. Devuelve {left%, top%} sobre la escena.
 */
function arcPosition(t: number): { left: string; top: string } {
  const x = 8 + 84 * t;
  const y = 64 - 42 * Math.sin(Math.PI * t);
  return { left: `${x}%`, top: `${y}%` };
}

/**
 * Escena principal: ilustraciones reales (skyline, mar, palmeras,
 * carretera) que cambian según la hora local del usuario, con el sol
 * o la luna recorriendo un arco sobre la ciudad. Sin emojis.
 * El descapotable sigue cruzando la calle y el distintivo flotante
 * muestra el estatus actual del jugador.
 */
export default function Scene({ tier }: { tier: string }) {
  const TierIcon = TIER_ICONS[tier] ?? TIER_ICONS['Buscavidas'];
  const [, setTick] = useState(0);
  // Re-render periódico para que el sol/luna avance con la hora real.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const minutes = currentMinutes();
  const hour = Math.floor(minutes / 60);
  const bucket = bucketFor(hour);
  // La hora que se muestra es la efectiva (real o ?hora= de pruebas).
  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

  // Sol: amanece 5:00, se pone 20:00. Luna: sale 20:00, se pone 5:00.
  const isDay = minutes >= 5 * 60 && minutes < 20 * 60;
  const dayT = isDay ? (minutes - 5 * 60) / (15 * 60) : 0;
  const nightMinutes = minutes >= 20 * 60 ? minutes - 20 * 60 : minutes + 4 * 60;
  const nightT = isDay ? 0 : nightMinutes / (9 * 60);
  const astro = arcPosition(isDay ? dayT : nightT);
  const AstroIcon = bucket === 'amanecer' ? Sunrise : bucket === 'dia' ? Sun : bucket === 'atardecer' ? Sunset : MoonStar;

  return (
    <div className="relative mx-3 mt-1 aspect-[16/9] overflow-hidden rounded-[20px] border border-white/10 lg:mx-0 lg:mt-0 lg:aspect-[21/9]">
      {/* Ilustraciones por franja horaria, con fundido al cambiar */}
      {(Object.keys(BUCKETS) as Bucket[]).map((b) => (
        <img
          key={b}
          src={BUCKETS[b].img}
          alt={b === bucket ? `Ciudad de Vice — ${BUCKETS[b].label}` : ''}
          aria-hidden={b !== bucket}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            b === bucket ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      {/* Sol de día / luna de noche, recorriendo el arco según la hora */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-1000"
        style={{ left: astro.left, top: astro.top }}
      >
        {isDay ? (
          <>
            <div className="h-10 w-10 rounded-full bg-amber-200 opacity-25 blur-md sm:h-14 sm:w-14" />
            <div className="absolute inset-0 m-auto h-7 w-7 rounded-full bg-amber-200 shadow-[0_0_30px_8px_rgba(253,230,138,.55)] sm:h-9 sm:w-9" />
          </>
        ) : (
          <>
            <div className="h-9 w-9 rounded-full bg-slate-200 opacity-25 blur-md sm:h-12 sm:w-12" />
            <div className="absolute inset-0 m-auto h-6 w-6 rounded-full bg-slate-100 shadow-[0_0_26px_8px_rgba(226,232,240,.4)] sm:h-8 sm:w-8" />
          </>
        )}
      </div>
      {/* Chip con la franja y la hora local */}
      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
        <AstroIcon size={14} />
        {BUCKETS[bucket].label} · {timeLabel}
      </div>
      {/* Descapotable cruzando la calle (SVG en línea, animado por CSS) */}
      <svg viewBox="0 0 60 26" className="anim-drive absolute bottom-[6%] w-[15%]" aria-hidden="true">
        <path d="M2 12 q10 -8 22 -8 l14 0 q12 1 18 8 l2 4 -58 0 z" fill="#ff5da2" />
        <rect x="6" y="14" width="48" height="6" rx="3" fill="#db2777" />
        <circle cx="16" cy="21" r="5" fill="#111827" /><circle cx="16" cy="21" r="2.4" fill="#e5e7eb" />
        <circle cx="46" cy="21" r="5" fill="#111827" /><circle cx="46" cy="21" r="2.4" fill="#e5e7eb" />
        <rect x="24" y="6" width="12" height="5" rx="2" fill="#fde68a" opacity=".9" />
      </svg>
      <div className="anim-bob absolute bottom-[17%] right-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/40 bg-gradient-to-br from-neon to-gold shadow-lg">
        <TierIcon size={24} color="#2b0215" strokeWidth={2.2} />
      </div>
    </div>
  );
}

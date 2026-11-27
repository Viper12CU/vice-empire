import { TIER_ICONS } from '../icons';

/**
 * Escena principal: ilustración SVG propia (atardecer, skyline, mar,
 * palmeras, carretera). Sin emojis ni assets externos.
 * El distintivo flotante muestra el estatus actual del jugador.
 */
export default function Scene({ tier }: { tier: string }) {
  const TierIcon = TIER_ICONS[tier] ?? TIER_ICONS['Buscavidas'];
  return (
    <div className="relative mx-3 mt-1 overflow-hidden rounded-[20px] border border-white/10">
      <svg viewBox="0 0 400 190" className="block h-auto w-full" preserveAspectRatio="xMidYMid slice" aria-label="Ciudad de Vice al atardecer">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7c3aed" /><stop offset=".45" stopColor="#db2777" />
            <stop offset=".75" stopColor="#f97316" /><stop offset="1" stopColor="#fbbf24" />
          </linearGradient>
          <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f59e0b" /><stop offset="1" stopColor="#0e7490" />
          </linearGradient>
        </defs>
        <rect width="400" height="190" fill="url(#sky)" />
        <circle cx="200" cy="118" r="34" fill="#fde68a">
          <animate attributeName="r" values="33;36;33" dur="4s" repeatCount="indefinite" />
        </circle>
        <circle cx="200" cy="118" r="52" fill="#fde68a" opacity=".22">
          <animate attributeName="opacity" values=".16;.3;.16" dur="4s" repeatCount="indefinite" />
        </circle>
        <g fill="#2a1650">
          <rect x="8" y="58" width="26" height="72" /><rect x="40" y="38" width="20" height="92" />
          <rect x="66" y="70" width="30" height="60" /><rect x="300" y="46" width="22" height="84" />
          <rect x="328" y="66" width="28" height="64" /><rect x="362" y="34" width="20" height="96" />
        </g>
        <g fill="#fbbf24">
          <rect x="14" y="66" width="4" height="5"><animate attributeName="opacity" values="1;.3;1" dur="3s" repeatCount="indefinite" /></rect>
          <rect x="24" y="84" width="4" height="5" /><rect x="46" y="50" width="4" height="5" />
          <rect x="52" y="96" width="4" height="5"><animate attributeName="opacity" values=".3;1;.3" dur="2.4s" repeatCount="indefinite" /></rect>
          <rect x="74" y="80" width="4" height="5" /><rect x="308" y="58" width="4" height="5" />
          <rect x="336" y="78" width="4" height="5"><animate attributeName="opacity" values="1;.4;1" dur="2.8s" repeatCount="indefinite" /></rect>
          <rect x="368" y="48" width="4" height="5" /><rect x="346" y="102" width="4" height="5" />
        </g>
        <rect y="128" width="400" height="34" fill="url(#sea)" />
        <g stroke="#fde68a" strokeWidth="2" opacity=".55" strokeLinecap="round">
          <line x1="150" y1="138" x2="250" y2="138"><animate attributeName="opacity" values=".6;.2;.6" dur="3s" repeatCount="indefinite" /></line>
          <line x1="176" y1="150" x2="228" y2="150"><animate attributeName="opacity" values=".2;.6;.2" dur="3.4s" repeatCount="indefinite" /></line>
        </g>
        <rect y="162" width="400" height="28" fill="#1e1040" />
        <line x1="0" y1="176" x2="400" y2="176" stroke="#fbbf24" strokeWidth="2" strokeDasharray="18 14" opacity=".7" />
        <g className="anim-sway">
          <path d="M52 162 q3 -34 14 -44 M52 162 q-14 -22 -26 -26 M52 162 q16 -18 30 -20" stroke="#14532d" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M52 118 q-20 -12 -34 -4 M52 118 q0 -20 12 -28 M52 118 q20 -10 32 2 M52 118 q-8 -18 -24 -22" stroke="#16a34a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect x="49" y="140" width="6" height="24" fill="#78350f" />
        </g>
        <g className="anim-sway2">
          <path d="M352 162 q3 -30 12 -38 M352 162 q-12 -18 -22 -22" stroke="#14532d" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M352 124 q-18 -10 -30 -2 M352 124 q2 -18 12 -24 M352 124 q18 -8 28 4" stroke="#16a34a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect x="349" y="142" width="6" height="22" fill="#78350f" />
        </g>
      </svg>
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

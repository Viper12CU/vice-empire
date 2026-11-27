// ============================================================
// Vice Empire — configuración del juego (fuente única de verdad)
// La usan la API (reglas y cálculos) y el frontend (presentación).
// La economía: el efectivo es moneda de juego NO retirable; el saldo
// retirable (USD) nace solo de acciones con tope (ver EARN_RULES).
// ============================================================

export interface BusinessDef {
  id: string;
  name: string;
  baseCost: number;   // coste de la primera unidad
  cycleSec: number;   // segundos por ciclo de producción
  payPerCycle: number; // efectivo que paga un ciclo (1 unidad, sin multiplicadores)
  colors: [string, string]; // degradado de su tarjeta
}

export const COST_GROWTH = 1.15;
export const MILESTONES = [25, 50, 100, 200];

export const BUSINESSES: BusinessDef[] = [
  { id: 'lemonade', name: 'Puesto de limonada',        baseCost: 15,        cycleSec: 2,  payPerCycle: 4,        colors: ['#854d0e', '#451a03'] },
  { id: 'foodtruck', name: 'Food Truck',               baseCost: 300,       cycleSec: 5,  payPerCycle: 60,       colors: ['#9a3412', '#431407'] },
  { id: 'wash', name: 'Lavado Neon Wash',              baseCost: 4500,      cycleSec: 8,  payPerCycle: 560,      colors: ['#155e75', '#082f3a'] },
  { id: 'bar', name: 'Bar de playa',                   baseCost: 60000,     cycleSec: 12, payPerCycle: 4800,     colors: ['#9d174d', '#500724'] },
  { id: 'club', name: 'Club Neon Nights',              baseCost: 900000,    cycleSec: 15, payPerCycle: 36000,    colors: ['#6d28d9', '#2e1065'] },
  { id: 'dealer', name: 'Concesionario de deportivos', baseCost: 14000000,  cycleSec: 20, payPerCycle: 300000,   colors: ['#1e40af', '#172554'] },
  { id: 'hotel', name: 'Hotel frente al mar',          baseCost: 220000000, cycleSec: 30, payPerCycle: 2850000,  colors: ['#0f766e', '#042f2e'] },
  { id: 'casino', name: 'Resort & Casino Vice',        baseCost: 3500000000, cycleSec: 45, payPerCycle: 27000000, colors: ['#a16207', '#422006'] },
];

export function businessCost(def: BusinessDef, owned: number): number {
  return Math.ceil(def.baseCost * Math.pow(COST_GROWTH, owned));
}
export function milestoneMult(owned: number): number {
  return Math.pow(2, MILESTONES.filter((m) => owned >= m).length);
}
export function nextMilestone(owned: number): number | null {
  return MILESTONES.find((m) => owned < m) ?? null;
}
/** Ingreso por segundo de un negocio (sin multiplicadores globales). */
export function businessBaseIncome(def: BusinessDef, owned: number): number {
  return (def.payPerCycle / def.cycleSec) * owned * milestoneMult(owned);
}

// ---------------- Lujos (multiplicador permanente) ----------------
export interface LuxuryDef { id: string; name: string; price: number; bonus: number }
export const LUXURIES: LuxuryDef[] = [
  { id: 'watch', name: 'Reloj de oro',        price: 50000,      bonus: 0.05 },
  { id: 'car', name: 'Descapotable',          price: 600000,     bonus: 0.10 },
  { id: 'penthouse', name: 'Ático Ocean Dr.', price: 8000000,    bonus: 0.15 },
  { id: 'mansion', name: 'Mansión en la isla', price: 120000000, bonus: 0.25 },
  { id: 'yacht', name: 'Yate de 90 pies',     price: 2000000000, bonus: 0.35 },
  { id: 'jet', name: 'Jet privado',           price: 30000000000, bonus: 0.50 },
];

// ---------------- Bolsa ficticia ----------------
export interface StockDef { symbol: string; name: string; startPrice: number; volatility: number }
export const STOCKS: StockDef[] = [
  { symbol: 'VMOT', name: 'Vice Motors',   startPrice: 42,  volatility: 0.03 },
  { symbol: 'BSOL', name: 'Banco del Sol', startPrice: 128, volatility: 0.02 },
  { symbol: 'NEON', name: 'NeonCoin',      startPrice: 8.5, volatility: 0.08 },
];
export const STOCK_SPREAD = 0.02; // 2 % entre compra y venta: sin arbitraje sin riesgo

// ---------------- Planes VIP ----------------
export interface PlanDef {
  id: string; name: string; priceUsd: number;
  incomeMult: number; offlineCapH: number; withdrawMinCrypto: number;
}
export const PLANS: PlanDef[] = [
  { id: 'free',  name: 'Buscavidas',  priceUsd: 0,   incomeMult: 1,   offlineCapH: 8,  withdrawMinCrypto: 5 },
  { id: 'pro',   name: 'Magnate Pro', priceUsd: 25,  incomeMult: 1.5, offlineCapH: 12, withdrawMinCrypto: 3 },
  { id: 'elite', name: 'Rey de Vice', priceUsd: 100, incomeMult: 2.5, offlineCapH: 24, withdrawMinCrypto: 1 },
];
export function planDef(id: string): PlanDef {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}
export const WITHDRAW_MIN_QVAPAY = 1;

// ---------------- Estatus por patrimonio ----------------
export interface TierDef { minNetWorth: number; name: string }
export const TIERS: TierDef[] = [
  { minNetWorth: 0,            name: 'Sin techo' },
  { minNetWorth: 500,          name: 'Buscavidas' },
  { minNetWorth: 25000,        name: 'Emprendedor' },
  { minNetWorth: 500000,       name: 'Magnate' },
  { minNetWorth: 25000000,     name: 'Millonario' },
  { minNetWorth: 1000000000,   name: 'Multimillonario' },
  { minNetWorth: 100000000000, name: 'Leyenda de Vice' },
];
export function tierFor(netWorth: number): { current: TierDef; next: TierDef | null } {
  let current = TIERS[0]; let next: TierDef | null = null;
  for (let i = 0; i < TIERS.length; i++) {
    if (netWorth >= TIERS[i].minNetWorth) { current = TIERS[i]; next = TIERS[i + 1] ?? null; }
  }
  return { current, next };
}

// ---------------- Saldo retirable: acciones con tope ----------------
// El saldo retirable se guarda en "milli" (milésimas de USD): 1 milli = $0.001
export const EARN_RULES = {
  dailyCapMilli: 20, // $0.020/día entre todas las acciones
  puzzleMilli: 5,    // $0.005
  missionMilli: 3,   // $0.003 por misión
  adMilli: 1,        // $0.001 por anuncio
  adMaxPerDay: 5,
  streakMilli: 20,   // $0.02 racha de 7 días
  referralD7Milli: 100, // $0.10 por referido activo al día 7
  referralCapPerSeason: 10,
};
export const LEAGUE_PRIZES_USD = [12, 8, 5]; // 1º, 2º, 3º de cada liga al cierre de temporada

// ---------------- Misiones diarias ----------------
export interface MissionDef { key: string; title: string; goal: number; cashReward: number; earnMilli: number }
export const DAILY_MISSIONS: MissionDef[] = [
  { key: 'collects', title: 'Recoge 3 veces',     goal: 3, cashReward: 2000, earnMilli: EARN_RULES.missionMilli },
  { key: 'buys',     title: 'Compra 5 negocios', goal: 5, cashReward: 5000, earnMilli: EARN_RULES.missionMilli },
  { key: 'puzzle',   title: 'Resuelve el puzzle', goal: 1, cashReward: 2500, earnMilli: EARN_RULES.missionMilli },
];
export const PUZZLE = { cashReward: 2500, earnMilli: EARN_RULES.puzzleMilli };

// ---------------- Prestigio ----------------
export const PRESTIGE = {
  divisor: 20000,
  bonusPerInfluence: 0.03, // +3 % de ingresos por punto de Influencia
};
export function prestigeGain(netWorth: number): number {
  return Math.floor(Math.sqrt(netWorth / PRESTIGE.divisor));
}

// ---------------- Arranque de una cuenta nueva ----------------
export const NEW_PLAYER = { cash: 100, startingBusinessId: 'lemonade' };

// Cliente de la API de Vice Empire. El token JWT se guarda en localStorage.
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

let token: string | null = localStorage.getItem('ve_token');

export function setToken(t: string | null) {
  token = t;
  if (t) localStorage.setItem('ve_token', t); else localStorage.removeItem('ve_token');
}
export function hasToken() { return !!token; }

async function req<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { message?: string }).message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface BusinessState {
  id: string; name: string; owned: number; cost: number;
  payPerCycle: number; cycleSec: number; incomePerSec: number; milestoneMult: number;
}
export interface LuxuryState { id: string; name: string; price: number; bonus: number; owned: boolean }
export interface GameState {
  player: {
    id: string; cash: number; pendingCash: number; earnedMilli: number; earnedTodayMilli: number;
    depositCents: number; plan: string; influence: number; seasonPts: number; adsToday: number;
  };
  businesses: BusinessState[];
  luxuries: LuxuryState[];
  totals: {
    incomePerSec: number; netWorth: number; mult: number;
    tier: string; nextTier: { name: string; at: number } | null; portfolioValue: number;
  };
}
export interface StockState { symbol: string; name: string; price: number; history: number[]; shares: number }
export interface MissionState {
  key: string; title: string; goal: number; cashReward: number; earnMilli: number; progress: number; claimed: boolean;
}

export const api = {
  telegramLogin: (initData: string) => req<{ token: string }>('/auth/telegram', { method: 'POST', body: JSON.stringify({ initData }) }),
  devLogin: () => req<{ token: string }>('/auth/dev', { method: 'POST', body: JSON.stringify({}) }),
  me: () => req<GameState>('/me'),
  collect: () => req<GameState>('/game/collect', { method: 'POST', body: '{}' }),
  buyBusiness: (businessId: string) => req<GameState>('/game/buy-business', { method: 'POST', body: JSON.stringify({ businessId }) }),
  buyLuxury: (luxuryId: string) => req<GameState>('/game/buy-luxury', { method: 'POST', body: JSON.stringify({ luxuryId }) }),
  adDouble: () => req<GameState>('/game/ad-double', { method: 'POST', body: '{}' }),
  prestige: () => req<GameState>('/game/prestige', { method: 'POST', body: '{}' }),
  stocks: () => req<{ stocks: StockState[]; spread: number }>('/stocks'),
  buyStock: (symbol: string, shares: number) => req<{ stocks: StockState[] }>('/stocks/buy', { method: 'POST', body: JSON.stringify({ symbol, shares }) }),
  sellStock: (symbol: string, shares: number) => req<{ stocks: StockState[] }>('/stocks/sell', { method: 'POST', body: JSON.stringify({ symbol, shares }) }),
  missions: () => req<{ missions: MissionState[]; puzzleDone: boolean; puzzleOptions: number[] }>('/missions'),
  claimMission: (key: string) => req<{ earnedAdded: number; state: GameState }>('/missions/claim', { method: 'POST', body: JSON.stringify({ key }) }),
  puzzle: (choice: number) => req<{ correct: boolean; earnedAdded?: number; state?: GameState }>('/missions/puzzle', { method: 'POST', body: JSON.stringify({ choice }) }),
  league: () => req<{ entries: { rank: number; name: string; pts: number; me: boolean }[]; myRank: number; myPts: number }>('/league'),
  depositCrypto: (asset: string, amountUsd: number) => req<{ deposit: unknown; address: string }>('/wallet/deposit/crypto', { method: 'POST', body: JSON.stringify({ asset, amountUsd }) }),
  depositQvapay: (amountUsd: number) => req<{ deposit: unknown; payUrl?: string | null; dev?: boolean }>('/wallet/deposit/qvapay', { method: 'POST', body: JSON.stringify({ amountUsd }) }),
  buyPlan: (planId: string) => req<GameState>('/wallet/buy-plan', { method: 'POST', body: JSON.stringify({ planId }) }),
  withdraw: (rail: string, amountUsd: number, destination: string) => req<{ state: GameState }>('/wallet/withdraw', { method: 'POST', body: JSON.stringify({ rail, amountUsd, destination }) }),
  transactions: () => req<{ deposits: TxItem[]; withdrawals: TxItem[] }>('/wallet/transactions'),
};

export interface TxItem {
  id: string; rail?: string; asset?: string; amountCents: number; status: string;
  destination?: string; createdAt: string;
}

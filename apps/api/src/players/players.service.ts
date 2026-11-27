import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  BUSINESSES, LUXURIES, businessCost, businessBaseIncome, planDef, tierFor,
  PRESTIGE, NEW_PLAYER,
} from '@vice-empire/game-config';
import type { Player } from '@prisma/client';

const ONLINE_FULL_RATE_SEC = 120; // hasta 2 min entre llamadas: se cobra a ritmo completo

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreatePlayer(userId: string): Promise<Player> {
    const existing = await this.prisma.player.findUnique({ where: { userId } });
    if (existing) return existing;
    const player = await this.prisma.player.create({
      data: { userId, cash: BigInt(NEW_PLAYER.cash) },
    });
    const start = BUSINESSES.find((b) => b.id === NEW_PLAYER.startingBusinessId)!;
    await this.prisma.businessOwnership.create({
      data: { playerId: player.id, businessId: start.id, owned: 1, invested: BigInt(start.baseCost) },
    });
    return player;
  }

  /** Reinicia contadores si cambió el día (UTC). */
  async rollDay(player: Player): Promise<Player> {
    const now = new Date();
    const sameDay = player.countersDay.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
    if (sameDay) return player;
    return this.prisma.player.update({
      where: { id: player.id },
      data: {
        countersDay: now, earnedTodayMilli: 0, collectsToday: 0, buysToday: 0,
        puzzleToday: false, missionsClaimed: [], adsToday: 0,
      },
    });
  }

  private async ownershipMaps(playerId: string) {
    const [biz, lux, shares] = await Promise.all([
      this.prisma.businessOwnership.findMany({ where: { playerId } }),
      this.prisma.luxuryOwnership.findMany({ where: { playerId } }),
      this.prisma.shareHolding.findMany({ where: { playerId } }),
    ]);
    return {
      biz: new Map(biz.map((b) => [b.businessId, b])),
      lux: new Set(lux.map((l) => l.luxuryId)),
      shares: new Map(shares.map((s) => [s.symbol, s.shares])),
    };
  }

  /** Multiplicador total: plan × lujos × influencia. */
  totalMult(player: Player, luxOwned: Set<string>): number {
    const plan = planDef(player.plan);
    const luxBonus = LUXURIES.filter((l) => luxOwned.has(l.id)).reduce((s, l) => s + l.bonus, 0);
    return plan.incomeMult * (1 + luxBonus) * (1 + player.influence * PRESTIGE.bonusPerInfluence);
  }

  async incomePerSec(player: Player): Promise<number> {
    const { biz, lux } = await this.ownershipMaps(player.id);
    const mult = this.totalMult(player, lux);
    return BUSINESSES.reduce((s, def) => {
      const own = biz.get(def.id)?.owned ?? 0;
      return s + businessBaseIncome(def, own) * mult;
    }, 0);
  }

  /**
   * Devenga la producción hasta ahora y la deja en pendingCash.
   * Regla del plan: huecos cortos (sesión activa) a ritmo completo;
   * ausencia larga al 50 % con tope según plan.
   */
  async settle(player: Player): Promise<Player> {
    const now = new Date();
    const elapsed = (now.getTime() - player.lastSettleAt.getTime()) / 1000;
    if (elapsed < 1) return player;
    const rate = await this.incomePerSec(player);
    if (rate <= 0) {
      return this.prisma.player.update({ where: { id: player.id }, data: { lastSettleAt: now } });
    }
    const capSec = planDef(player.plan).offlineCapH * 3600;
    const effective = elapsed <= ONLINE_FULL_RATE_SEC
      ? elapsed
      : Math.min(elapsed, capSec) * 0.5;
    const gained = BigInt(Math.floor(rate * effective));
    return this.prisma.player.update({
      where: { id: player.id },
      data: { lastSettleAt: now, ...(gained > 0n ? { pendingCash: { increment: gained } } : {}) },
    });
  }

  /** Estado completo del jugador para el frontend. Llama siempre tras settle+rollDay. */
  async state(userId: string) {
    let player = await this.getOrCreatePlayer(userId);
    player = await this.rollDay(player);
    player = await this.settle(player);
    const { biz, lux, shares } = await this.ownershipMaps(player.id);
    const mult = this.totalMult(player, lux);
    const prices = await this.prisma.stockPrice.findMany();
    const priceMap = new Map(prices.map((p) => [p.symbol, p.price]));

    const businesses = BUSINESSES.map((def) => {
      const o = biz.get(def.id);
      const owned = o?.owned ?? 0;
      return {
        id: def.id, name: def.name, owned,
        cost: businessCost(def, owned),
        payPerCycle: def.payPerCycle, cycleSec: def.cycleSec,
        incomePerSec: businessBaseIncome(def, owned) * mult,
        milestoneMult: Math.pow(2, [25, 50, 100, 200].filter((m) => owned >= m).length),
      };
    });
    const luxuries = LUXURIES.map((def) => ({ id: def.id, name: def.name, price: def.price, bonus: def.bonus, owned: lux.has(def.id) }));
    const portfolioValue = [...shares.entries()].reduce((s, [sym, n]) => s + n * (priceMap.get(sym) ?? 0), 0);
    const investedBiz = [...biz.values()].reduce((s, b) => s + Number(b.invested), 0);
    const investedLux = LUXURIES.filter((l) => lux.has(l.id)).reduce((s, l) => s + l.price, 0);
    const netWorth = Number(player.cash) + Number(player.pendingCash) + investedBiz + investedLux + portfolioValue;
    const income = businesses.reduce((s, b) => s + b.incomePerSec, 0);
    const { current, next } = tierFor(netWorth);

    return {
      player: {
        id: player.id,
        cash: Number(player.cash),
        pendingCash: Number(player.pendingCash),
        earnedMilli: player.earnedMilli,
        earnedTodayMilli: player.earnedTodayMilli,
        depositCents: player.depositCents,
        plan: player.plan,
        influence: player.influence,
        seasonPts: player.seasonPts,
        adsToday: player.adsToday,
      },
      businesses, luxuries,
      totals: {
        incomePerSec: income, netWorth, mult,
        tier: current.name, nextTier: next ? { name: next.name, at: next.minNetWorth } : null,
        portfolioValue,
      },
    };
  }
}

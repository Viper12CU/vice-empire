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
    // Upsert con el negocio inicial anidado (una sola operación, sin jugador
    // a medias). El upsert de Prisma puede chocar con el @unique (P2002) si
    // dos primeras peticiones del mismo usuario llegan a la vez: se reintenta
    // una vez y la fila ya existe.
    const start = BUSINESSES.find((b) => b.id === NEW_PLAYER.startingBusinessId)!;
    const data = {
      where: { userId },
      update: {},
      create: {
        userId,
        cash: BigInt(NEW_PLAYER.cash),
        businesses: {
          create: { businessId: start.id, owned: 1, invested: BigInt(start.baseCost) },
        },
      },
    };
    return this.prisma.player.upsert(data).catch(async (e: unknown) => {
      if ((e as { code?: string })?.code === 'P2002') return this.prisma.player.upsert(data);
      throw e;
    });
  }

  /** Reinicia contadores si cambió el día (UTC). */
  async rollDay(player: Player): Promise<Player> {
    const now = new Date();
    const sameDay = player.countersDay.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
    if (sameDay) return player;
    // Compare-and-swap sobre countersDay: solo la primera petición que llega
    // tras el cambio de día reinicia; las demás re-leen el jugador ya reiniciado.
    await this.prisma.player.updateMany({
      where: { id: player.id, countersDay: player.countersDay },
      data: {
        countersDay: now, earnedTodayMilli: 0, collectsToday: 0, buysToday: 0,
        puzzleToday: false, missionsClaimed: [], adsToday: 0,
      },
    });
    return this.prisma.player.findUniqueOrThrow({ where: { id: player.id } });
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
    const capSec = planDef(player.plan).offlineCapH * 3600;
    const effective = elapsed <= ONLINE_FULL_RATE_SEC
      ? elapsed
      : Math.min(elapsed, capSec) * 0.5;
    const gained = rate > 0 ? BigInt(Math.floor(rate * effective)) : 0n;
    // Compare-and-swap sobre lastSettleAt: el intervalo se devenga una sola
    // vez aunque varias peticiones lo intenten a la vez (el polling de
    // estado convive con cualquier acción). Quien pierde la carrera re-lee
    // el jugador ya devengado y no suma nada.
    const res = await this.prisma.player.updateMany({
      where: { id: player.id, lastSettleAt: player.lastSettleAt },
      data: { lastSettleAt: now, ...(gained > 0n ? { pendingCash: { increment: gained } } : {}) },
    });
    if (res.count === 0) {
      return this.prisma.player.findUniqueOrThrow({ where: { id: player.id } });
    }
    return { ...player, lastSettleAt: now, pendingCash: player.pendingCash + gained };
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

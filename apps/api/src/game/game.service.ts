import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import { EconomyService } from '../economy/economy.service';
import { BUSINESSES, LUXURIES, EARN_RULES, businessCost, prestigeGain } from '@vice-empire/game-config';
import type { User } from '@prisma/client';

@Injectable()
export class GameService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
    private readonly economy: EconomyService,
  ) {}

  private async freshPlayer(user: User) {
    let p = await this.players.getOrCreatePlayer(user.id);
    p = await this.players.rollDay(p);
    p = await this.players.settle(p);
    return p;
  }

  async collect(user: User) {
    const p = await this.freshPlayer(user);
    // Transacción con la fila bloqueada: la caja se lee y se mueve una sola
    // vez aunque lleguen varios collect a la vez.
    await this.prisma.$transaction(async (tx) => {
      await this.economy.lockPlayer(tx, p.id);
      const fresh = await tx.player.findUniqueOrThrow({ where: { id: p.id } });
      const amount = fresh.pendingCash;
      if (amount <= 0n) return;
      await tx.player.update({
        where: { id: p.id },
        data: { pendingCash: 0n, cash: { increment: amount }, collectsToday: { increment: 1 } },
      });
      await tx.ledgerEntry.create({
        data: { playerId: p.id, kind: 'CASH_IN', currency: 'CASH', amount, ref: 'collect' },
      });
    });
    return this.players.state(user.id);
  }

  async buyBusiness(user: User, businessId: string) {
    const def = BUSINESSES.find((b) => b.id === businessId);
    if (!def) throw new NotFoundException('Negocio no encontrado');
    const p = await this.freshPlayer(user);
    // Cobro y entrega en la misma transacción, con el nivel releído dentro:
    // dos compras concurrentes pagan cada una el precio de su nivel.
    await this.prisma.$transaction(async (tx) => {
      await this.economy.lockPlayer(tx, p.id);
      const ownership = await tx.businessOwnership.findUnique({
        where: { playerId_businessId: { playerId: p.id, businessId } },
      });
      const owned = ownership?.owned ?? 0;
      const cost = BigInt(businessCost(def, owned));
      const ok = await this.economy.spendCash(p.id, cost, `buy:${businessId}`, tx);
      if (!ok) throw new BadRequestException('Efectivo insuficiente');
      await tx.businessOwnership.upsert({
        where: { playerId_businessId: { playerId: p.id, businessId } },
        update: { owned: { increment: 1 }, invested: { increment: cost } },
        create: { playerId: p.id, businessId, owned: 1, invested: cost },
      });
      await tx.player.update({ where: { id: p.id }, data: { buysToday: { increment: 1 } } });
    });
    return this.players.state(user.id);
  }

  async buyLuxury(user: User, luxuryId: string) {
    const def = LUXURIES.find((l) => l.id === luxuryId);
    if (!def) throw new NotFoundException('Lujo no encontrado');
    const p = await this.freshPlayer(user);
    await this.prisma.$transaction(async (tx) => {
      await this.economy.lockPlayer(tx, p.id);
      const existing = await tx.luxuryOwnership.findUnique({
        where: { playerId_luxuryId: { playerId: p.id, luxuryId } },
      });
      if (existing) throw new BadRequestException('Ya es tuyo');
      const ok = await this.economy.spendCash(p.id, BigInt(def.price), `luxury:${luxuryId}`, tx);
      if (!ok) throw new BadRequestException('Efectivo insuficiente');
      await tx.luxuryOwnership.create({ data: { playerId: p.id, luxuryId } });
    });
    return this.players.state(user.id);
  }

  /** Anuncio recompensado: duplica la caja sin recoger y suma el milli del anuncio (con tope). */
  async adDouble(user: User) {
    const p = await this.freshPlayer(user);
    // Un solo paso atómico bajo bloqueo: contador y duplicación no se pueden
    // colar dos veces ni superar el máximo diario de anuncios.
    await this.prisma.$transaction(async (tx) => {
      await this.economy.lockPlayer(tx, p.id);
      const fresh = await tx.player.findUniqueOrThrow({ where: { id: p.id } });
      if (fresh.adsToday >= EARN_RULES.adMaxPerDay) throw new BadRequestException('Máximo de anuncios con recompensa por hoy');
      if (fresh.pendingCash <= 0n) throw new BadRequestException('La caja está vacía');
      await tx.player.update({
        where: { id: p.id },
        data: { pendingCash: fresh.pendingCash * 2n, adsToday: { increment: 1 } },
      });
      await this.economy.addEarned(p.id, EARN_RULES.adMilli, 'ad', tx);
    });
    return this.players.state(user.id);
  }

  async prestige(user: User) {
    const state = await this.players.state(user.id);
    const gain = prestigeGain(state.totals.netWorth);
    if (gain <= 0) throw new BadRequestException('Patrimonio insuficiente para un nuevo capítulo');
    const p = await this.players.getOrCreatePlayer(user.id);
    const start = BUSINESSES[0];
    await this.prisma.$transaction(async (tx) => {
      await tx.businessOwnership.deleteMany({ where: { playerId: p.id } });
      await tx.luxuryOwnership.deleteMany({ where: { playerId: p.id } });
      await tx.shareHolding.deleteMany({ where: { playerId: p.id } });
      await tx.player.update({
        where: { id: p.id },
        data: { cash: 250n, pendingCash: 0n, influence: { increment: gain }, lastSettleAt: new Date() },
      });
      await tx.businessOwnership.create({
        data: { playerId: p.id, businessId: start.id, owned: 1, invested: BigInt(start.baseCost) },
      });
    });
    return this.players.state(user.id);
  }
}

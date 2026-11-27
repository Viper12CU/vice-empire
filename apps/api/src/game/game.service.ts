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
    const amount = p.pendingCash;
    if (amount <= 0n) return this.players.state(user.id);
    await this.prisma.player.update({
      where: { id: p.id },
      data: { pendingCash: 0n, cash: { increment: amount }, collectsToday: { increment: 1 } },
    });
    await this.prisma.ledgerEntry.create({
      data: { playerId: p.id, kind: 'CASH_IN', currency: 'CASH', amount, ref: 'collect' },
    });
    return this.players.state(user.id);
  }

  async buyBusiness(user: User, businessId: string) {
    const def = BUSINESSES.find((b) => b.id === businessId);
    if (!def) throw new NotFoundException('Negocio no encontrado');
    const p = await this.freshPlayer(user);
    const ownership = await this.prisma.businessOwnership.findUnique({
      where: { playerId_businessId: { playerId: p.id, businessId } },
    });
    const owned = ownership?.owned ?? 0;
    const cost = BigInt(businessCost(def, owned));
    const ok = await this.economy.spendCash(p.id, cost, `buy:${businessId}`);
    if (!ok) throw new BadRequestException('Efectivo insuficiente');
    await this.prisma.businessOwnership.upsert({
      where: { playerId_businessId: { playerId: p.id, businessId } },
      update: { owned: { increment: 1 }, invested: { increment: cost } },
      create: { playerId: p.id, businessId, owned: 1, invested: cost },
    });
    await this.prisma.player.update({ where: { id: p.id }, data: { buysToday: { increment: 1 } } });
    return this.players.state(user.id);
  }

  async buyLuxury(user: User, luxuryId: string) {
    const def = LUXURIES.find((l) => l.id === luxuryId);
    if (!def) throw new NotFoundException('Lujo no encontrado');
    const p = await this.freshPlayer(user);
    const existing = await this.prisma.luxuryOwnership.findUnique({
      where: { playerId_luxuryId: { playerId: p.id, luxuryId } },
    });
    if (existing) throw new BadRequestException('Ya es tuyo');
    const ok = await this.economy.spendCash(p.id, BigInt(def.price), `luxury:${luxuryId}`);
    if (!ok) throw new BadRequestException('Efectivo insuficiente');
    await this.prisma.luxuryOwnership.create({ data: { playerId: p.id, luxuryId } });
    return this.players.state(user.id);
  }

  /** Anuncio recompensado: duplica la caja sin recoger y suma el milli del anuncio (con tope). */
  async adDouble(user: User) {
    const p = await this.freshPlayer(user);
    if (p.adsToday >= EARN_RULES.adMaxPerDay) throw new BadRequestException('Máximo de anuncios con recompensa por hoy');
    if (p.pendingCash <= 0n) throw new BadRequestException('La caja está vacía');
    await this.prisma.player.update({
      where: { id: p.id },
      data: { pendingCash: p.pendingCash, adsToday: { increment: 1 } },
    });
    await this.prisma.player.update({
      where: { id: p.id },
      data: { pendingCash: { increment: p.pendingCash } }, // suma otro tanto = ×2
    });
    await this.economy.addEarned(p.id, EARN_RULES.adMilli, 'ad');
    return this.players.state(user.id);
  }

  async prestige(user: User) {
    const state = await this.players.state(user.id);
    const gain = prestigeGain(state.totals.netWorth);
    if (gain <= 0) throw new BadRequestException('Patrimonio insuficiente para un nuevo capítulo');
    const p = await this.players.getOrCreatePlayer(user.id);
    const start = BUSINESSES[0];
    await this.prisma.$transaction([
      this.prisma.businessOwnership.deleteMany({ where: { playerId: p.id } }),
      this.prisma.luxuryOwnership.deleteMany({ where: { playerId: p.id } }),
      this.prisma.shareHolding.deleteMany({ where: { playerId: p.id } }),
      this.prisma.player.update({
        where: { id: p.id },
        data: { cash: 250n, pendingCash: 0n, influence: { increment: gain }, lastSettleAt: new Date() },
      }),
    ]);
    await this.prisma.businessOwnership.create({
      data: { playerId: p.id, businessId: start.id, owned: 1, invested: BigInt(start.baseCost) },
    });
    return this.players.state(user.id);
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EARN_RULES } from '@vice-empire/game-config';

/**
 * Único punto por el que se mueven los saldos. Todo movimiento deja
 * asiento en el ledger (append-only) dentro de la misma transacción.
 */
@Injectable()
export class EconomyService {
  constructor(private readonly prisma: PrismaService) {}

  async addCash(playerId: string, amount: bigint, ref: string) {
    if (amount <= 0n) return;
    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: playerId }, data: { cash: { increment: amount } } }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'CASH_IN', currency: 'CASH', amount, ref } }),
    ]);
  }

  async spendCash(playerId: string, amount: bigint, ref: string): Promise<boolean> {
    const p = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!p || p.cash < amount) return false;
    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: playerId }, data: { cash: { decrement: amount } } }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'CASH_OUT', currency: 'CASH', amount, ref } }),
    ]);
    return true;
  }

  /**
   * Acredita saldo retirable respetando el tope diario global.
   * Devuelve los milli realmente acreditados (puede ser menos que lo pedido).
   */
  async addEarned(playerId: string, milli: number, ref: string): Promise<number> {
    const p = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!p) return 0;
    const room = Math.max(0, EARN_RULES.dailyCapMilli - p.earnedTodayMilli);
    const add = Math.min(milli, room);
    if (add <= 0) return 0;
    await this.prisma.$transaction([
      this.prisma.player.update({
        where: { id: playerId },
        data: { earnedMilli: { increment: add }, earnedTodayMilli: { increment: add } },
      }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'EARN_IN', currency: 'EARNED', amount: BigInt(add), ref } }),
    ]);
    return add;
  }

  async spendEarned(playerId: string, milli: number, ref: string): Promise<boolean> {
    const p = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!p || p.earnedMilli < milli) return false;
    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: playerId }, data: { earnedMilli: { decrement: milli } } }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'EARN_OUT', currency: 'EARNED', amount: BigInt(milli), ref } }),
    ]);
    return true;
  }

  async addDeposit(playerId: string, cents: number, ref: string) {
    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: playerId }, data: { depositCents: { increment: cents } } }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'DEPOSIT_IN', currency: 'DEPOSIT', amount: BigInt(cents), ref } }),
    ]);
  }

  async spendDeposit(playerId: string, cents: number, ref: string): Promise<boolean> {
    const p = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!p || p.depositCents < cents) return false;
    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: playerId }, data: { depositCents: { decrement: cents } } }),
      this.prisma.ledgerEntry.create({ data: { playerId, kind: 'DEPOSIT_OUT', currency: 'DEPOSIT', amount: BigInt(cents), ref } }),
    ]);
    return true;
  }
}

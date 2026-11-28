import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EARN_RULES } from '@vice-empire/game-config';
import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Único punto por el que se mueven los saldos. Garantías de atomicidad:
 * - Todo movimiento deja asiento en el ledger (append-only) dentro de la
 *   misma transacción que el cambio de saldo: o ocurren ambos o ninguno.
 * - Los débitos son condicionales en una sola sentencia
 *   (UPDATE ... WHERE saldo >= importe): dos peticiones concurrentes no
 *   pueden gastar dos veces el mismo saldo ni dejarlo negativo.
 * - Los créditos con tope (addEarned) bloquean la fila del jugador
 *   (SELECT ... FOR UPDATE) antes de leer el contador diario.
 * Los métodos aceptan un cliente de transacción opcional para componer
 * operaciones mayores (cobrar una misión, retirar, confirmar un depósito)
 * en una única transacción que abarque saldo, ledger y estado.
 */
@Injectable()
export class EconomyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ejecuta fn dentro de la transacción dada o abre una nueva. */
  private async inTx<T>(tx: Tx | undefined, fn: (db: Tx) => Promise<T>): Promise<T> {
    if (tx) return fn(tx);
    return this.prisma.$transaction((t) => fn(t));
  }

  /** Bloquea la fila del jugador hasta que termine la transacción. */
  async lockPlayer(tx: Tx, playerId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "Player" WHERE id = ${playerId} FOR UPDATE`;
  }

  async addCash(playerId: string, amount: bigint, ref: string, tx?: Tx) {
    if (amount <= 0n) return;
    await this.inTx(tx, async (db) => {
      await db.player.update({ where: { id: playerId }, data: { cash: { increment: amount } } });
      await db.ledgerEntry.create({ data: { playerId, kind: 'CASH_IN', currency: 'CASH', amount, ref } });
    });
  }

  async spendCash(playerId: string, amount: bigint, ref: string, tx?: Tx): Promise<boolean> {
    if (amount <= 0n) return false;
    return this.inTx(tx, async (db) => {
      const res = await db.player.updateMany({
        where: { id: playerId, cash: { gte: amount } },
        data: { cash: { decrement: amount } },
      });
      if (res.count === 0) return false;
      await db.ledgerEntry.create({ data: { playerId, kind: 'CASH_OUT', currency: 'CASH', amount, ref } });
      return true;
    });
  }

  /**
   * Acredita saldo retirable respetando el tope diario global.
   * Devuelve los milli realmente acreditados (puede ser menos que lo pedido).
   * La fila se bloquea antes de leer el contador: el tope no se puede
   * superar con acreditaciones paralelas.
   */
  async addEarned(playerId: string, milli: number, ref: string, tx?: Tx): Promise<number> {
    if (milli <= 0) return 0;
    return this.inTx(tx, async (db) => {
      await this.lockPlayer(db, playerId);
      const p = await db.player.findUnique({ where: { id: playerId }, select: { earnedTodayMilli: true } });
      if (!p) return 0;
      const room = Math.max(0, EARN_RULES.dailyCapMilli - p.earnedTodayMilli);
      const add = Math.min(milli, room);
      if (add <= 0) return 0;
      await db.player.update({
        where: { id: playerId },
        data: { earnedMilli: { increment: add }, earnedTodayMilli: { increment: add } },
      });
      await db.ledgerEntry.create({ data: { playerId, kind: 'EARN_IN', currency: 'EARNED', amount: BigInt(add), ref } });
      return add;
    });
  }

  async spendEarned(playerId: string, milli: number, ref: string, tx?: Tx): Promise<boolean> {
    if (milli <= 0) return false;
    return this.inTx(tx, async (db) => {
      const res = await db.player.updateMany({
        where: { id: playerId, earnedMilli: { gte: milli } },
        data: { earnedMilli: { decrement: milli } },
      });
      if (res.count === 0) return false;
      await db.ledgerEntry.create({ data: { playerId, kind: 'EARN_OUT', currency: 'EARNED', amount: BigInt(milli), ref } });
      return true;
    });
  }

  async addDeposit(playerId: string, cents: number, ref: string, tx?: Tx, idempotencyKey?: string) {
    if (cents <= 0) return;
    await this.inTx(tx, async (db) => {
      await db.player.update({ where: { id: playerId }, data: { depositCents: { increment: cents } } });
      await db.ledgerEntry.create({
        data: { playerId, kind: 'DEPOSIT_IN', currency: 'DEPOSIT', amount: BigInt(cents), ref, idempotencyKey: idempotencyKey ?? null },
      });
    });
  }

  async spendDeposit(playerId: string, cents: number, ref: string, tx?: Tx): Promise<boolean> {
    if (cents <= 0) return false;
    return this.inTx(tx, async (db) => {
      const res = await db.player.updateMany({
        where: { id: playerId, depositCents: { gte: cents } },
        data: { depositCents: { decrement: cents } },
      });
      if (res.count === 0) return false;
      await db.ledgerEntry.create({ data: { playerId, kind: 'DEPOSIT_OUT', currency: 'DEPOSIT', amount: BigInt(cents), ref } });
      return true;
    });
  }
}

import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import { EconomyService } from '../economy/economy.service';
import { planDef, PLANS, WITHDRAW_MIN_QVAPAY } from '@vice-empire/game-config';
import type { User } from '@prisma/client';

const isProd = () => process.env.NODE_ENV === 'production';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
    private readonly economy: EconomyService,
  ) {}

  /**
   * Confirmación idempotente y atómica: el depósito se reclama con un update
   * condicional (PENDING → CONFIRMED) y el abono va en la misma transacción,
   * con la clave de idempotencia del ledger `deposit:<id>`. Dos entregas
   * concurrentes del webhook abonan una sola vez, y un fallo intermedio no
   * deja el depósito confirmado sin abonar (se revierte todo).
   * Devuelve true solo si esta llamada fue la que confirmó.
   */
  private async confirmDeposit(depositId: string, playerId: string, cents: number): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.deposit.updateMany({
        where: { id: depositId, status: 'PENDING' },
        data: { status: 'CONFIRMED', confirmedAt: new Date() },
      });
      if (claim.count === 0) return false;
      await this.economy.addDeposit(playerId, cents, 'deposit', tx, `deposit:${depositId}`);
      return true;
    });
  }

  /** Depósito cripto: crea la intención. En desarrollo se autoconfirma (sin dinero real). */
  async depositCrypto(user: User, asset: string, amountUsd: number) {
    if (!(amountUsd > 0)) throw new BadRequestException('Importe inválido');
    const player = await this.players.getOrCreatePlayer(user.id);
    const cents = Math.round(amountUsd * 100);
    const dep = await this.prisma.deposit.create({
      data: { playerId: player.id, rail: 'CRYPTO', asset, amountCents: cents, status: 'PENDING' },
    });
    const address = process.env.TON_DEPOSIT_ADDRESS || 'DEMO-ADDRESS-configura-TON_DEPOSIT_ADDRESS';
    if (!isProd()) await this.confirmDeposit(dep.id, player.id, cents);
    return { deposit: { ...dep, status: isProd() ? dep.status : 'CONFIRMED' }, address, network: 'TON' };
  }

  /**
   * Depósito QvaPay: crea la factura con la API oficial (create_invoice).
   * Sin credenciales configuradas y fuera de producción, se autoconfirma para poder probar el flujo.
   * La confirmación real en producción llega por el webhook firmado, nunca por el navegador.
   */
  async depositQvapay(user: User, amountUsd: number) {
    if (!(amountUsd > 0)) throw new BadRequestException('Importe inválido');
    const player = await this.players.getOrCreatePlayer(user.id);
    const cents = Math.round(amountUsd * 100);
    const dep = await this.prisma.deposit.create({
      data: { playerId: player.id, rail: 'QVAPAY', asset: 'USD', amountCents: cents, status: 'PENDING' },
    });
    const appId = process.env.QVAPAY_APP_ID;
    const appSecret = process.env.QVAPAY_APP_SECRET;
    if (!appId || !appSecret) {
      if (isProd()) throw new BadRequestException('QvaPay no configurado en el servidor');
      await this.confirmDeposit(dep.id, player.id, cents);
      return { deposit: { ...dep, status: 'CONFIRMED' }, dev: true };
    }
    const base = process.env.QVAPAY_BASE_URL || 'https://qvapay.com/api/v2';
    const res = await fetch(`${base}/create_invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'app-id': appId, 'app-secret': appSecret },
      body: JSON.stringify({
        amount: amountUsd,
        description: 'Vice Empire — saldo de depósitos',
        remote_id: dep.id,
      }),
    });
    if (!res.ok) {
      await this.prisma.deposit.update({ where: { id: dep.id }, data: { status: 'FAILED' } });
      throw new BadRequestException(`QvaPay rechazó la factura (HTTP ${res.status})`);
    }
    const data: any = await res.json().catch(() => ({}));
    const updated = await this.prisma.deposit.update({
      where: { id: dep.id },
      data: { externalId: data?.uuid ?? data?.id ?? null, payUrl: data?.url ?? data?.payment_url ?? null },
    });
    return { deposit: updated, payUrl: updated.payUrl };
  }

  /**
   * Verifica la firma del webhook según la documentación oficial de QvaPay:
   * cabecera `x-qvapay-signature` = `sha256=<hex>` con el HMAC-SHA256 del
   * cuerpo crudo usando el app-secret como llave, comparado en tiempo
   * constante; y `x-qvapay-timestamp` dentro de una ventana de ±300 s
   * contra replays. Sin app-secret configurado no hay forma de autenticar
   * el aviso: en producción se rechaza (fail-closed) y en desarrollo se
   * acepta para poder probar el flujo.
   */
  private verifyQvapaySignature(rawBody: Buffer | undefined, signature?: string, timestamp?: string) {
    const secret = process.env.QVAPAY_APP_SECRET;
    if (!secret) {
      if (isProd()) throw new UnauthorizedException('QvaPay no configurado: webhook rechazado');
      return;
    }
    if (!rawBody || !signature || !timestamp) {
      throw new UnauthorizedException('Webhook de QvaPay sin firma');
    }
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
      throw new UnauthorizedException('Webhook de QvaPay fuera de la ventana de tiempo');
    }
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const received = signature.replace(/^sha256=/, '').toLowerCase();
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(received, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Firma del webhook de QvaPay inválida');
    }
  }

  /**
   * Webhook de QvaPay: la única fuente de verdad de un pago. Se acredita el
   * importe guardado en la intención de depósito, nunca el que diga el body.
   * La acreditación es idempotente (confirmDeposit): un depósito CONFIRMED
   * no se acredita dos veces.
   */
  async qvapayWebhook(body: { remote_id?: string; status?: string }, rawBody?: Buffer, signature?: string, timestamp?: string) {
    this.verifyQvapaySignature(rawBody, signature, timestamp);
    if (!body?.remote_id) return { ok: false };
    const dep = await this.prisma.deposit.findUnique({ where: { id: body.remote_id } });
    if (!dep) return { ok: true };
    const paid = ['paid', 'completed', 'success', 'confirmed'].includes((body.status ?? '').toLowerCase());
    if (!paid) return { ok: true };
    // La idempotencia vive en confirmDeposit (reclamo condicional + abono
    // en la misma transacción): un webhook repetido o concurrente no abona dos veces.
    await this.confirmDeposit(dep.id, dep.playerId, dep.amountCents);
    return { ok: true };
  }

  /** Compra de plan VIP contra el saldo de depósitos. El plan nunca sube la ganancia en USDT. */
  async buyPlan(user: User, planId: string) {
    const def = PLANS.find((p) => p.id === planId);
    if (!def || def.priceUsd <= 0) throw new BadRequestException('Plan no comprable');
    const player = await this.players.getOrCreatePlayer(user.id);
    // Cobro y aplicación del plan en la misma transacción: nunca queda un
    // plan pagado y no aplicado (ni aplicado sin pagar) por un fallo intermedio.
    await this.prisma.$transaction(async (tx) => {
      await this.economy.lockPlayer(tx, player.id);
      const fresh = await tx.player.findUniqueOrThrow({ where: { id: player.id } });
      if (fresh.plan === planId) throw new BadRequestException('Ya tienes este plan');
      const ok = await this.economy.spendDeposit(player.id, def.priceUsd * 100, `plan:${planId}`, tx);
      if (!ok) throw new BadRequestException('Saldo de depósitos insuficiente');
      await tx.player.update({ where: { id: player.id }, data: { plan: planId } });
    });
    return this.players.state(user.id);
  }

  /** Retiro del saldo retirable. Queda REQUESTED: el pago lo firma el operador en el lote. */
  async withdraw(user: User, rail: string, amountUsd: number, destination: string) {
    if (!(amountUsd > 0) || !destination?.trim()) throw new BadRequestException('Datos inválidos');
    const player = await this.players.getOrCreatePlayer(user.id);
    const min = rail === 'QVAPAY' ? WITHDRAW_MIN_QVAPAY : planDef(player.plan).withdrawMinCrypto;
    if (amountUsd < min) throw new BadRequestException(`El mínimo por ${rail} es $${min}`);
    const milli = Math.round(amountUsd * 1000);
    // Débito y solicitud en la misma transacción: si la solicitud no se crea,
    // el saldo no se descuenta (antes el jugador podía perder el saldo sin
    // dejar solicitud registrada).
    const w = await this.prisma.$transaction(async (tx) => {
      const ok = await this.economy.spendEarned(player.id, milli, `withdraw:${rail}`, tx);
      if (!ok) throw new BadRequestException('Saldo retirable insuficiente');
      return tx.withdrawal.create({
        data: { playerId: player.id, rail, amountCents: Math.round(amountUsd * 100), destination: destination.trim(), status: 'REQUESTED' },
      });
    });
    return { withdrawal: w, state: await this.players.state(user.id) };
  }

  async transactions(user: User) {
    const player = await this.players.getOrCreatePlayer(user.id);
    const [deposits, withdrawals] = await Promise.all([
      this.prisma.deposit.findMany({ where: { playerId: player.id }, orderBy: { createdAt: 'desc' }, take: 25 }),
      this.prisma.withdrawal.findMany({ where: { playerId: player.id }, orderBy: { createdAt: 'desc' }, take: 25 }),
    ]);
    return { deposits, withdrawals };
  }
}

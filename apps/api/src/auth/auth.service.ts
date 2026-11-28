import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import type { User } from '@prisma/client';

interface TelegramUser { id: number; username?: string; first_name?: string }

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
  ) {}

  private get jwtSecret(): string {
    return process.env.JWT_SECRET || 'dev-secret-cambiar';
  }

  /** Valida el initData de Telegram WebApp (HMAC-SHA256, clave "WebAppData"). */
  validateInitData(initData: string, botToken: string): TelegramUser {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) throw new UnauthorizedException('initData sin hash');
    params.delete('hash');
    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computed = createHmac('sha256', secret).update(dataCheckString).digest('hex');
    if (computed !== hash) throw new UnauthorizedException('initData inválido');
    const userJson = params.get('user');
    if (!userJson) throw new UnauthorizedException('initData sin usuario');
    return JSON.parse(userJson) as TelegramUser;
  }

  async upsertTelegramUser(tg: TelegramUser, startParam?: string): Promise<User> {
    // El upsert de Prisma no es inmune a carreras: dos primeros logins
    // simultáneos del mismo usuario pueden chocar con el @unique (P2002).
    // Al reintentar, la fila ya existe y se resuelve por la vía de update.
    const data = {
      where: { telegramId: BigInt(tg.id) },
      update: { username: tg.username, firstName: tg.first_name },
      create: { telegramId: BigInt(tg.id), username: tg.username, firstName: tg.first_name },
    };
    const user = await this.prisma.user.upsert(data).catch(async (e: unknown) => {
      if ((e as { code?: string })?.code === 'P2002') return this.prisma.user.upsert(data);
      throw e;
    });
    const player = await this.players.getOrCreatePlayer(user.id);
    // Referido: start_param = ref_<playerIdDelReferente>
    if (startParam?.startsWith('ref_')) {
      const referrerId = startParam.slice(4);
      if (referrerId && referrerId !== player.id) {
        await this.prisma.referral.upsert({
          where: { referredPlayerId: player.id },
          update: {},
          create: { referrerPlayerId: referrerId, referredPlayerId: player.id },
        }).catch(() => undefined);
        await this.prisma.player.update({
          where: { id: player.id }, data: { referredById: referrerId },
        }).catch(() => undefined);
      }
    }
    return user;
  }

  issueToken(user: User): string {
    return jwt.sign({ sub: user.id, tg: user.telegramId.toString() }, this.jwtSecret, { expiresIn: '30d' });
  }

  verifyToken(token: string): { sub: string } {
    return jwt.verify(token, this.jwtSecret) as { sub: string };
  }
}

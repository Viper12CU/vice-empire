import { Body, Controller, Post, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { devLoginEnabled } from '../config/env';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Login real: el frontend envía el initData crudo de Telegram.WebApp. */
  @Post('telegram')
  async telegram(@Body() body: { initData: string }) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new UnauthorizedException('El servidor no tiene TELEGRAM_BOT_TOKEN');
    const tg = this.auth.validateInitData(body.initData, token);
    const startParam = new URLSearchParams(body.initData).get('start_param') ?? undefined;
    const user = await this.auth.upsertTelegramUser(tg, startParam);
    return { token: this.auth.issueToken(user) };
  }

  /**
   * Login de desarrollo: SOLO funciona con la flag explícita DEV_LOGIN=1.
   * Permite probar el juego en el navegador sin Telegram. Nunca se activa
   * por ausencia de otra variable: impersona cualquier telegramId.
   */
  @Post('dev')
  async dev(@Body() body: { telegramId?: number; username?: string }) {
    if (!devLoginEnabled()) throw new UnauthorizedException('Login dev deshabilitado');
    const user = await this.auth.upsertTelegramUser({
      id: body.telegramId ?? 1000001,
      username: body.username ?? 'dev_player',
      first_name: 'Dev',
    });
    return { token: this.auth.issueToken(user) };
  }
}

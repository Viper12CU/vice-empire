import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @UseGuards(JwtGuard)
  @Post('deposit/crypto')
  depositCrypto(@CurrentUser() user: User, @Body() b: { asset: string; amountUsd: number }) {
    return this.wallet.depositCrypto(user, b.asset, b.amountUsd);
  }

  @UseGuards(JwtGuard)
  @Post('deposit/qvapay')
  depositQvapay(@CurrentUser() user: User, @Body() b: { amountUsd: number }) {
    return this.wallet.depositQvapay(user, b.amountUsd);
  }

  /** Sin guard a propósito: lo llama QvaPay. Ver la nota de firma en el servicio. */
  @Post('qvapay/webhook')
  webhook(@Body() body: { remote_id?: string; status?: string }) {
    return this.wallet.qvapayWebhook(body);
  }

  @UseGuards(JwtGuard)
  @Post('buy-plan')
  buyPlan(@CurrentUser() user: User, @Body() b: { planId: string }) {
    return this.wallet.buyPlan(user, b.planId);
  }

  @UseGuards(JwtGuard)
  @Post('withdraw')
  withdraw(@CurrentUser() user: User, @Body() b: { rail: string; amountUsd: number; destination: string }) {
    return this.wallet.withdraw(user, b.rail, b.amountUsd, b.destination);
  }

  @UseGuards(JwtGuard)
  @Get('transactions')
  transactions(@CurrentUser() user: User) {
    return this.wallet.transactions(user);
  }
}

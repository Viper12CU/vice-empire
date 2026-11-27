import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { StocksService } from './stocks.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('stocks')
@UseGuards(JwtGuard)
export class StocksController {
  constructor(private readonly stocks: StocksService) {}

  @Get() list(@CurrentUser() user: User) { return this.stocks.list(user); }
  @Post('buy') buy(@CurrentUser() user: User, @Body() b: { symbol: string; shares: number }) { return this.stocks.buy(user, b.symbol, b.shares); }
  @Post('sell') sell(@CurrentUser() user: User, @Body() b: { symbol: string; shares: number }) { return this.stocks.sell(user, b.symbol, b.shares); }
}

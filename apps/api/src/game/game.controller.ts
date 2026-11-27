import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { GameService } from './game.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('game')
@UseGuards(JwtGuard)
export class GameController {
  constructor(private readonly game: GameService) {}

  @Post('collect') collect(@CurrentUser() user: User) { return this.game.collect(user); }
  @Post('buy-business') buyBusiness(@CurrentUser() user: User, @Body() b: { businessId: string }) { return this.game.buyBusiness(user, b.businessId); }
  @Post('buy-luxury') buyLuxury(@CurrentUser() user: User, @Body() b: { luxuryId: string }) { return this.game.buyLuxury(user, b.luxuryId); }
  @Post('ad-double') adDouble(@CurrentUser() user: User) { return this.game.adDouble(user); }
  @Post('prestige') prestige(@CurrentUser() user: User) { return this.game.prestige(user); }
}

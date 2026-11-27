import { Controller, Get, UseGuards } from '@nestjs/common';
import { PlayersService } from './players.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('me')
@UseGuards(JwtGuard)
export class PlayersController {
  constructor(private readonly players: PlayersService) {}

  @Get()
  async me(@CurrentUser() user: User) {
    return this.players.state(user.id);
  }
}

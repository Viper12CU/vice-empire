import { Controller, Get, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('league')
@UseGuards(JwtGuard)
export class LeagueController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
  ) {}

  /** MVP: tabla global por puntos de temporada. Los grupos de ~30 llegan con la escala. */
  @Get()
  async league(@CurrentUser() user: User) {
    const me = await this.players.getOrCreatePlayer(user.id);
    const top = await this.prisma.player.findMany({
      orderBy: { seasonPts: 'desc' },
      take: 20,
      include: { user: { select: { username: true, firstName: true } } },
    });
    const above = await this.prisma.player.count({ where: { seasonPts: { gt: me.seasonPts } } });
    return {
      entries: top.map((p, i) => ({
        rank: i + 1,
        name: p.user.username ?? p.user.firstName ?? 'Jugador',
        pts: p.seasonPts,
        me: p.id === me.id,
      })),
      myRank: above + 1,
      myPts: me.seasonPts,
    };
  }
}

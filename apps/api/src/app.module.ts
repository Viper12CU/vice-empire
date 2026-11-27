import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { PlayersModule } from './players/players.module';
import { GameModule } from './game/game.module';
import { StocksModule } from './stocks/stocks.module';
import { MissionsModule } from './missions/missions.module';
import { WalletModule } from './wallet/wallet.module';
import { LeagueModule } from './league/league.module';

@Module({
  imports: [PrismaModule, AuthModule, PlayersModule, GameModule, StocksModule, MissionsModule, WalletModule, LeagueModule],
})
export class AppModule {}

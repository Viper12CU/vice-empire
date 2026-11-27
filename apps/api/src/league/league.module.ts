import { Module } from '@nestjs/common';
import { LeagueController } from './league.controller';
import { PlayersModule } from '../players/players.module';

@Module({ imports: [PlayersModule], controllers: [LeagueController] })
export class LeagueModule {}

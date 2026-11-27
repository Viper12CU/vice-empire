import { Module } from '@nestjs/common';
import { GameService } from './game.service';
import { GameController } from './game.controller';
import { PlayersModule } from '../players/players.module';

@Module({ imports: [PlayersModule], providers: [GameService], controllers: [GameController] })
export class GameModule {}

import { Module } from '@nestjs/common';
import { StocksService } from './stocks.service';
import { StocksController } from './stocks.controller';
import { PlayersModule } from '../players/players.module';

@Module({ imports: [PlayersModule], providers: [StocksService], controllers: [StocksController] })
export class StocksModule {}

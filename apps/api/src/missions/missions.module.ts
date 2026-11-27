import { Module } from '@nestjs/common';
import { MissionsService } from './missions.service';
import { MissionsController } from './missions.controller';
import { PlayersModule } from '../players/players.module';

@Module({ imports: [PlayersModule], providers: [MissionsService], controllers: [MissionsController] })
export class MissionsModule {}

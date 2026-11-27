import { Module } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { WalletController } from './wallet.controller';
import { PlayersModule } from '../players/players.module';

@Module({ imports: [PlayersModule], providers: [WalletService], controllers: [WalletController] })
export class WalletModule {}

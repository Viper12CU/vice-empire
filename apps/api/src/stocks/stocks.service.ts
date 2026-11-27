import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import { EconomyService } from '../economy/economy.service';
import { STOCKS, STOCK_SPREAD } from '@vice-empire/game-config';
import type { User } from '@prisma/client';

@Injectable()
export class StocksService implements OnModuleInit {
  private history = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
    private readonly economy: EconomyService,
  ) {}

  async onModuleInit() {
    for (const s of STOCKS) {
      await this.prisma.stockPrice.upsert({
        where: { symbol: s.symbol },
        update: {},
        create: { symbol: s.symbol, price: s.startPrice },
      });
      this.history.set(s.symbol, [s.startPrice]);
    }
    if (process.env.DISABLE_STOCK_TICKER !== '1') {
      setInterval(() => { void this.tick(); }, 3000);
    }
  }

  /** Paseo aleatorio de precios, en servidor (el cliente nunca decide precios). */
  private async tick() {
    for (const s of STOCKS) {
      const row = await this.prisma.stockPrice.findUnique({ where: { symbol: s.symbol } });
      if (!row) continue;
      const drift = (Math.random() - 0.485) * 2 * s.volatility;
      const price = Math.max(0.5, row.price * (1 + drift));
      await this.prisma.stockPrice.update({ where: { symbol: s.symbol }, data: { price } });
      const h = this.history.get(s.symbol) ?? [];
      h.push(price); if (h.length > 24) h.shift();
      this.history.set(s.symbol, h);
    }
  }

  async list(user: User) {
    const player = await this.players.getOrCreatePlayer(user.id);
    const [prices, holdings] = await Promise.all([
      this.prisma.stockPrice.findMany(),
      this.prisma.shareHolding.findMany({ where: { playerId: player.id } }),
    ]);
    const priceMap = new Map(prices.map((p) => [p.symbol, p.price]));
    const holdMap = new Map(holdings.map((h) => [h.symbol, h.shares]));
    return {
      stocks: STOCKS.map((s) => ({
        symbol: s.symbol, name: s.name,
        price: priceMap.get(s.symbol) ?? s.startPrice,
        history: this.history.get(s.symbol) ?? [s.startPrice],
        shares: holdMap.get(s.symbol) ?? 0,
      })),
      spread: STOCK_SPREAD,
    };
  }

  async buy(user: User, symbol: string, shares: number) {
    const def = STOCKS.find((s) => s.symbol === symbol);
    if (!def || !(shares > 0)) throw new BadRequestException('Orden inválida');
    const player = await this.players.getOrCreatePlayer(user.id);
    const row = await this.prisma.stockPrice.findUnique({ where: { symbol } });
    if (!row) throw new BadRequestException('Sin precio');
    const unit = row.price * (1 + STOCK_SPREAD / 2);
    const cost = BigInt(Math.ceil(unit * shares));
    const ok = await this.economy.spendCash(player.id, cost, `stock-buy:${symbol}`);
    if (!ok) throw new BadRequestException('Efectivo insuficiente');
    await this.prisma.shareHolding.upsert({
      where: { playerId_symbol: { playerId: player.id, symbol } },
      update: { shares: { increment: shares } },
      create: { playerId: player.id, symbol, shares },
    });
    return this.list(user);
  }

  async sell(user: User, symbol: string, shares: number) {
    const def = STOCKS.find((s) => s.symbol === symbol);
    if (!def || !(shares > 0)) throw new BadRequestException('Orden inválida');
    const player = await this.players.getOrCreatePlayer(user.id);
    const holding = await this.prisma.shareHolding.findUnique({
      where: { playerId_symbol: { playerId: player.id, symbol } },
    });
    if (!holding || holding.shares < shares) throw new BadRequestException('No tienes tantas acciones');
    const row = await this.prisma.stockPrice.findUnique({ where: { symbol } });
    if (!row) throw new BadRequestException('Sin precio');
    const unit = row.price * (1 - STOCK_SPREAD / 2);
    const proceeds = BigInt(Math.floor(unit * shares));
    await this.prisma.shareHolding.update({
      where: { playerId_symbol: { playerId: player.id, symbol } },
      data: { shares: { decrement: shares } },
    });
    await this.economy.addCash(player.id, proceeds, `stock-sell:${symbol}`);
    return this.list(user);
  }
}

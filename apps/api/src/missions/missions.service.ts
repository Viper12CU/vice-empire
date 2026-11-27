import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlayersService } from '../players/players.service';
import { EconomyService } from '../economy/economy.service';
import { DAILY_MISSIONS, PUZZLE } from '@vice-empire/game-config';
import type { User } from '@prisma/client';

const PUZZLE_OPTIONS = [2, 3, 5];

@Injectable()
export class MissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly players: PlayersService,
    private readonly economy: EconomyService,
  ) {}

  private progressOf(key: string, p: { collectsToday: number; buysToday: number; puzzleToday: boolean }): number {
    if (key === 'collects') return p.collectsToday;
    if (key === 'buys') return p.buysToday;
    if (key === 'puzzle') return p.puzzleToday ? 1 : 0;
    return 0;
  }

  async list(user: User) {
    let p = await this.players.getOrCreatePlayer(user.id);
    p = await this.players.rollDay(p);
    return {
      missions: DAILY_MISSIONS.map((m) => ({
        key: m.key, title: m.title, goal: m.goal,
        cashReward: m.cashReward, earnMilli: m.earnMilli,
        progress: this.progressOf(m.key, p),
        claimed: p.missionsClaimed.includes(m.key),
      })),
      puzzleDone: p.puzzleToday,
      puzzleOptions: PUZZLE_OPTIONS,
    };
  }

  async claim(user: User, key: string) {
    const def = DAILY_MISSIONS.find((m) => m.key === key);
    if (!def) throw new BadRequestException('Misión no encontrada');
    let p = await this.players.getOrCreatePlayer(user.id);
    p = await this.players.rollDay(p);
    if (p.missionsClaimed.includes(key)) throw new BadRequestException('Ya cobrada');
    if (this.progressOf(key, p) < def.goal) throw new BadRequestException('Aún no completada');
    await this.economy.addCash(p.id, BigInt(def.cashReward), `mission:${key}`);
    const earnedAdded = await this.economy.addEarned(p.id, def.earnMilli, `mission:${key}`);
    await this.prisma.player.update({
      where: { id: p.id },
      data: { missionsClaimed: { push: key }, seasonPts: { increment: 10 } },
    });
    return { earnedAdded, state: await this.players.state(user.id), missions: await this.list(user) };
  }

  /** La respuesta correcta rota por día y solo la conoce el servidor. */
  private todaysAnswer(): number {
    const now = new Date();
    const dayOfYear = Math.floor(
      (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000,
    );
    return PUZZLE_OPTIONS[dayOfYear % PUZZLE_OPTIONS.length];
  }

  async puzzle(user: User, choice: number) {
    let p = await this.players.getOrCreatePlayer(user.id);
    p = await this.players.rollDay(p);
    if (p.puzzleToday) throw new BadRequestException('Puzzle de hoy ya resuelto');
    if (choice !== this.todaysAnswer()) return { correct: false };
    await this.prisma.player.update({ where: { id: p.id }, data: { puzzleToday: true, seasonPts: { increment: 15 } } });
    await this.economy.addCash(p.id, BigInt(PUZZLE.cashReward), 'puzzle');
    const earnedAdded = await this.economy.addEarned(p.id, PUZZLE.earnMilli, 'puzzle');
    return { correct: true, earnedAdded, state: await this.players.state(user.id), missions: await this.list(user) };
  }
}

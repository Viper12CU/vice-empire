import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { MissionsService } from './missions.service';
import { JwtGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('missions')
@UseGuards(JwtGuard)
export class MissionsController {
  constructor(private readonly missions: MissionsService) {}

  @Get() list(@CurrentUser() user: User) { return this.missions.list(user); }
  @Post('claim') claim(@CurrentUser() user: User, @Body() b: { key: string }) { return this.missions.claim(user, b.key); }
  @Post('puzzle') puzzle(@CurrentUser() user: User, @Body() b: { choice: number }) { return this.missions.puzzle(user, b.choice); }
}

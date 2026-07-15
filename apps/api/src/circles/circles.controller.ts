import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsString, Length, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';
import { CirclesService } from './circles.service';

class CreateCircleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;
}

class JoinDto {
  @IsString()
  @Length(6, 6)
  code: string;
}

class PauseDto {
  @IsBoolean()
  paused: boolean;
}

@Controller('circles')
@UseGuards(JwtAuthGuard)
export class CirclesController {
  constructor(private readonly circles: CirclesService) {}

  @Get()
  list(@CurrentUser() u: JwtUser) {
    return this.circles.listForUser(u.sub);
  }

  @Post()
  create(@CurrentUser() u: JwtUser, @Body() dto: CreateCircleDto) {
    return this.circles.create(u.sub, dto.name);
  }

  @Post('join')
  join(@CurrentUser() u: JwtUser, @Body() dto: JoinDto) {
    return this.circles.join(u.sub, dto.code);
  }

  @Get(':id')
  detail(@CurrentUser() u: JwtUser, @Param('id') id: string) {
    return this.circles.detail(u.sub, id);
  }

  @Post(':id/regenerate-code')
  regenerate(@CurrentUser() u: JwtUser, @Param('id') id: string) {
    return this.circles.regenerateCode(u.sub, id);
  }

  @Delete(':id/members/:userId')
  async remove(
    @CurrentUser() u: JwtUser,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    await this.circles.removeMember(u.sub, id, userId);
    return { removed: true };
  }

  @Post(':id/pause')
  async pause(@CurrentUser() u: JwtUser, @Param('id') id: string, @Body() dto: PauseDto) {
    await this.circles.setPaused(u.sub, id, dto.paused);
    return { paused: dto.paused };
  }
}

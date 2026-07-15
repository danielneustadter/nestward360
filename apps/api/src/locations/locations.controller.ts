import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsISO8601,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CurrentUser, JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';
import { LocationsService } from './locations.service';

class FixDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  accuracy?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  battery?: number;

  @IsISO8601()
  recordedAt: string;
}

class BatchDto {
  @IsArray()
  @ArrayMaxSize(120)
  @ValidateNested({ each: true })
  @Type(() => FixDto)
  fixes: FixDto[];
}

@Controller()
@UseGuards(JwtAuthGuard)
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Post('locations/batch')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async ingest(@CurrentUser() u: JwtUser, @Body() dto: BatchDto) {
    await this.locations.ingestBatch(u.sub, dto.fixes);
    return { accepted: dto.fixes.length };
  }

  @Get('circles/:circleId/members/:userId/trail')
  trail(
    @CurrentUser() u: JwtUser,
    @Param('circleId') circleId: string,
    @Param('userId') userId: string,
  ) {
    return this.locations.trail(u.sub, circleId, userId);
  }
}

import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser, JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';
import { CirclesService } from '../circles/circles.service';
import { MemberPlaceState, Place } from '../entities';

class PlaceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;

  @IsNumber()
  @Min(50)
  @Max(5000)
  radiusM: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  icon?: string;
}

@Controller('circles/:circleId/places')
@UseGuards(JwtAuthGuard)
export class PlacesController {
  constructor(
    @InjectRepository(Place) private readonly places: Repository<Place>,
    @InjectRepository(MemberPlaceState)
    private readonly states: Repository<MemberPlaceState>,
    private readonly circles: CirclesService,
  ) {}

  private async adminOrThrow(userId: string, circleId: string) {
    const m = await this.circles.membershipOrThrow(userId, circleId);
    if (m.role !== 'admin') throw new ForbiddenException('Admins only');
  }

  @Post()
  async create(
    @CurrentUser() u: JwtUser,
    @Param('circleId') circleId: string,
    @Body() dto: PlaceDto,
  ) {
    await this.adminOrThrow(u.sub, circleId);
    return this.places.save(
      this.places.create({ ...dto, icon: dto.icon ?? 'pin', circleId }),
    );
  }

  @Put(':placeId')
  async update(
    @CurrentUser() u: JwtUser,
    @Param('circleId') circleId: string,
    @Param('placeId') placeId: string,
    @Body() dto: PlaceDto,
  ) {
    await this.adminOrThrow(u.sub, circleId);
    const place = await this.places.findOneBy({ id: placeId, circleId });
    if (!place) throw new NotFoundException();
    await this.places.update({ id: placeId }, { ...dto, icon: dto.icon ?? place.icon });
    return this.places.findOneBy({ id: placeId });
  }

  @Delete(':placeId')
  async remove(
    @CurrentUser() u: JwtUser,
    @Param('circleId') circleId: string,
    @Param('placeId') placeId: string,
  ) {
    await this.adminOrThrow(u.sub, circleId);
    await this.states.delete({ placeId });
    await this.places.delete({ id: placeId, circleId });
    return { removed: true };
  }
}

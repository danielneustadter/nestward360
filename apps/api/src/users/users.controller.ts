import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Repository } from 'typeorm';
import { CurrentUser, JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';
import {
  CircleMember,
  LocationPoint,
  MemberPlaceState,
  PlaceEvent,
  SosEvent,
  User,
} from '../entities';

class UpdateMeDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(4, 8)
  sosPin?: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(CircleMember) private readonly members: Repository<CircleMember>,
    @InjectRepository(LocationPoint) private readonly points: Repository<LocationPoint>,
    @InjectRepository(MemberPlaceState) private readonly states: Repository<MemberPlaceState>,
    @InjectRepository(PlaceEvent) private readonly placeEvents: Repository<PlaceEvent>,
    @InjectRepository(SosEvent) private readonly sosEvents: Repository<SosEvent>,
  ) {}

  @Get('me')
  async me(@CurrentUser() jwt: JwtUser) {
    const u = await this.users.findOneBy({ id: jwt.sub });
    if (!u) throw new NotFoundException();
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      avatarColor: u.avatarColor,
      hasSosPin: !!u.sosPinHash,
    };
  }

  @Patch('me')
  async update(@CurrentUser() jwt: JwtUser, @Body() dto: UpdateMeDto) {
    const patch: Partial<User> = {};
    if (dto.name) patch.name = dto.name.trim();
    if (dto.sosPin) patch.sosPinHash = await bcrypt.hash(dto.sosPin, 10);
    if (dto.pushToken) patch.pushToken = dto.pushToken;
    await this.users.update({ id: jwt.sub }, patch);
    return this.me(jwt);
  }

  /** FR10: full purge of the user's data, including all location rows. */
  @Delete('me')
  async deleteAccount(@CurrentUser() jwt: JwtUser) {
    const userId = jwt.sub;
    await this.points.delete({ userId });
    await this.states.delete({ userId });
    await this.placeEvents.delete({ userId });
    await this.sosEvents.delete({ userId });
    await this.members.delete({ userId });
    await this.users.delete({ id: userId });
    return { deleted: true };
  }
}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CircleMember,
  LocationPoint,
  MemberPlaceState,
  PlaceEvent,
  SosEvent,
  User,
} from '../entities';
import { UsersController } from './users.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      CircleMember,
      LocationPoint,
      MemberPlaceState,
      PlaceEvent,
      SosEvent,
    ]),
  ],
  controllers: [UsersController],
})
export class UsersModule {}

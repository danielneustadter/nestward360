import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CircleMember,
  LocationPoint,
  MemberPlaceState,
  Place,
  PlaceEvent,
  User,
} from '../entities';
import { LocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      CircleMember,
      LocationPoint,
      Place,
      MemberPlaceState,
      PlaceEvent,
    ]),
  ],
  controllers: [LocationsController],
  providers: [LocationsService],
})
export class LocationsModule {}

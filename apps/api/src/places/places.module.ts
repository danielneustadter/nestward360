import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CirclesModule } from '../circles/circles.module';
import { MemberPlaceState, Place } from '../entities';
import { PlacesController } from './places.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Place, MemberPlaceState]), CirclesModule],
  controllers: [PlacesController],
})
export class PlacesModule {}

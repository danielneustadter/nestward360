import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Circle, CircleMember, Place, User } from '../entities';
import { CirclesController } from './circles.controller';
import { CirclesService } from './circles.service';

@Module({
  imports: [TypeOrmModule.forFeature([Circle, CircleMember, User, Place])],
  controllers: [CirclesController],
  providers: [CirclesService],
  exports: [CirclesService],
})
export class CirclesModule {}

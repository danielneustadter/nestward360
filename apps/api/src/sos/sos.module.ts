import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CircleMember, SosEvent, User } from '../entities';
import { SosController } from './sos.controller';
import { SosService } from './sos.service';

@Module({
  imports: [TypeOrmModule.forFeature([SosEvent, User, CircleMember])],
  controllers: [SosController],
  providers: [SosService],
})
export class SosModule {}

import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { CurrentUser, JwtAuthGuard, JwtUser } from '../auth/jwt-auth.guard';
import { SosService } from './sos.service';

class CancelDto {
  @IsOptional()
  @IsString()
  @Length(4, 8)
  pin?: string;
}

class CheckinDto {
  @IsUUID()
  circleId: string;
}

@Controller()
@UseGuards(JwtAuthGuard)
export class SosController {
  constructor(private readonly sos: SosService) {}

  @Post('sos')
  trigger(@CurrentUser() u: JwtUser) {
    return this.sos.trigger(u.sub);
  }

  @Post('sos/:id/cancel')
  cancel(@CurrentUser() u: JwtUser, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.sos.end(u.sub, id, 'cancel', dto.pin);
  }

  @Post('sos/:id/resolve')
  resolve(@CurrentUser() u: JwtUser, @Param('id') id: string) {
    return this.sos.end(u.sub, id, 'resolve');
  }

  @Post('checkin')
  async checkin(@CurrentUser() u: JwtUser, @Body() dto: CheckinDto) {
    await this.sos.checkin(u.sub, dto.circleId);
    return { ok: true };
  }
}

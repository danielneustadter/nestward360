import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CheckinEvent, SOCKET_EVENTS, SosEventPayload } from '@nestward360/shared';
import * as bcrypt from 'bcryptjs';
import { In, Repository } from 'typeorm';
import { CircleMember, SosEvent, User } from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class SosService {
  constructor(
    @InjectRepository(SosEvent) private readonly sos: Repository<SosEvent>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(CircleMember) private readonly members: Repository<CircleMember>,
    private readonly realtime: RealtimeService,
    private readonly push: NotificationsService,
  ) {}

  /** SOS alerts every circle the user belongs to, bypassing mutes. */
  async trigger(userId: string): Promise<SosEvent> {
    const user = await this.users.findOneByOrFail({ id: userId });
    const active = await this.sos.findOneBy({ userId, status: 'active' });
    if (active) return active;
    const event = await this.sos.save(
      this.sos.create({ userId, status: 'active', startedAt: new Date().toISOString() }),
    );
    const memberships = await this.members.findBy({ userId });
    for (const m of memberships) {
      const payload: SosEventPayload = {
        circleId: m.circleId,
        sosId: event.id,
        userId,
        userName: user.name,
        lat: user.lastLat,
        lng: user.lastLng,
        at: event.startedAt,
      };
      this.realtime.emitToCircle(m.circleId, SOCKET_EVENTS.sosStarted, payload);
    }
    const recipients = await this.circleMatesOf(userId, memberships);
    await this.push.send(
      recipients.map((u) => u.pushToken),
      {
        title: `🆘 ${user.name} triggered SOS`,
        body: 'Open Nestward360 to see their live location.',
        data: { type: 'sos', sosId: event.id },
        critical: true,
      },
    );
    return event;
  }

  /**
   * Cancel requires the owner's SOS PIN — an attacker with the victim's phone
   * cannot silently kill the alert (docs/safety-privacy.md).
   */
  async end(
    userId: string,
    sosId: string,
    action: 'cancel' | 'resolve',
    pin?: string,
  ): Promise<SosEvent> {
    const event = await this.sos.findOneBy({ id: sosId });
    if (!event || event.status !== 'active') throw new NotFoundException('No active SOS');
    if (event.userId !== userId) throw new ForbiddenException();
    if (action === 'cancel') {
      const user = await this.users.findOneByOrFail({ id: userId });
      if (!user.sosPinHash) throw new BadRequestException('Set an SOS PIN in settings first');
      if (!pin || !(await bcrypt.compare(pin, user.sosPinHash))) {
        throw new ForbiddenException('Wrong PIN');
      }
    }
    event.status = action === 'cancel' ? 'canceled' : 'resolved';
    event.endedAt = new Date().toISOString();
    await this.sos.save(event);
    const memberships = await this.members.findBy({ userId });
    const user = await this.users.findOneByOrFail({ id: userId });
    for (const m of memberships) {
      this.realtime.emitToCircle(m.circleId, SOCKET_EVENTS.sosEnded, {
        circleId: m.circleId,
        sosId: event.id,
        userId,
        userName: user.name,
        lat: null,
        lng: null,
        at: event.endedAt,
      } satisfies SosEventPayload);
    }
    return event;
  }

  async checkin(userId: string, circleId: string): Promise<void> {
    const membership = await this.members.findOneBy({ userId, circleId });
    if (!membership) throw new ForbiddenException('Not a member of this circle');
    const user = await this.users.findOneByOrFail({ id: userId });
    const payload: CheckinEvent = {
      circleId,
      userId,
      userName: user.name,
      lat: membership.paused ? null : user.lastLat,
      lng: membership.paused ? null : user.lastLng,
      at: new Date().toISOString(),
    };
    this.realtime.emitToCircle(circleId, SOCKET_EVENTS.checkin, payload);
    const others = await this.members.findBy({ circleId });
    const recipients = await this.users.findBy({
      id: In(others.filter((o) => o.userId !== userId).map((o) => o.userId)),
    });
    await this.push.send(
      recipients.map((u) => u.pushToken),
      { title: `${user.name} checked in`, body: '👋 All good', data: { type: 'checkin' } },
    );
  }

  private async circleMatesOf(userId: string, memberships: CircleMember[]): Promise<User[]> {
    if (memberships.length === 0) return [];
    const all = await this.members.findBy({
      circleId: In(memberships.map((m) => m.circleId)),
    });
    const ids = [...new Set(all.map((m) => m.userId))].filter((id) => id !== userId);
    return ids.length ? this.users.findBy({ id: In(ids) }) : [];
  }
}

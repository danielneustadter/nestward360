import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  CircleDetail,
  CircleSummary,
  MemberSnapshot,
  SOCKET_EVENTS,
} from '@nestward360/shared';
import { randomBytes } from 'crypto';
import { In, Repository } from 'typeorm';
import { Circle, CircleMember, Place, User } from '../entities';
import { RealtimeService } from '../realtime/realtime.service';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
const CODE_TTL_MS = 24 * 60 * 60 * 1000; // invite codes expire after 24h (anti-abuse)

function newInviteCode(): string {
  const bytes = randomBytes(6);
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

@Injectable()
export class CirclesService {
  constructor(
    @InjectRepository(Circle) private readonly circles: Repository<Circle>,
    @InjectRepository(CircleMember) private readonly members: Repository<CircleMember>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Place) private readonly places: Repository<Place>,
    private readonly realtime: RealtimeService,
  ) {}

  async membershipOrThrow(userId: string, circleId: string): Promise<CircleMember> {
    const m = await this.members.findOneBy({ userId, circleId });
    if (!m) throw new ForbiddenException('Not a member of this circle');
    return m;
  }

  async create(userId: string, name: string): Promise<CircleDetail> {
    const circle = await this.circles.save(
      this.circles.create({
        name,
        inviteCode: newInviteCode(),
        inviteCodeExpiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(),
      }),
    );
    await this.members.save(
      this.members.create({ userId, circleId: circle.id, role: 'admin' }),
    );
    return this.detail(userId, circle.id);
  }

  /**
   * Joining happens only on the joiner's own device with a valid, unexpired
   * code — you cannot add someone else's account (docs/safety-privacy.md).
   */
  async join(userId: string, code: string): Promise<CircleDetail> {
    const circle = await this.circles.findOneBy({ inviteCode: code.trim().toUpperCase() });
    if (!circle || new Date(circle.inviteCodeExpiresAt).getTime() < Date.now()) {
      throw new NotFoundException('Invalid or expired invite code');
    }
    const existing = await this.members.findOneBy({ userId, circleId: circle.id });
    if (!existing) {
      await this.members.save(
        this.members.create({ userId, circleId: circle.id, role: 'member' }),
      );
      this.realtime.emitToCircle(circle.id, SOCKET_EVENTS.memberChanged, {
        circleId: circle.id,
      });
    }
    return this.detail(userId, circle.id);
  }

  async listForUser(userId: string): Promise<CircleSummary[]> {
    const memberships = await this.members.findBy({ userId });
    if (memberships.length === 0) return [];
    const circleIds = memberships.map((m) => m.circleId);
    const [circles, allMembers] = await Promise.all([
      this.circles.findBy({ id: In(circleIds) }),
      this.members.findBy({ circleId: In(circleIds) }),
    ]);
    return circles.map((c) => ({
      id: c.id,
      name: c.name,
      role: memberships.find((m) => m.circleId === c.id)!.role,
      memberCount: allMembers.filter((m) => m.circleId === c.id).length,
    }));
  }

  async detail(userId: string, circleId: string): Promise<CircleDetail> {
    const me = await this.membershipOrThrow(userId, circleId);
    const circle = await this.circles.findOneByOrFail({ id: circleId });
    const memberships = await this.members.findBy({ circleId });
    const users = await this.users.findBy({ id: In(memberships.map((m) => m.userId)) });
    const places = await this.places.findBy({ circleId });

    const members: MemberSnapshot[] = memberships.map((m) => {
      const u = users.find((x) => x.id === m.userId)!;
      // Paused members expose no coordinates — pause is explicit, never stale-as-live.
      const visible = !m.paused;
      return {
        userId: u.id,
        name: u.name,
        avatarColor: u.avatarColor,
        role: m.role,
        paused: m.paused,
        lat: visible ? u.lastLat : null,
        lng: visible ? u.lastLng : null,
        accuracy: visible ? u.lastAccuracy : null,
        battery: visible ? u.lastBattery : null,
        recordedAt: visible ? u.lastRecordedAt : null,
      };
    });

    return {
      id: circle.id,
      name: circle.name,
      role: me.role,
      inviteCode: me.role === 'admin' ? circle.inviteCode : null,
      inviteCodeExpiresAt: me.role === 'admin' ? circle.inviteCodeExpiresAt : null,
      members,
      places: places.map((p) => ({
        id: p.id,
        circleId: p.circleId,
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        radiusM: p.radiusM,
        icon: p.icon,
      })),
    };
  }

  async regenerateCode(userId: string, circleId: string): Promise<CircleDetail> {
    const me = await this.membershipOrThrow(userId, circleId);
    if (me.role !== 'admin') throw new ForbiddenException('Admins only');
    await this.circles.update(
      { id: circleId },
      {
        inviteCode: newInviteCode(),
        inviteCodeExpiresAt: new Date(Date.now() + CODE_TTL_MS).toISOString(),
      },
    );
    return this.detail(userId, circleId);
  }

  /** Leave (self) or remove (admin). Leaving is unilateral and immediate. */
  async removeMember(actorId: string, circleId: string, targetId: string): Promise<void> {
    const actor = await this.membershipOrThrow(actorId, circleId);
    if (actorId !== targetId && actor.role !== 'admin') {
      throw new ForbiddenException('Admins only');
    }
    await this.members.delete({ userId: targetId, circleId });
    this.realtimeMemberChanged(circleId);
    const remaining = await this.members.findBy({ circleId });
    if (remaining.length === 0) {
      await this.places.delete({ circleId });
      await this.circles.delete({ id: circleId });
    } else if (!remaining.some((m) => m.role === 'admin')) {
      await this.members.update({ id: remaining[0].id }, { role: 'admin' });
    }
  }

  async setPaused(userId: string, circleId: string, paused: boolean): Promise<void> {
    await this.membershipOrThrow(userId, circleId);
    await this.members.update({ userId, circleId }, { paused });
    // Broadcast so other members immediately see the explicit paused state.
    this.realtimeMemberChanged(circleId);
  }

  private realtimeMemberChanged(circleId: string) {
    this.realtime.emitToCircle(circleId, SOCKET_EVENTS.memberChanged, { circleId });
  }
}

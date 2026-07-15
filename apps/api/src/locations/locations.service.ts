import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import {
  LocationFix,
  LocationUpdateEvent,
  PlaceTransitionEvent,
  SOCKET_EVENTS,
  TrailPoint,
} from '@nestward360/shared';
import { In, LessThan, Repository } from 'typeorm';
import {
  CircleMember,
  LocationPoint,
  MemberPlaceState,
  Place,
  PlaceEvent,
  User,
} from '../entities';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';
import { distanceM, nextInsideState } from './geofence';

const TRAIL_RETENTION_MS = 48 * 60 * 60 * 1000; // docs/safety-privacy.md: 48h hard retention

@Injectable()
export class LocationsService {
  private readonly log = new Logger('Locations');

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(CircleMember) private readonly members: Repository<CircleMember>,
    @InjectRepository(LocationPoint) private readonly points: Repository<LocationPoint>,
    @InjectRepository(Place) private readonly places: Repository<Place>,
    @InjectRepository(MemberPlaceState) private readonly states: Repository<MemberPlaceState>,
    @InjectRepository(PlaceEvent) private readonly events: Repository<PlaceEvent>,
    private readonly realtime: RealtimeService,
    private readonly push: NotificationsService,
  ) {}

  async ingestBatch(userId: string, fixes: LocationFix[]): Promise<void> {
    if (fixes.length === 0) return;
    const user = await this.users.findOneByOrFail({ id: userId });
    const sorted = [...fixes].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
    );
    const latest = sorted[sorted.length - 1];

    await this.points.save(
      sorted.map((f) =>
        this.points.create({
          userId,
          lat: f.lat,
          lng: f.lng,
          accuracy: f.accuracy ?? null,
          battery: f.battery ?? null,
          recordedAt: f.recordedAt,
        }),
      ),
    );
    await this.users.update(
      { id: userId },
      {
        lastLat: latest.lat,
        lastLng: latest.lng,
        lastAccuracy: latest.accuracy ?? null,
        lastBattery: latest.battery ?? null,
        lastRecordedAt: latest.recordedAt,
      },
    );

    const memberships = await this.members.findBy({ userId });
    for (const m of memberships) {
      if (m.paused) continue; // paused circles get neither fan-out nor geofence events
      const payload: LocationUpdateEvent = {
        circleId: m.circleId,
        userId,
        lat: latest.lat,
        lng: latest.lng,
        accuracy: latest.accuracy ?? null,
        battery: latest.battery ?? null,
        recordedAt: latest.recordedAt,
        paused: false,
      };
      this.realtime.emitToCircle(m.circleId, SOCKET_EVENTS.locationUpdate, payload);
      await this.evaluateGeofences(user, m.circleId, latest);
    }
  }

  private async evaluateGeofences(user: User, circleId: string, fix: LocationFix) {
    const circlePlaces = await this.places.findBy({ circleId });
    for (const place of circlePlaces) {
      const d = distanceM(fix.lat, fix.lng, place.lat, place.lng);
      let state = await this.states.findOneBy({ userId: user.id, placeId: place.id });
      const wasInside = state?.inside ?? false;
      const isInside = nextInsideState(wasInside, d, place.radiusM);
      if (isInside === wasInside) {
        if (!state) {
          await this.states.save(
            this.states.create({
              userId: user.id,
              placeId: place.id,
              inside: isInside,
              changedAt: fix.recordedAt,
            }),
          );
        }
        continue;
      }
      if (state) {
        await this.states.update({ id: state.id }, { inside: isInside, changedAt: fix.recordedAt });
      } else {
        await this.states.save(
          this.states.create({
            userId: user.id,
            placeId: place.id,
            inside: isInside,
            changedAt: fix.recordedAt,
          }),
        );
        // First-ever observation: record state silently, no alert.
        continue;
      }
      const type = isInside ? 'arrive' : 'leave';
      await this.events.save(
        this.events.create({ userId: user.id, placeId: place.id, circleId, type, at: fix.recordedAt }),
      );
      const event: PlaceTransitionEvent = {
        circleId,
        userId: user.id,
        userName: user.name,
        placeId: place.id,
        placeName: place.name,
        type,
        at: fix.recordedAt,
      };
      this.realtime.emitToCircle(circleId, SOCKET_EVENTS.placeEvent, event);
      const others = await this.members.findBy({ circleId });
      const otherUsers = await this.users.findBy({
        id: In(others.filter((o) => o.userId !== user.id).map((o) => o.userId)),
      });
      await this.push.send(
        otherUsers.map((u) => u.pushToken),
        {
          title: `${user.name} ${type === 'arrive' ? 'arrived at' : 'left'} ${place.name}`,
          body: type === 'arrive' ? 'Just now' : 'Heads up from your circle',
          data: { circleId, type: 'place-event' },
        },
      );
    }
  }

  /** 48h trail; viewer must share the circle and target must not be paused there. */
  async trail(viewerId: string, circleId: string, targetId: string): Promise<TrailPoint[]> {
    const viewer = await this.members.findOneBy({ userId: viewerId, circleId });
    const target = await this.members.findOneBy({ userId: targetId, circleId });
    if (!viewer || !target) return [];
    if (target.paused && viewerId !== targetId) return [];
    const cutoff = new Date(Date.now() - TRAIL_RETENTION_MS).toISOString();
    const rows = await this.points.find({
      where: { userId: targetId },
      order: { recordedAt: 'ASC' },
    });
    return rows
      .filter((r) => r.recordedAt >= cutoff)
      .map((r) => ({ lat: r.lat, lng: r.lng, recordedAt: r.recordedAt }));
  }

  /** Retention is enforced by deletion, not just hidden in the UI. */
  @Cron(CronExpression.EVERY_HOUR)
  async purgeOldPoints(): Promise<number> {
    const cutoff = new Date(Date.now() - TRAIL_RETENTION_MS).toISOString();
    const res = await this.points.delete({ recordedAt: LessThan(cutoff) });
    if (res.affected) this.log.log(`purged ${res.affected} expired trail points`);
    return res.affected ?? 0;
  }
}

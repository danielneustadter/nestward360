import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column()
  name: string;

  @Column()
  avatarColor: string;

  @Column({ nullable: true, type: 'varchar' })
  sosPinHash: string | null;

  @Column({ nullable: true, type: 'varchar' })
  pushToken: string | null;

  // Latest fix (precise location kept only as latest + 48h trail)
  @Column({ nullable: true, type: 'float' })
  lastLat: number | null;

  @Column({ nullable: true, type: 'float' })
  lastLng: number | null;

  @Column({ nullable: true, type: 'float' })
  lastAccuracy: number | null;

  @Column({ nullable: true, type: 'float' })
  lastBattery: number | null;

  @Column({ nullable: true, type: 'varchar' })
  lastRecordedAt: string | null;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('circles')
export class Circle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  inviteCode: string;

  @Column({ type: 'varchar' })
  inviteCodeExpiresAt: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('circle_members')
@Unique(['userId', 'circleId'])
export class CircleMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Index()
  @Column()
  circleId: string;

  @Column({ default: 'member' })
  role: 'admin' | 'member';

  // Sharing pause is per-circle and always visible to other members.
  @Column({ default: false })
  paused: boolean;

  @CreateDateColumn()
  joinedAt: Date;
}

@Entity('location_points')
export class LocationPoint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Column({ type: 'float' })
  lat: number;

  @Column({ type: 'float' })
  lng: number;

  @Column({ nullable: true, type: 'float' })
  accuracy: number | null;

  @Column({ nullable: true, type: 'float' })
  battery: number | null;

  @Index()
  @Column({ type: 'varchar' })
  recordedAt: string;
}

@Entity('places')
export class Place {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  circleId: string;

  @Column()
  name: string;

  @Column({ type: 'float' })
  lat: number;

  @Column({ type: 'float' })
  lng: number;

  @Column({ type: 'float' })
  radiusM: number;

  @Column({ default: 'pin' })
  icon: string;
}

@Entity('member_place_states')
@Unique(['userId', 'placeId'])
export class MemberPlaceState {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Index()
  @Column()
  placeId: string;

  @Column({ default: false })
  inside: boolean;

  @Column({ type: 'varchar' })
  changedAt: string;
}

@Entity('place_events')
export class PlaceEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Column()
  placeId: string;

  @Index()
  @Column()
  circleId: string;

  @Column()
  type: 'arrive' | 'leave';

  @Column({ type: 'varchar' })
  at: string;
}

@Entity('sos_events')
export class SosEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  userId: string;

  @Column({ default: 'active' })
  status: 'active' | 'canceled' | 'resolved';

  @Column({ type: 'varchar' })
  startedAt: string;

  @Column({ nullable: true, type: 'varchar' })
  endedAt: string | null;
}

export const ALL_ENTITIES = [
  User,
  Circle,
  CircleMember,
  LocationPoint,
  Place,
  MemberPlaceState,
  PlaceEvent,
  SosEvent,
];

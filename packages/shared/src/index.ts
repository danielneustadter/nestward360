// Shared types between apps/api and apps/mobile.

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  avatarColor: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: UserPublic;
}

export type CircleRole = 'admin' | 'member';

export interface MemberSnapshot {
  userId: string;
  name: string;
  avatarColor: string;
  role: CircleRole;
  paused: boolean;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  battery: number | null;
  recordedAt: string | null;
}

export interface CircleSummary {
  id: string;
  name: string;
  role: CircleRole;
  memberCount: number;
}

export interface CircleDetail {
  id: string;
  name: string;
  role: CircleRole;
  inviteCode: string | null; // only present for admins
  inviteCodeExpiresAt: string | null;
  members: MemberSnapshot[];
  places: PlaceDto[];
}

export interface PlaceDto {
  id: string;
  circleId: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
  icon: string;
}

export interface LocationFix {
  lat: number;
  lng: number;
  accuracy?: number;
  battery?: number;
  recordedAt: string; // ISO
}

export interface TrailPoint {
  lat: number;
  lng: number;
  recordedAt: string;
}

// ---- Socket.IO events (server -> client), scoped to circle rooms ----

export interface LocationUpdateEvent {
  circleId: string;
  userId: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  battery: number | null;
  recordedAt: string;
  paused: boolean;
}

export interface PlaceTransitionEvent {
  circleId: string;
  userId: string;
  userName: string;
  placeId: string;
  placeName: string;
  type: 'arrive' | 'leave';
  at: string;
}

export interface SosEventPayload {
  circleId: string;
  sosId: string;
  userId: string;
  userName: string;
  lat: number | null;
  lng: number | null;
  at: string;
}

export interface CheckinEvent {
  circleId: string;
  userId: string;
  userName: string;
  lat: number | null;
  lng: number | null;
  at: string;
}

export const SOCKET_EVENTS = {
  locationUpdate: 'location:update',
  placeEvent: 'place:event',
  sosStarted: 'sos:started',
  sosEnded: 'sos:ended',
  checkin: 'checkin',
  memberChanged: 'member:changed',
} as const;

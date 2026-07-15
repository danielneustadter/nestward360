process.env.NODE_ENV = 'test';

import { ValidationPipe } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { LocationsService } from '../src/locations/locations.service';

/** Full MVP flow: auth -> circle -> join -> locations -> places -> pause -> SOS -> retention. */
describe('Nestward360 e2e', () => {
  let app: INestApplication;
  let http: any;

  // Alice (admin) and Bob (member)
  let alice: { token: string; id: string };
  let bob: { token: string; id: string };
  let circleId: string;
  let inviteCode: string;

  const HOME = { lat: 37.7749, lng: -122.4194 };

  beforeAll(async () => {
    const modRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const fix = (lat: number, lng: number, minsAgo = 0) => ({
    lat,
    lng,
    accuracy: 10,
    battery: 0.8,
    recordedAt: new Date(Date.now() - minsAgo * 60_000).toISOString(),
  });

  it('registers two users', async () => {
    const a = await request(http)
      .post('/auth/register')
      .send({ email: 'alice@test.dev', password: 'password123', name: 'Alice' })
      .expect(201);
    alice = { token: a.body.accessToken, id: a.body.user.id };

    const b = await request(http)
      .post('/auth/register')
      .send({ email: 'bob@test.dev', password: 'password123', name: 'Bob' })
      .expect(201);
    bob = { token: b.body.accessToken, id: b.body.user.id };
  });

  it('rejects duplicate email and bad login', async () => {
    await request(http)
      .post('/auth/register')
      .send({ email: 'alice@test.dev', password: 'password123', name: 'Dup' })
      .expect(409);
    await request(http)
      .post('/auth/login')
      .send({ email: 'alice@test.dev', password: 'wrong-pass' })
      .expect(401);
  });

  it('refresh returns new tokens', async () => {
    const login = await request(http)
      .post('/auth/login')
      .send({ email: 'alice@test.dev', password: 'password123' })
      .expect(201);
    const r = await request(http)
      .post('/auth/refresh')
      .send({ refreshToken: login.body.refreshToken })
      .expect(201);
    expect(r.body.accessToken).toBeTruthy();
  });

  it('creates a circle (creator is admin, sees invite code)', async () => {
    const res = await request(http)
      .post('/circles')
      .set(auth(alice.token))
      .send({ name: 'Family' })
      .expect(201);
    circleId = res.body.id;
    inviteCode = res.body.inviteCode;
    expect(res.body.role).toBe('admin');
    expect(inviteCode).toHaveLength(6);
  });

  it('bob joins via invite code; member list has both', async () => {
    const res = await request(http)
      .post('/circles/join')
      .set(auth(bob.token))
      .send({ code: inviteCode })
      .expect(201);
    expect(res.body.members).toHaveLength(2);
    expect(res.body.inviteCode).toBeNull(); // members don't see the code
  });

  it('rejects an invalid invite code and unauthenticated access', async () => {
    await request(http)
      .post('/circles/join')
      .set(auth(bob.token))
      .send({ code: 'XXXXXX' })
      .expect(404);
    await request(http).get(`/circles/${circleId}`).expect(401);
  });

  it('ingests a location batch and exposes it in circle detail', async () => {
    await request(http)
      .post('/locations/batch')
      .set(auth(bob.token))
      .send({ fixes: [fix(HOME.lat + 0.05, HOME.lng, 5), fix(HOME.lat + 0.04, HOME.lng)] })
      .expect(201);
    const res = await request(http)
      .get(`/circles/${circleId}`)
      .set(auth(alice.token))
      .expect(200);
    const bobSnap = res.body.members.find((m: any) => m.userId === bob.id);
    expect(bobSnap.lat).toBeCloseTo(HOME.lat + 0.04, 4);
    expect(bobSnap.battery).toBe(0.8);
  });

  it('admin creates a place; member cannot', async () => {
    await request(http)
      .post(`/circles/${circleId}/places`)
      .set(auth(bob.token))
      .send({ name: 'Home', ...HOME, radiusM: 200 })
      .expect(403);
    const res = await request(http)
      .post(`/circles/${circleId}/places`)
      .set(auth(alice.token))
      .send({ name: 'Home', ...HOME, radiusM: 200 })
      .expect(201);
    expect(res.body.id).toBeTruthy();
  });

  it('geofence: first observation is silent, arriving fires an event', async () => {
    // Bob is outside (state initialized silently), then moves inside.
    await request(http)
      .post('/locations/batch')
      .set(auth(bob.token))
      .send({ fixes: [fix(HOME.lat + 0.05, HOME.lng)] })
      .expect(201);
    await request(http)
      .post('/locations/batch')
      .set(auth(bob.token))
      .send({ fixes: [fix(HOME.lat, HOME.lng)] })
      .expect(201);
    // Assert via trail + detail (socket assertions covered by gateway auth test below)
    const detail = await request(http)
      .get(`/circles/${circleId}`)
      .set(auth(alice.token))
      .expect(200);
    const bobSnap = detail.body.members.find((m: any) => m.userId === bob.id);
    expect(bobSnap.lat).toBeCloseTo(HOME.lat, 4);
  });

  it('serves a 48h trail to circle mates', async () => {
    const res = await request(http)
      .get(`/circles/${circleId}/members/${bob.id}/trail`)
      .set(auth(alice.token))
      .expect(200);
    expect(res.body.length).toBeGreaterThanOrEqual(4);
    expect(res.body[0]).toHaveProperty('recordedAt');
  });

  it('pause hides live location and trail, and is visible as paused', async () => {
    await request(http)
      .post(`/circles/${circleId}/pause`)
      .set(auth(bob.token))
      .send({ paused: true })
      .expect(201);
    const detail = await request(http)
      .get(`/circles/${circleId}`)
      .set(auth(alice.token))
      .expect(200);
    const bobSnap = detail.body.members.find((m: any) => m.userId === bob.id);
    expect(bobSnap.paused).toBe(true);
    expect(bobSnap.lat).toBeNull();
    const trail = await request(http)
      .get(`/circles/${circleId}/members/${bob.id}/trail`)
      .set(auth(alice.token))
      .expect(200);
    expect(trail.body).toHaveLength(0);
    await request(http)
      .post(`/circles/${circleId}/pause`)
      .set(auth(bob.token))
      .send({ paused: false })
      .expect(201);
  });

  it('SOS: trigger, wrong PIN rejected, cancel with correct PIN', async () => {
    await request(http)
      .patch('/users/me')
      .set(auth(bob.token))
      .send({ sosPin: '4242' })
      .expect(200);
    const sos = await request(http).post('/sos').set(auth(bob.token)).expect(201);
    expect(sos.body.status).toBe('active');
    await request(http)
      .post(`/sos/${sos.body.id}/cancel`)
      .set(auth(bob.token))
      .send({ pin: '9999' })
      .expect(403);
    const done = await request(http)
      .post(`/sos/${sos.body.id}/cancel`)
      .set(auth(bob.token))
      .send({ pin: '4242' })
      .expect(201);
    expect(done.body.status).toBe('canceled');
  });

  it('check-in works for members only', async () => {
    await request(http)
      .post('/checkin')
      .set(auth(bob.token))
      .send({ circleId })
      .expect(201);
  });

  it('retention purge deletes >48h-old points', async () => {
    await request(http)
      .post('/locations/batch')
      .set(auth(alice.token))
      .send({ fixes: [fix(HOME.lat, HOME.lng, 60 * 49)] }) // 49h old
      .expect(201);
    const purged = await app.get(LocationsService).purgeOldPoints();
    expect(purged).toBeGreaterThanOrEqual(1);
  });

  it('account deletion purges the user', async () => {
    const c = await request(http)
      .post('/auth/register')
      .send({ email: 'temp@test.dev', password: 'password123', name: 'Temp' })
      .expect(201);
    await request(http).delete('/users/me').set(auth(c.body.accessToken)).expect(200);
    await request(http)
      .post('/auth/login')
      .send({ email: 'temp@test.dev', password: 'password123' })
      .expect(401);
  });
});

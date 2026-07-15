import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { ALL_ENTITIES } from './entities';

/**
 * Dev/default: sql.js (pure-WASM SQLite, zero native deps) persisted to apps/api/data/.
 * Tests: in-memory sql.js (NODE_ENV=test).
 * Production: set DATABASE_URL (Postgres/PostGIS via docker-compose.yml).
 */
export function dbOptions(): TypeOrmModuleOptions {
  if (process.env.DATABASE_URL) {
    return {
      type: 'postgres',
      url: process.env.DATABASE_URL,
      entities: ALL_ENTITIES,
      synchronize: true, // MVP; switch to migrations before real deploy
    };
  }
  const inMemory = process.env.NODE_ENV === 'test';
  const dataDir = path.join(__dirname, '..', 'data');
  if (!inMemory) fs.mkdirSync(dataDir, { recursive: true });
  return {
    type: 'sqljs',
    ...(inMemory ? {} : { location: path.join(dataDir, 'dev.sqlite'), autoSave: true }),
    entities: ALL_ENTITIES,
    synchronize: true,
  };
}

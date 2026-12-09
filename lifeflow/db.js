import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './settings.js';

mkdirSync(config.dataDir, {recursive: true, mode: 0o700});
export const db = new DatabaseSync(join(config.dataDir, 'lifeflow.sqlite'));
db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');

export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const migrations = [`
  CREATE TABLE households (id TEXT PRIMARY KEY) STRICT;
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('player', 'partner')),
    UNIQUE (household_id, role)
  ) STRICT;
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE invites (
    token_hash TEXT PRIMARY KEY,
    household_id TEXT NOT NULL UNIQUE REFERENCES households(id),
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE quests (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    creator_id TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    address TEXT NOT NULL,
    cat TEXT NOT NULL,
    place_category TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('open', 'active', 'done')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    request_key TEXT NOT NULL,
    UNIQUE (creator_id, request_key)
  ) STRICT;
  CREATE INDEX quests_household ON quests(household_id, created_at DESC);
`];

transaction(() => {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version > migrations.length) throw new Error('Die Datenbank benötigt eine neuere LifeFlow-Version.');
  for (let i = version; i < migrations.length; i++) {
    db.exec(migrations[i]);
    db.exec(`PRAGMA user_version=${i + 1};`);
  }
});

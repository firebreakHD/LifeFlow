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
`, `
  CREATE TABLE team_users (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('player', 'partner')),
    is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1))
  ) STRICT;
  INSERT INTO team_users SELECT id, household_id, username, password_hash, role, role='player' FROM users;
  DROP TABLE users;
  ALTER TABLE team_users RENAME TO users;
  CREATE INDEX users_household_role ON users(household_id, role);

  CREATE TABLE installation (id TEXT PRIMARY KEY) STRICT;
  INSERT INTO installation VALUES (lower(hex(randomblob(12))));

  CREATE TABLE team_invites (
    token_hash TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    expires_at INTEGER NOT NULL
  ) STRICT;
  INSERT INTO team_invites SELECT * FROM invites;
  DROP TABLE invites;
  ALTER TABLE team_invites RENAME TO invites;
  CREATE INDEX invites_expires ON invites(expires_at);

  ALTER TABLE quests ADD COLUMN recipient_id TEXT REFERENCES users(id);
  UPDATE quests SET recipient_id=(
    SELECT id FROM users WHERE household_id=quests.household_id AND role='player' AND id<>quests.creator_id
  );
  CREATE INDEX quests_recipient ON quests(household_id, recipient_id);
`];

// Rebuilding a referenced table requires foreign keys to be off before BEGIN.
db.exec('PRAGMA foreign_keys=OFF');
try {
  transaction(() => {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version > migrations.length) throw new Error('Die Datenbank benötigt eine neuere LifeFlow-Version.');
    for (let i = version; i < migrations.length; i++) {
      db.exec(migrations[i]);
      db.exec(`PRAGMA user_version=${i + 1};`);
    }
    if (db.prepare('PRAGMA foreign_key_check').get()) {
      throw new Error('LifeFlow konnte die Konten und Missionen nicht widerspruchsfrei migrieren.');
    }
  });
} finally {
  db.exec('PRAGMA foreign_keys=ON');
}

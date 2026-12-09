import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db, transaction } from './db.js';
import { config } from './settings.js';

const derive = promisify(scrypt);
const sessionAge = 30 * 24 * 60 * 60;
const inviteAge = 24 * 60 * 60 * 1000;
const dummyHash = '0'.repeat(32) + ':' + '0'.repeat(128);
const limits = new Map();

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const token = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('hex');
const hashOptions = {N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024};
let activeHashes = 0;

async function derivePassword(password, salt) {
  if (activeHashes >= 2) throw new HttpError(429, 'Anmeldung ausgelastet. Bitte kurz warten.');
  activeHashes++;
  try {
    return await derive(password, salt, 64, hashOptions);
  } finally {
    activeHashes--;
  }
}


export function rateLimit(key, count, duration) {
  const now = Date.now();
  let entry = limits.get(key);
  if (!entry || entry.until <= now) {
    if (limits.size >= 3000) {
      for (const [name, old] of limits) if (old.until <= now) limits.delete(name);
      if (limits.size >= 3000) throw new HttpError(429, 'Zu viele Anfragen. Bitte später erneut versuchen.');
    }
    entry = {attempts: 0, until: now + duration};
    limits.set(key, entry);
  }
  if (++entry.attempts > count) throw new HttpError(429, 'Zu viele Anfragen. Bitte später erneut versuchen.');
}

export function authLimit(req, action, username) {
  const minute = 60 * 1000;
  rateLimit('auth-global', 36, minute);
  rateLimit(action + ':' + req.socket.remoteAddress, 24, minute);
  if (typeof username === 'string') rateLimit(action + ':' + username.trim().toLowerCase().slice(0, 40), 8, minute);
}

export function accountInput(input) {
  const username = typeof input.username === 'string' ? input.username.trim() : '';
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
    throw new HttpError(400, 'Benutzername: 3–40 Zeichen (Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich).');
  }
  validatePassword(input.password);
  return [username, input.password];
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 200) {
    throw new HttpError(400, 'Das Passwort muss 12–200 Zeichen lang sein.');
  }
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derivePassword(password, salt)).toString('hex');
}

async function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derivePassword(password, salt), Buffer.from(hash, 'hex'));
}

export function hasUsers() {
  return Boolean(db.prepare('SELECT 1 FROM users LIMIT 1').get());
}

function createUser(household, username, passwordHash, role) {
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) {
    throw new HttpError(409, 'Dieser Benutzername ist bereits vergeben.');
  }
  const user = {id: randomUUID(), household_id: household, username, role};
  db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(user.id, household, username, passwordHash, role);
  return user;
}

export async function setup(input) {
  if (hasUsers()) throw new HttpError(409, 'LifeFlow ist bereits eingerichtet.');
  if (config.setupCode.length < 16) throw new HttpError(503, 'Zuerst einen mindestens 16 Zeichen langen Einrichtungscode konfigurieren.');
  if (typeof input.setupCode !== 'string' ||
      !timingSafeEqual(Buffer.from(digest(input.setupCode), 'hex'), Buffer.from(digest(config.setupCode), 'hex'))) {
    throw new HttpError(403, 'Der Einrichtungscode ist ungültig.');
  }
  const [username, password] = accountInput(input);
  const hash = await hashPassword(password);
  return transaction(() => {
    if (hasUsers()) throw new HttpError(409, 'LifeFlow ist bereits eingerichtet.');
    const household = randomUUID();
    db.prepare('INSERT INTO households VALUES (?)').run(household);
    return createUser(household, username, hash, 'player');
  });
}

export async function login(input) {
  const [username, password] = accountInput(input);
  const user = db.prepare('SELECT * FROM users WHERE username=?').get(username);
  if (!await passwordMatches(password, user?.password_hash || dummyHash) || !user) {
    throw new HttpError(401, 'Benutzername oder Passwort ist falsch.');
  }
  return user;
}

export function invite(user) {
  if (user.role !== 'player') throw new HttpError(403, 'Nur das Hauptkonto kann einen Partner einladen.');
  if (db.prepare("SELECT 1 FROM users WHERE household_id=? AND role='partner'").get(user.household_id)) {
    throw new HttpError(409, 'Dieses Hauptkonto ist bereits verknüpft.');
  }
  const code = token();
  db.prepare('INSERT OR REPLACE INTO invites VALUES (?, ?, ?)')
    .run(digest(code), user.household_id, Date.now() + inviteAge);
  return code;
}

export async function redeem(input) {
  const code = typeof input.inviteCode === 'string' ? input.inviteCode.trim() : '';
  if (code.length !== 43) throw new HttpError(400, 'Der Einladungscode ist ungültig.');
  const find = db.prepare('SELECT * FROM invites WHERE token_hash=? AND expires_at>?');
  const codeHash = digest(code);
  if (!find.get(codeHash, Date.now())) throw new HttpError(400, 'Die Einladung ist ungültig oder abgelaufen.');
  const [username, password] = accountInput(input);
  const hash = await hashPassword(password);
  return transaction(() => {
    const row = find.get(codeHash, Date.now());
    if (!row) throw new HttpError(400, 'Die Einladung ist ungültig oder abgelaufen.');
    const user = createUser(row.household_id, username, hash, 'partner');
    db.prepare('DELETE FROM invites WHERE token_hash=?').run(codeHash);
    return user;
  });
}

export function sessionCookie(raw, secure, age) {
  return 'lifeflow_session=' + raw + '; HttpOnly; SameSite=Strict; Max-Age=' + age + (secure ? '; Secure' : '');
}

export function createSession(user, secure) {
  const raw = token();
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(raw), user.id, now + sessionAge * 1000);
  return sessionCookie(raw, secure, sessionAge);
}

function sessionHash(req) {
  const raw = req.headers.cookie?.match(/(?:^|;\s*)lifeflow_session=([\w-]{43})(?=;|$)/)?.[1];
  return raw ? digest(raw) : '';
}

export function sessionUser(req) {
  return db.prepare(`SELECT u.* FROM sessions AS s JOIN users AS u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).get(sessionHash(req), Date.now());
}

export function logout(req, secure) {
  db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sessionHash(req));
  return sessionCookie('', secure, 0);
}

export function publicUser(user) {
  if (!user) return null;
  const linked = Boolean(db.prepare('SELECT 1 FROM users WHERE household_id=? AND role<>?')
    .get(user.household_id, user.role));
  return {username: user.username, role: user.role, linked};
}

export async function changePassword(user, input) {
  validatePassword(input.currentPassword);
  validatePassword(input.password);
  if (!await passwordMatches(input.currentPassword, user.password_hash)) {
    throw new HttpError(403, 'Das bisherige Passwort ist falsch.');
  }
  await replacePassword(user, input.password);
}

export async function replacePassword(user, password) {
  validatePassword(password);
  const hash = await hashPassword(password);
  transaction(() => {
    if (!db.prepare('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?')
      .run(hash, user.id, user.password_hash).changes) {
      throw new HttpError(409, 'Das Passwort wurde zwischenzeitlich geändert.');
    }
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
  });
}

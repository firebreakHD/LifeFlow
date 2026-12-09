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

function createUser(household, username, passwordHash, role, isAdmin = false) {
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) {
    throw new HttpError(409, 'Dieser Benutzername ist bereits vergeben.');
  }
  const user = {id: randomUUID(), household_id: household, username, role, is_admin: Number(isAdmin)};
  db.prepare('INSERT INTO users (id, household_id, username, password_hash, role, is_admin) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.id, household, username, passwordHash, role, user.is_admin);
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
    return createUser(household, username, hash, 'player', true);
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
  if (!user.is_admin) throw new HttpError(403, 'Nur das Hauptkonto kann weitere Konten einladen.');
  rateLimit('invite:' + user.id, 12, 60_000);
  const code = token();
  transaction(() => {
    db.prepare('DELETE FROM invites WHERE expires_at<=?').run(Date.now());
    db.prepare('INSERT INTO invites VALUES (?, ?, ?)').run(digest(code), user.household_id, Date.now() + inviteAge);
  });
  return code;
}

export function changeRole(user, role) {
  if (!['player', 'partner'].includes(role)) throw new HttpError(400, 'Wähle Spieler oder Partner.');
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, user.id);
}

export function teamMembers(user) {
  return db.prepare('SELECT id, username, role FROM users WHERE household_id=? ORDER BY username')
    .all(user.household_id);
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

const installation = db.prepare('SELECT id FROM installation').get().id;
const legacyCookie = 'lifeflow_session';

function cookieName(ingress) {
  return (ingress ? 'lifeflow_ha_' : 'lifeflow_web_') + installation;
}

function sessionCookie(raw, secure, ingress, age) {
  const path = ingress ? '/' : config.basePath + '/';
  return cookieName(ingress) + '=' + raw + '; HttpOnly; SameSite=Lax; Max-Age=' + age +
    (secure ? '; Secure' : '') + '; Path=' + path;
}

export function createSession(user, secure, ingress) {
  const raw = token();
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(raw), user.id, now + sessionAge * 1000);
  return sessionCookie(raw, secure, ingress, sessionAge);
}

function rawCookie(req, name) {
  const part = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(name + '='));
  const raw = part?.slice(name.length + 1);
  return /^[\w-]{43}$/.test(raw || '') ? raw : '';
}

function sessionToken(req, ingress) {
  return rawCookie(req, cookieName(ingress)) || rawCookie(req, legacyCookie);
}

export function sessionUser(req, ingress) {
  const raw = sessionToken(req, ingress);
  if (!raw) return;
  return db.prepare(`SELECT u.* FROM sessions AS s JOIN users AS u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).get(digest(raw), Date.now());
}

export function renewSession(req, secure, ingress) {
  const raw = sessionToken(req, ingress);
  const now = Date.now();
  const session = db.prepare('SELECT expires_at FROM sessions WHERE token_hash=?').get(digest(raw));
  // Refresh only near expiration or when moving an existing session to the new cookie.
  if (!session || (rawCookie(req, cookieName(ingress)) && session.expires_at - now > 7 * 86400_000)) return;
  db.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=?').run(now + sessionAge * 1000, digest(raw));
  return sessionCookie(raw, secure, ingress, sessionAge);
}

export function logout(req, secure, ingress) {
  const remove = db.prepare('DELETE FROM sessions WHERE token_hash=?');
  for (const name of [cookieName(ingress), legacyCookie]) {
    const raw = rawCookie(req, name);
    if (raw) remove.run(digest(raw));
  }
  return [sessionCookie('', secure, ingress, 0), legacyCookie + '=; HttpOnly; Max-Age=0'];
}

export function publicUser(user) {
  if (!user) return null;
  return {id: user.id, username: user.username, role: user.role, admin: Boolean(user.is_admin)};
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
    db.prepare('DELETE FROM push_devices WHERE user_id=?').run(user.id);
  });
}
